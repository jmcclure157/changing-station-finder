import { useState } from 'react'
import { LOCATION_LABELS, PLACE_LABELS, type Amenities, type LatLng, type PlaceType, type RestroomLocation, type Station } from '../types'

/** Details to start with, e.g. from a business found by search. */
export interface StationDraft {
  name: string
  address: string
  placeType: PlaceType
}

interface Props {
  picked: LatLng | null
  initial?: StationDraft
  onCancel: () => void
  onSave: (s: Omit<Station, 'id' | 'createdAt' | 'source'>) => Promise<void>
}

export function AddStationForm({ picked, initial, onCancel, onSave }: Props) {
  const [name, setName] = useState(initial?.name ?? '')
  const [address, setAddress] = useState(initial?.address ?? '')
  const [placeType, setPlaceType] = useState<PlaceType>(initial?.placeType ?? 'restaurant')
  const [locations, setLocations] = useState<RestroomLocation[]>([])
  const [amenities, setAmenities] = useState<Amenities>({ liners: false, wipes: false, trash: true, sink: true })
  const [notes, setNotes] = useState('')
  const [hasTable, setHasTable] = useState(true)
  const [error, setError] = useState<string | null>(null)
  const [saving, setSaving] = useState(false)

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
        <input placeholder="Place name" value={name} onChange={(e) => setName(e.target.value)} required />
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
