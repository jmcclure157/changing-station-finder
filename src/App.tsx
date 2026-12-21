import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { AddStationForm } from './components/AddStationForm'
import { FilterBar } from './components/FilterBar'
import { KidHeadline } from './components/KidHeadline'
import { MapView } from './components/MapView'
import { StationDetail } from './components/StationDetail'
import { StationList } from './components/StationList'
import { KNOWN_STATIONS } from './data/known'
import { fetchOsmStations, mergeStations } from './data/osm'
import { type DataStore } from './data/store'
import { buildViews, DEFAULT_FILTERS, type Filters } from './lib/filter'
import { distanceMiles } from './lib/geo'
import type { LatLng, Review, Station } from './types'

// Used until the browser shares the user's location.
export const FALLBACK_CENTER: LatLng = { lat: 32.8241, lng: -96.7907 } // Knox-Henderson, Dallas

/** Pan this far (miles) from the last lookup before offering "Search this area". */
const RESEARCH_DISTANCE_MILES = 2

type OsmStatus = 'idle' | 'loading' | 'done' | 'error'

interface Props {
  store: DataStore
  loadNearby?: (center: LatLng) => Promise<Station[]>
}

export default function App({ store, loadNearby = fetchOsmStations }: Props) {
  const [userStations, setUserStations] = useState<Station[]>([])
  const [osmStations, setOsmStations] = useState<Station[]>([])
  const [osmStatus, setOsmStatus] = useState<OsmStatus>('idle')
  const [reviews, setReviews] = useState<Review[]>([])
  const [filters, setFilters] = useState<Filters>(DEFAULT_FILTERS)
  const [user, setUser] = useState<LatLng | null>(null)
  const [center, setCenter] = useState<LatLng>(FALLBACK_CENTER)
  const [mapCenter, setMapCenter] = useState<LatLng>(FALLBACK_CENTER)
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
      void lookup(FALLBACK_CENTER)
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
        setLocError('Location is off, so distances are hidden. Showing Dallas; drag the map to look elsewhere.')
        void lookup(FALLBACK_CENTER)
      },
      { enableHighAccuracy: true, timeout: 10000 },
    )
  }, [lookup])

  useEffect(() => {
    locate()
  }, [locate])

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
    setSelectedId(id)
    const s = stations.find((x) => x.id === id)
    if (s) setCenter({ lat: s.lat, lng: s.lng })
  }

  return (
    <div className="app">
      <header className="header">
        <p className="wordmark" aria-label="changy, Changing Station Finder">changy<span>.</span></p>
        <button className="pill" onClick={locate}>
          <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" aria-hidden="true">
            <circle cx="12" cy="12" r="3" />
            <path d="M12 2v3M12 19v3M2 12h3M19 12h3" />
          </svg>
          Near me
        </button>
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
        {adding ? (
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
            <KidHeadline />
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
            setPicked(user)
            setAdding(true)
          }}
        >+</button>
      )}
    </div>
  )
}
