import { useCallback, useEffect, useMemo, useState } from 'react'
import { AddStationForm } from './components/AddStationForm'
import { FilterBar } from './components/FilterBar'
import { MapView } from './components/MapView'
import { StationDetail } from './components/StationDetail'
import { StationList } from './components/StationList'
import { type DataStore } from './data/store'
import { buildViews, DEFAULT_FILTERS, type Filters } from './lib/filter'
import type { LatLng, Review, Station } from './types'

// Used until the browser shares the user's location (downtown Chicago, where the sample data lives).
const FALLBACK_CENTER: LatLng = { lat: 41.8843, lng: -87.6276 }

export default function App({ store }: { store: DataStore }) {
  const [stations, setStations] = useState<Station[]>([])
  const [reviews, setReviews] = useState<Review[]>([])
  const [filters, setFilters] = useState<Filters>(DEFAULT_FILTERS)
  const [user, setUser] = useState<LatLng | null>(null)
  const [center, setCenter] = useState<LatLng>(FALLBACK_CENTER)
  const [selectedId, setSelectedId] = useState<string | null>(null)
  const [adding, setAdding] = useState(false)
  const [picked, setPicked] = useState<LatLng | null>(null)
  const [locError, setLocError] = useState<string | null>(null)

  const reload = useCallback(async () => {
    const [s, r] = await Promise.all([store.listStations(), store.listReviews()])
    setStations(s)
    setReviews(r)
  }, [store])

  useEffect(() => {
    void reload()
  }, [reload])

  const locate = useCallback(() => {
    if (!navigator.geolocation) {
      setLocError('Location is not available in this browser.')
      return
    }
    navigator.geolocation.getCurrentPosition(
      (pos) => {
        const here = { lat: pos.coords.latitude, lng: pos.coords.longitude }
        setUser(here)
        setCenter(here)
        setLocError(null)
      },
      () => setLocError('Location is off, so distances are hidden. Showing sample area.'),
      { enableHighAccuracy: true, timeout: 10000 },
    )
  }, [])

  useEffect(() => {
    locate()
  }, [locate])

  const views = useMemo(() => buildViews(stations, reviews, filters, user), [stations, reviews, filters, user])
  const selected = views.find((v) => v.station.id === selectedId) ?? null

  function select(id: string) {
    setAdding(false)
    setSelectedId(id)
    const s = stations.find((x) => x.id === id)
    if (s) setCenter({ lat: s.lat, lng: s.lng })
  }

  return (
    <div className="app">
      <header className="header">
        <h1>🚼 Changing Station Finder</h1>
        <button className="link" onClick={locate}>📍 Near me</button>
      </header>
      {locError && <p className="banner">{locError}</p>}

      <MapView
        center={center}
        user={user}
        views={views}
        selectedId={selectedId}
        onSelect={select}
        picked={adding ? picked : null}
        onPick={adding ? setPicked : undefined}
      />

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
            <FilterBar filters={filters} onChange={setFilters} />
            <StationList views={views} onSelect={select} />
          </>
        )}
      </main>

      {!adding && (
        <button
          className="fab"
          aria-label="Add a changing station"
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
