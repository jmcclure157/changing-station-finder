import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { AddStationForm } from './components/AddStationForm'
import { FilterBar } from './components/FilterBar'
import { MapView } from './components/MapView'
import { Settings } from './components/Settings'
import { StationDetail } from './components/StationDetail'
import { StationList } from './components/StationList'
import { Welcome } from './components/Welcome'
import { KNOWN_STATIONS } from './data/known'
import { fetchOsmStations, mergeStations } from './data/osm'
import { type DataStore } from './data/store'
import { buildViews, DEFAULT_FILTERS, type Filters } from './lib/filter'
import { distanceMiles } from './lib/geo'
import { EMPTY_PROFILE, loadProfile, lookupZip as defaultLookupZip, saveProfile, type Profile, type ZipLookup } from './lib/profile'
import type { LatLng, Review, Station } from './types'

// Used until the browser shares the user's location.
export const FALLBACK_CENTER: LatLng = { lat: 32.8241, lng: -96.7907 } // Knox-Henderson, Dallas

/** Pan this far (miles) from the last lookup before offering "Search this area". */
const RESEARCH_DISTANCE_MILES = 2

type OsmStatus = 'idle' | 'loading' | 'done' | 'error'

interface Props {
  store: DataStore
  loadNearby?: (center: LatLng) => Promise<Station[]>
  lookupZip?: ZipLookup
}

export default function App({ store, loadNearby = fetchOsmStations, lookupZip = defaultLookupZip }: Props) {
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
  const [user, setUser] = useState<LatLng | null>(null)
  const [center, setCenter] = useState<LatLng>(home)
  const [mapCenter, setMapCenter] = useState<LatLng>(home)
  const [lastLookup, setLastLookup] = useState<LatLng | null>(null)
  const [selectedId, setSelectedId] = useState<string | null>(null)
  const [adding, setAdding] = useState(false)
  const [picked, setPicked] = useState<LatLng | null>(null)
  const [locError, setLocError] = useState<string | null>(null)
  const lookupId = useRef(0)

  const reload = useCallback(async () => {
    const [s, r] = await Promise.all([store.listStations(), store.listReviews()])
    setUserStations(s)
    setReviews(r)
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
        setUser(here)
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

  // Ask for location once the welcome screen is out of the way.
  useEffect(() => {
    if (!welcoming) locate()
  }, [locate, welcoming])

  function updateProfile(next: Profile) {
    const homeMoved = next.zipCenter && (next.zipCenter.lat !== profile.zipCenter?.lat || next.zipCenter.lng !== profile.zipCenter?.lng)
    saveProfile(next)
    setProfile(next)
    if (homeMoved && next.zipCenter && !user) {
      homeRef.current = next.zipCenter
      setCenter(next.zipCenter)
      void lookup(next.zipCenter)
    }
  }


  const stations = useMemo(
    () => mergeStations(KNOWN_STATIONS, userStations, osmStations),
    [userStations, osmStations],
  )
  // Without the user's location, sort by what's near the map's centre but don't show distances.
  const views = useMemo(() => {
    const sorted = buildViews(stations, reviews, filters, user ?? mapCenter)
    return user ? sorted : sorted.map((v) => ({ ...v, distance: null }))
  }, [stations, reviews, filters, user, mapCenter])
  const selected = views.find((v) => v.station.id === selectedId) ?? null
  const movedAway = lastLookup !== null && distanceMiles(lastLookup, mapCenter) > RESEARCH_DISTANCE_MILES

  function select(id: string) {
    setAdding(false)
    setSettingsOpen(false)
    setSelectedId(id)
    const s = stations.find((x) => x.id === id)
    if (s) setCenter({ lat: s.lat, lng: s.lng })
  }

  if (welcoming) {
    return (
      <Welcome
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

      <div className="mapwrap">
        <MapView
          center={center}
          user={user}
          views={views}
          selectedId={selectedId}
          onSelect={select}
          picked={adding ? picked : null}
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
            lookupZip={lookupZip}
            onSave={(p) => {
              updateProfile(p)
              setSettingsOpen(false)
            }}
            onClose={() => setSettingsOpen(false)}
          />
        ) : adding ? (
          <AddStationForm
            picked={picked}
            onCancel={() => setAdding(false)}
            onSave={async (input) => {
              const s = await store.addStation(input)
              await reload()
              setAdding(false)
              setSelectedId(s.id)
            }}
          />
        ) : selected ? (
          <StationDetail
            view={selected}
            reviews={reviews.filter((r) => r.stationId === selected.station.id)}
            onClose={() => setSelectedId(null)}
            onAddReview={async (r) => {
              await store.addReview({ ...r, stationId: selected.station.id })
              await reload()
            }}
          />
        ) : (
          <>
            <h1>Where can I change <span className="kidname">{profile.childName || 'this little one'}</span>?</h1>
            <FilterBar filters={filters} onChange={setFilters} />
            {osmStatus === 'loading' && <p className="status">Looking up changing tables nearby…</p>}
            {osmStatus === 'error' && (
              <p className="status status--error">
                Couldn't reach OpenStreetMap, so only saved places are shown.{' '}
                <button className="link" onClick={() => void lookup(lastLookup ?? mapCenter)}>Try again</button>
              </p>
            )}
            <StationList views={views} onSelect={select} />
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
            setPicked(user)
            setAdding(true)
          }}
        >+</button>
      )}
    </div>
  )
}
