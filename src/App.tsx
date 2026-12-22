import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { AddStationForm, type StationDraft } from './components/AddStationForm'
import { FilterBar } from './components/FilterBar'
import { FoundPlace } from './components/FoundPlace'
import { PlaceSearch, type PlaceSearchFn } from './components/PlaceSearch'
import { MapView } from './components/MapView'
import { Settings } from './components/Settings'
import { StationDetail } from './components/StationDetail'
import { StationList } from './components/StationList'
import { Welcome } from './components/Welcome'
import { KNOWN_STATIONS } from './data/known'
import { fetchOsmHours, mergeStations } from './data/osm'
import { loadPlaceHours, loadSeedCoords, makeNearbyLoader } from './data/snapshot'
import { SEEDS } from './data/seeds'
import { searchPlaces as photonSearch, type PlaceResult } from './data/search'
import { type DataStore } from './data/store'
import { buildViews, DEFAULT_FILTERS, type Filters } from './lib/filter'
import { NoAuth, type AuthService, type AuthUser } from './lib/auth'
import { distanceMiles } from './lib/geo'
import { EMPTY_PROFILE, loadProfile, lookupZip as defaultLookupZip, saveProfile, type Profile, type ZipLookup } from './lib/profile'
import type { CheckTotal, LatLng, Review, Station } from './types'
import { applyChecks } from './lib/filter'

// Used until the browser shares the user's location.
export const FALLBACK_CENTER: LatLng = { lat: 32.8241, lng: -96.7907 } // Knox-Henderson, Dallas

/** Pan this far (miles) from the last lookup before offering "Search this area". */
const RESEARCH_DISTANCE_MILES = 2

type OsmStatus = 'idle' | 'loading' | 'done' | 'error'

interface Props {
  store: DataStore
  loadNearby?: (center: LatLng) => Promise<Station[]>
  lookupZip?: ZipLookup
  auth?: AuthService
  searchPlaces?: PlaceSearchFn
  /** Opening hours for an OpenStreetMap place id. */
  lookupHours?: (osmId: string) => Promise<string | null>
  /** Saved opening hours for built-in and parent-added places, by station id. */
  loadHoursFile?: () => Promise<Record<string, string>>
  /** Coordinates for the "Found online" places, by seed id. */
  loadSeeds?: () => Promise<Record<string, [number, number]>>
}

const defaultNearby = makeNearbyLoader(import.meta.env.BASE_URL)
/** How far from you (or the searched area) a place can be and still be listed. */
const NEARBY_MILES = 25
const defaultSeeds = () => loadSeedCoords(import.meta.env.BASE_URL)
const MY_CHECKS_KEY = 'csf.myChecks.v1'

function loadMyChecks(): Record<string, boolean> {
  try {
    return JSON.parse(localStorage.getItem(MY_CHECKS_KEY) ?? '{}') as Record<string, boolean>
  } catch {
    return {}
  }
}

const defaultHoursFile = () => loadPlaceHours(import.meta.env.BASE_URL)
const defaultHours = (osmId: string) => fetchOsmHours(osmId)
const defaultSearch: PlaceSearchFn = (q, near, signal) => photonSearch(q, near, fetch, signal)

/** Same place if it's the same OpenStreetMap entry, or within ~50 m with the same first word in its name. */
function sameAs(s: Station, p: PlaceResult): boolean {
  if (s.id === p.id) return true
  const word = (n: string) => n.toLowerCase().replace(/[^a-z0-9 ]/g, '').split(' ')[0]
  return distanceMiles(s, p) < 0.03 && word(s.name) === word(p.name)
}

export default function App({ store, loadNearby = defaultNearby, lookupZip = defaultLookupZip, auth = NoAuth, searchPlaces = defaultSearch, lookupHours = defaultHours, loadHoursFile = defaultHoursFile, loadSeeds = defaultSeeds }: Props) {
  const [user, setUserAccount] = useState<AuthUser | null>(null)
  const [saveError, setSaveError] = useState<string | null>(null)
  const [savedProfile] = useState(loadProfile)
  const [profile, setProfile] = useState<Profile>(savedProfile ?? EMPTY_PROFILE)
  const [welcoming, setWelcoming] = useState(savedProfile === null)
  const [settingsOpen, setSettingsOpen] = useState(false)
  const home = profile.zipCenter ?? FALLBACK_CENTER
  const homeRef = useRef(home)
  useEffect(() => {
    homeRef.current = profile.zipCenter ?? FALLBACK_CENTER
  }, [profile.zipCenter])
  const [userStations, setUserStations] = useState<Station[]>([])
  const [osmStations, setOsmStations] = useState<Station[]>([])
  const [osmStatus, setOsmStatus] = useState<OsmStatus>('idle')
  const [reviews, setReviews] = useState<Review[]>([])
  const [filters, setFilters] = useState<Filters>(DEFAULT_FILTERS)
  const [here, setHere] = useState<LatLng | null>(null)
  const hereRef = useRef<LatLng | null>(null)
  useEffect(() => {
    hereRef.current = here
  }, [here])
  const [center, setCenter] = useState<LatLng>(home)
  const [mapCenter, setMapCenter] = useState<LatLng>(home)
  const [lastLookup, setLastLookup] = useState<LatLng | null>(null)
  const [selectedId, setSelectedId] = useState<string | null>(null)
  const [adding, setAdding] = useState(false)
  const [picked, setPicked] = useState<LatLng | null>(null)
  const [found, setFound] = useState<PlaceResult | null>(null)
  const [draft, setDraft] = useState<StationDraft | undefined>(undefined)
  const [locError, setLocError] = useState<string | null>(null)
  const lookupId = useRef(0)

  const [checks, setChecks] = useState<CheckTotal[]>([])
  const [myChecks, setMyChecks] = useState<Record<string, boolean>>(loadMyChecks)
  const [seedCoords, setSeedCoords] = useState<Record<string, [number, number]>>({})
  useEffect(() => {
    let live = true
    void loadSeeds().then((c) => live && setSeedCoords(c))
    return () => {
      live = false
    }
  }, [loadSeeds])

  const reload = useCallback(async () => {
    // Answers are extra: a failure here shouldn't hide places and reviews.
    store.listChecks().then(setChecks, () => {})
    try {
      const [s, r] = await Promise.all([store.listStations(), store.listReviews()])
      setUserStations(s)
      setReviews(r)
      setSaveError(null)
    } catch {
      setSaveError('Couldn’t load shared places and reviews. Check your connection and refresh.')
    }
  }, [store])

  const lookup = useCallback(
    async (at: LatLng) => {
      const id = ++lookupId.current
      setLastLookup(at)
      setOsmStatus('loading')
      try {
        const found = await loadNearby(at)
        if (id !== lookupId.current) return
        setOsmStations(found)
        setOsmStatus('done')
      } catch {
        if (id === lookupId.current) setOsmStatus('error')
      }
    },
    [loadNearby],
  )

  useEffect(() => {
    void reload()
  }, [reload])

  const locate = useCallback(() => {
    if (!navigator.geolocation) {
      setLocError('Location is not available in this browser.')
      void lookup(homeRef.current)
      return
    }
    navigator.geolocation.getCurrentPosition(
      (pos) => {
        const here = { lat: pos.coords.latitude, lng: pos.coords.longitude }
        setHere(here)
        setCenter(here)
        setLocError(null)
        void lookup(here)
      },
      () => {
        setLocError('Location is off, so distances are hidden. Showing your home area; drag the map to look elsewhere.')
        setCenter(homeRef.current)
        void lookup(homeRef.current)
      },
      { enableHighAccuracy: true, timeout: 10000 },
    )
  }, [lookup])

  // A zip saved while the lookup service was down has no map centre yet: look it up again now.
  const zipRetried = useRef(false)
  useEffect(() => {
    if (welcoming || zipRetried.current || !profile.zip || profile.zipCenter) return
    zipRetried.current = true
    const zip = profile.zip
    void lookupZip(zip)
      .then((zipCenter) => {
        const current = loadProfile()
        // Skip if the zip changed meanwhile (e.g. the account's profile loaded).
        if (!zipCenter || !current || current.zip !== zip) return
        const next = { ...current, zipCenter }
        saveProfile(next)
        setProfile(next)
        homeRef.current = zipCenter
        if (!hereRef.current) {
          setCenter(zipCenter)
          void lookup(zipCenter)
        }
      })
      .catch(() => {})
  }, [welcoming, profile.zip, profile.zipCenter, lookupZip, lookup])

  // Ask for location once the welcome screen is out of the way.
  useEffect(() => {
    if (!welcoming) locate()
  }, [locate, welcoming])

  // Follow sign-in state; when signed in, the account's zip wins over this device's copy (the name never leaves the phone).
  useEffect(() => {
    let cancelled = false
    const apply = async (u: AuthUser | null) => {
      if (cancelled) return
      setUserAccount(u)
      if (!u) return
      try {
        const account = await auth.loadProfile(u)
        if (cancelled || !account) return
        // The account only has the zip; the child's name stays on this phone.
        const p: Profile = { ...account, childName: loadProfile()?.childName ?? '' }
        saveProfile(p)
        setProfile(p)
        setWelcoming(false)
      } catch {
        // Keep the device copy if the account can't be read right now.
      }
    }
    void auth.currentUser().then(apply)
    const off = auth.onChange((u) => void apply(u))
    return () => {
      cancelled = true
      off()
    }
  }, [auth])

  function updateProfile(next: Profile) {
    const homeMoved = next.zipCenter && (next.zipCenter.lat !== profile.zipCenter?.lat || next.zipCenter.lng !== profile.zipCenter?.lng)
    saveProfile(next)
    setProfile(next)
    if (user) void auth.saveProfile(user, next).catch(() => setSaveError('Couldn’t save to your account. Saved on this device.'))
    if (homeMoved && next.zipCenter && !here) {
      homeRef.current = next.zipCenter
      setCenter(next.zipCenter)
      void lookup(next.zipCenter)
    }
  }


  // Opening hours the weekly OpenStreetMap copy found for built-in and parent-added places.
  const [placeHours, setPlaceHours] = useState<Record<string, string>>({})
  useEffect(() => {
    let live = true
    void loadHoursFile().then((h) => live && setPlaceHours(h))
    return () => {
      live = false
    }
  }, [loadHoursFile])

  const stations = useMemo(() => {
    const withHours = (list: Station[]) => list.map((s) => (s.hours || !placeHours[s.id] ? s : { ...s, hours: placeHours[s.id] }))
    const found: Station[] = SEEDS.flatMap((s) => {
      const at = s.lat !== undefined && s.lng !== undefined ? [s.lat, s.lng] : seedCoords[s.id]
      return at ? [{ ...s, lat: at[0], lng: at[1], source: 'web' as const, createdAt: '' }] : []
    })
    const merged = mergeStations([...withHours(KNOWN_STATIONS), ...withHours(found)], withHours(userStations), osmStations)
    return applyChecks(merged, new Map(checks.map((c) => [c.stationId, c])))
  }, [userStations, osmStations, placeHours, seedCoords, checks])
  // Without the user's location, sort by what's near the map's centre but don't show distances.
  const views = useMemo(() => {
    // Only list places near where you are or where the map was searched, so a parent in
    // Missouri isn't shown Dallas spots. Searching by name still finds anything.
    const area = lastLookup ?? mapCenter
    const nearby = (s: Station) =>
      distanceMiles(area, s) <= NEARBY_MILES || (here !== null && distanceMiles(here, s) <= NEARBY_MILES)
    const shown = filters.query.trim() ? stations : stations.filter(nearby)
    const sorted = buildViews(shown, reviews, filters, here ?? mapCenter)
    return here ? sorted : sorted.map((v) => ({ ...v, distance: null }))
  }, [stations, reviews, filters, here, mapCenter, lastLookup])
  const selected = useMemo(() => {
    const shown = views.find((v) => v.station.id === selectedId)
    if (shown || !selectedId) return shown ?? null
    // Keep a place open after a parent answers "No" (which hides it from the list).
    const station = stations.find((s) => s.id === selectedId)
    return station ? (buildViews([station], reviews, { ...DEFAULT_FILTERS, query: station.name }, here)[0] ?? null) : null
  }, [views, selectedId, stations, reviews, here])
  const movedAway = lastLookup !== null && distanceMiles(lastLookup, mapCenter) > RESEARCH_DISTANCE_MILES

  // With accounts on, adding places and reviews needs an account. Parents never have to sign up:
  // the first time they add something we quietly make an account for this device (no email).
  const ensureAccount = useCallback(async () => {
    if (!auth.enabled || user) return
    try {
      setUserAccount(await auth.startAnonymous(profile))
    } catch {
      throw new Error('Couldn’t save right now. Check your connection and try again.')
    }
  }, [auth, user, profile])

  function select(id: string) {
    setAdding(false)
    setSettingsOpen(false)
    setFound(null)
    setSelectedId(id)
    const s = stations.find((x) => x.id === id)
    if (s) setCenter({ lat: s.lat, lng: s.lng })
  }

  function chooseFound(p: PlaceResult) {
    const match = stations.find((s) => sameAs(s, p))
    if (match) {
      select(match.id)
      return
    }
    setAdding(false)
    setSettingsOpen(false)
    setSelectedId(null)
    setFound(p)
    setCenter({ lat: p.lat, lng: p.lng })
  }

  function addFound(p: PlaceResult) {
    setDraft({ name: p.name, address: p.address, placeType: p.placeType, osmId: p.id })
    setPicked({ lat: p.lat, lng: p.lng })
    setFound(null)
    setAdding(true)
  }

  if (welcoming) {
    return (
      <Welcome
        auth={auth}
        lookupZip={lookupZip}
        onDone={(p) => {
          saveProfile(p)
          setProfile(p)
          homeRef.current = p.zipCenter ?? FALLBACK_CENTER
          setCenter(homeRef.current)
          setMapCenter(homeRef.current)
          setWelcoming(false)
        }}
      />
    )
  }

  return (
    <div className="app">
      <header className="header">
        <p className="wordmark" aria-label="changy, Changing Station Finder">changy<span>.</span></p>
        <div className="header__actions">
        <button className="pill" onClick={locate}>
          <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" aria-hidden="true">
            <circle cx="12" cy="12" r="3" />
            <path d="M12 2v3M12 19v3M2 12h3M19 12h3" />
          </svg>
          Near me
        </button>
        <button
          className="iconbtn"
          aria-label="Settings"
          aria-expanded={settingsOpen}
          onClick={() => {
            setAdding(false)
            setSelectedId(null)
            setSettingsOpen((o) => !o)
          }}
        >
          <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
            <circle cx="12" cy="12" r="3" />
            <path d="M19.4 15a1.7 1.7 0 0 0 .3 1.8l.1.1a2 2 0 1 1-2.8 2.8l-.1-.1a1.7 1.7 0 0 0-1.8-.3 1.7 1.7 0 0 0-1 1.5V21a2 2 0 1 1-4 0v-.1a1.7 1.7 0 0 0-1.1-1.5 1.7 1.7 0 0 0-1.8.3l-.1.1a2 2 0 1 1-2.8-2.8l.1-.1a1.7 1.7 0 0 0 .3-1.8 1.7 1.7 0 0 0-1.5-1H3a2 2 0 1 1 0-4h.1a1.7 1.7 0 0 0 1.5-1.1 1.7 1.7 0 0 0-.3-1.8l-.1-.1a2 2 0 1 1 2.8-2.8l.1.1a1.7 1.7 0 0 0 1.8.3H9a1.7 1.7 0 0 0 1-1.5V3a2 2 0 1 1 4 0v.1a1.7 1.7 0 0 0 1 1.5 1.7 1.7 0 0 0 1.8-.3l.1-.1a2 2 0 1 1 2.8 2.8l-.1.1a1.7 1.7 0 0 0-.3 1.8V9a1.7 1.7 0 0 0 1.5 1H21a2 2 0 1 1 0 4h-.1a1.7 1.7 0 0 0-1.5 1z" />
          </svg>
        </button>
        </div>
      </header>
      {locError && <p className="banner">{locError}</p>}
      {saveError && <p className="banner banner--error" role="alert">{saveError}</p>}

      <div className="mapwrap">
        <MapView
          center={center}
          user={here}
          views={views}
          selectedId={selectedId}
          onSelect={select}
          picked={adding ? picked : found}
          onPick={adding ? setPicked : undefined}
          onMove={setMapCenter}
        />
        {movedAway && osmStatus !== 'loading' && (
          <button className="research" onClick={() => void lookup(mapCenter)}>Search this area</button>
        )}
      </div>

      <main className="panel">
        {settingsOpen ? (
          <Settings
            profile={profile}
            user={user}
            auth={auth}
            lookupZip={lookupZip}
            onSave={updateProfile}
            onSendFeedback={(input) => store.sendFeedback(input)}
            onClose={() => setSettingsOpen(false)}
          />
        ) : adding ? (
          <AddStationForm
            key={draft?.name ?? 'new'}
            picked={picked}
            initial={draft}
            near={here ?? mapCenter}
            search={searchPlaces}
            lookupHours={lookupHours}
            onPickPlace={(at) => {
              setPicked(at)
              setCenter(at)
            }}
            onCancel={() => setAdding(false)}
            onSave={async (input) => {
              await ensureAccount()
              const s = await store.addStation(input)
              await reload()
              setAdding(false)
              setSelectedId(s.id)
            }}
          />
        ) : found ? (
          <FoundPlace place={found} onAdd={() => addFound(found)} onClose={() => setFound(null)} />
        ) : selected ? (
          <StationDetail
            view={selected}
            reviews={reviews.filter((r) => r.stationId === selected.station.id)}
            onClose={() => setSelectedId(null)}
            onAddReview={async (r) => {
              await ensureAccount()
              await store.addReview({ ...r, stationId: selected.station.id })
              await reload()
            }}
            onReport={async (r) => {
              await ensureAccount()
              await store.addReport({ ...r, stationId: selected.station.id })
            }}
            check={checks.find((c) => c.stationId === selected.station.id)}
            myAnswer={myChecks[selected.station.id]}
            onCheck={async (hasTable) => {
              const id = selected.station.id
              await ensureAccount()
              await store.addCheck(id, hasTable)
              const next = { ...myChecks, [id]: hasTable }
              setMyChecks(next)
              try {
                localStorage.setItem(MY_CHECKS_KEY, JSON.stringify(next))
              } catch {
                // Not remembered on this device; the answer is still saved.
              }
              setChecks(await store.listChecks())
            }}
          />
        ) : (
          <>
            <h1>Where can I change <span className="kidname">{profile.childName || 'this little one'}</span>?</h1>
            <FilterBar filters={filters} onChange={setFilters} />
            {osmStatus === 'loading' && <p className="status">Looking up changing tables nearby…</p>}
            {osmStatus === 'error' && (
              <p className="status status--error">
                OpenStreetMap’s free servers are busy right now, so only saved places are shown.{' '}
                <button className="link" onClick={() => void lookup(lastLookup ?? mapCenter)}>Try again</button>
              </p>
            )}
            <StationList views={views} onSelect={select} />
            <PlaceSearch
              query={filters.query}
              near={here ?? mapCenter}
              search={searchPlaces}
              hide={(p) => stations.some((s) => sameAs(s, p))}
              onChoose={chooseFound}
            />
          </>
        )}
      </main>

      {!adding && (
        <button
          className="fab"
          aria-label="Add a place"
          onClick={() => {
            setSelectedId(null)
            setSettingsOpen(false)
            setFound(null)
            setDraft(undefined)
            setPicked(here)
            setAdding(true)
          }}
        >+</button>
      )}
    </div>
  )
}
