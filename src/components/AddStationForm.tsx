import { useEffect, useState } from 'react'
import type { PlaceResult } from '../data/search'
import { distanceMiles } from '../lib/geo'
import type { PlaceSearchFn } from './PlaceSearch'
import { OpenStatus } from './OpenStatus'
import { LOCATION_LABELS, PLACE_LABELS, type Amenities, type LatLng, type PlaceType, type RestroomLocation, type Station } from '../types'

/** Details to start with, e.g. from a business found by search. */
export interface StationDraft {
  name: string
  address: string
  placeType: PlaceType
  /** The OpenStreetMap id it came from (osm-node-123), used to look up its hours. */
  osmId?: string
}

interface Props {
  picked: LatLng | null
  initial?: StationDraft
  /** Where to look for matching businesses (the parent's location, or the map center). */
  near?: LatLng
  /** Business search; when given, typing a name suggests nearby matches with their addresses. */
  search?: PlaceSearchFn
  /** A suggestion was chosen: put the pin on it. */
  onPickPlace?: (at: LatLng) => void
  /** Opening hours for an OpenStreetMap place id, or null when unknown. */
  lookupHours?: (osmId: string) => Promise<string | null>
  onCancel: () => void
  onSave: (s: Omit<Station, 'id' | 'createdAt' | 'source'>) => Promise<void>
}

const MIN_CHARS = 3
const DEBOUNCE_MS = 350
const MAX_SUGGESTIONS = 6
/** Ignore same-named places too far away to be the one the parent is standing in. */
const MAX_MILES = 60

type Suggestions = { query: string; results: PlaceResult[] } | null

function milesLabel(mi: number): string {
  return mi < 10 ? `${mi.toFixed(1)} mi` : `${Math.round(mi)} mi`
}

export function AddStationForm({ picked, initial, near, search, onPickPlace, lookupHours, onCancel, onSave }: Props) {
  const [name, setName] = useState(initial?.name ?? '')
  const [address, setAddress] = useState(initial?.address ?? '')
  const [placeType, setPlaceType] = useState<PlaceType>(initial?.placeType ?? 'restaurant')
  const [locations, setLocations] = useState<RestroomLocation[]>([])
  const [amenities, setAmenities] = useState<Amenities>({ liners: false, wipes: false, trash: true, sink: true })
  const [notes, setNotes] = useState('')
  const [hasTable, setHasTable] = useState(true)
  const [error, setError] = useState<string | null>(null)
  const [saving, setSaving] = useState(false)
  // Hours for the business chosen from OpenStreetMap: undefined = none chosen, null = unknown.
  const [hours, setHours] = useState<{ forId: string; value: string | null } | undefined>(undefined)
  const [hoursFor, setHoursFor] = useState<string | undefined>(initial?.osmId)

  useEffect(() => {
    if (!hoursFor || !lookupHours) return
    let live = true
    lookupHours(hoursFor).then(
      (value) => live && setHours({ forId: hoursFor, value }),
      () => live && setHours({ forId: hoursFor, value: null }),
    )
    return () => {
      live = false
    }
  }, [hoursFor, lookupHours])
  const foundHours = hours && hours.forId === hoursFor ? hours.value : null
  // Only suggest while the parent is typing a name, not after they chose one.
  const [typing, setTyping] = useState(false)
  const [suggestions, setSuggestions] = useState<Suggestions>(null)
  const q = name.trim()

  useEffect(() => {
    if (!search || !near || !typing || q.length < MIN_CHARS) return
    const controller = new AbortController()
    const timer = setTimeout(() => {
      search(q, near, controller.signal)
        .then((found) => {
          const results = found
            .map((r) => ({ r, d: distanceMiles(near, r) }))
            .filter((x) => x.d <= MAX_MILES)
            .sort((a, b) => a.d - b.d)
            .slice(0, MAX_SUGGESTIONS)
            .map((x) => x.r)
          setSuggestions({ query: q, results })
        })
        .catch(() => {
          // Suggestions are a shortcut; typing the details by hand still works.
        })
    }, DEBOUNCE_MS)
    return () => {
      clearTimeout(timer)
      controller.abort()
    }
    // near is read when the search runs; moving the map shouldn't search again.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [q, typing, search])

  const shown = typing && suggestions && suggestions.query === q ? suggestions.results : []

  function choose(r: PlaceResult) {
    setName(r.name)
    setAddress(r.address)
    setPlaceType(r.placeType)
    setTyping(false)
    setHoursFor(r.id)
    onPickPlace?.({ lat: r.lat, lng: r.lng })
  }

  const toggleLocation = (l: RestroomLocation) =>
    setLocations((cur) => (cur.includes(l) ? cur.filter((x) => x !== l) : [...cur, l]))

  const ready = name.trim() && picked && (!hasTable || locations.length > 0)

  async function submit(e: React.FormEvent) {
    e.preventDefault()
    if (!ready || !picked) return
    setSaving(true)
    setError(null)
    try {
      await onSave({
        name: name.trim(), address: address.trim(), placeType,
        locations: hasTable ? locations : [],
        amenities: hasTable ? amenities : undefined,
        hasTable: hasTable ? undefined : false,
        notes: notes.trim() || undefined, lat: picked.lat, lng: picked.lng,
        hours: foundHours ?? undefined,
      })
    } catch {
      setError('Couldn’t save this place. Check your connection and try again.')
    } finally {
      setSaving(false)
    }
  }

  return (
    <section className="detail" aria-label="Add a place">
      <button className="detail__close" onClick={onCancel} aria-label="Close">✕</button>
      <h2>Add a place</h2>
      <p className={picked ? 'muted' : 'warn'}>
        {picked ? 'Location set. Tap the map again to move it.' : 'Tap the map where the place is.'}
      </p>
      <form className="form" onSubmit={submit}>
        <input
          placeholder="Place name, e.g. Whole Foods"
          aria-label="Place name"
          value={name}
          onChange={(e) => {
            setName(e.target.value)
            setTyping(true)
            setHoursFor(undefined)
          }}
          autoComplete="off"
          required
        />
        {shown.length > 0 && (
          <ul className="suggest" aria-label="Nearby matches">
            {shown.map((r) => (
              <li key={r.id}>
                <button type="button" onClick={() => choose(r)}>
                  <strong>{r.name}</strong>
                  <span>{r.address || PLACE_LABELS[r.placeType]}</span>
                  {near && <em>{milesLabel(distanceMiles(near, r))}</em>}
                </button>
              </li>
            ))}
          </ul>
        )}
        {foundHours && <OpenStatus hours={foundHours} />}
        <input placeholder="Address (optional)" value={address} onChange={(e) => setAddress(e.target.value)} />
        <select aria-label="Place type" value={placeType} onChange={(e) => setPlaceType(e.target.value as PlaceType)}>
          {Object.entries(PLACE_LABELS).map(([v, l]) => <option key={v} value={v}>{l}</option>)}
        </select>
        <div className="toggle" role="radiogroup" aria-label="Does it have a changing table?">
          <button type="button" role="radio" aria-checked={hasTable} className={hasTable ? 'on' : ''} onClick={() => setHasTable(true)}>Has a changing table</button>
          <button type="button" role="radio" aria-checked={!hasTable} className={!hasTable ? 'on' : ''} onClick={() => setHasTable(false)}>No changing table</button>
        </div>
        {hasTable && (<>
        <fieldset>
          <legend>Which restroom?</legend>
          {(Object.keys(LOCATION_LABELS) as RestroomLocation[]).map((l) => (
            <label key={l} className="check">
              <input type="checkbox" checked={locations.includes(l)} onChange={() => toggleLocation(l)} />
              {LOCATION_LABELS[l]}
            </label>
          ))}
        </fieldset>
        <fieldset>
          <legend>What's there?</legend>
          {(['liners', 'wipes', 'trash', 'sink'] as const).map((k) => (
            <label key={k} className="check">
              <input type="checkbox" checked={amenities[k]} onChange={(e) => setAmenities({ ...amenities, [k]: e.target.checked })} />
              {{ liners: 'Liners', wipes: 'Wipes', trash: 'Diaper trash', sink: 'Sink nearby' }[k]}
            </label>
          ))}
        </fieldset>
        </>)}
        <textarea placeholder="Tips (e.g. ask staff for the key)" value={notes} onChange={(e) => setNotes(e.target.value)} rows={2} />
        <button className="button" type="submit" disabled={!ready || saving}>{saving ? 'Saving…' : 'Save station'}</button>
        {error && <p className="warn" role="alert">{error}</p>}
      </form>
    </section>
  )
}
