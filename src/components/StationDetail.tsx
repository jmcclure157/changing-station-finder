import { useState } from 'react'
import type { StationView } from '../lib/filter'
import { formatDistance } from '../lib/geo'
import { DiaperPicker, Diapers } from './Diapers'
import { LOCATION_LABELS, PLACE_LABELS, SOURCE_LABELS, type Review } from '../types'

interface Props {
  view: StationView
  reviews: Review[]
  onClose: () => void
  onAddReview: (r: { cleanliness: number; friendliness: number; working: boolean; comment: string }) => Promise<void>
  /** Set when the visitor must sign in before reviewing. */
  onNeedAccount?: () => void
}

const AMENITY_LABELS = { liners: 'Liners', wipes: 'Wipes', trash: 'Diaper trash', sink: 'Sink nearby' }

export function StationDetail({ view, reviews, onClose, onAddReview, onNeedAccount }: Props) {
  const { station, rating, distance } = view
  const [cleanliness, setCleanliness] = useState(0)
  const [friendliness, setFriendliness] = useState(0)
  const [working, setWorking] = useState(true)
  const [comment, setComment] = useState('')
  const [saving, setSaving] = useState(false)
  const [error, setError] = useState<string | null>(null)

  const directions = `https://www.google.com/maps/dir/?api=1&destination=${station.lat},${station.lng}`

  async function submit(e: React.FormEvent) {
    e.preventDefault()
    if (cleanliness === 0 || friendliness === 0) return
    setSaving(true)
    setError(null)
    try {
      await onAddReview({ cleanliness, friendliness, working, comment: comment.trim() })
      setCleanliness(0)
      setFriendliness(0)
      setComment('')
      setWorking(true)
    } catch {
      setError('Couldn’t post your review. Check your connection and try again.')
    } finally {
      setSaving(false)
    }
  }

  const sorted = [...reviews].sort((a, b) => b.createdAt.localeCompare(a.createdAt))

  if (station.hasTable === false) {
    return (
      <section className="detail" aria-label={station.name}>
        <button className="detail__close" onClick={onClose} aria-label="Close">✕</button>
        <h2>{station.name}</h2>
        <p className="muted">
          {PLACE_LABELS[station.placeType]} · {station.address}
          {distance !== null && ` · ${formatDistance(distance)} away`}
        </p>
        <p className="none-banner">✗ No changing table here</p>
        {station.notes && <p className="notes">{station.notes}</p>}
        <p className="muted">{SOURCE_LABELS[station.source]}</p>
      </section>
    )
  }

  return (
    <section className="detail" aria-label={station.name}>
      <button className="detail__close" onClick={onClose} aria-label="Close">✕</button>
      <h2>{station.name}</h2>
      <p className="muted">
        {PLACE_LABELS[station.placeType]} · {station.address}
        {distance !== null && ` · ${formatDistance(distance)} away`}
      </p>
      <p className="muted">{SOURCE_LABELS[station.source]}</p>

      <div className="summary">
        {rating.average !== null ? (
          <>
            <div className="scores">
              <div className="score">
                <span className="score__label">Baby friendliness</span>
                {rating.friendliness !== null ? (
                  <>
                    <Diapers value={rating.friendliness} size={24} label={`Baby friendliness ${rating.friendliness} out of 5 diapers`} />
                    <span className="score__num">{rating.friendliness}</span>
                  </>
                ) : (
                  <span className="muted">Not rated yet</span>
                )}
              </div>
              <div className="score">
                <span className="score__label">Cleanliness</span>
                <Diapers value={rating.average} size={24} label={`Cleanliness ${rating.average} out of 5 diapers`} />
                <span className="score__num">{rating.average}</span>
              </div>
            </div>
            <span className="muted">From {rating.count} review{rating.count === 1 ? '' : 's'}</span>
            {rating.workingRate !== null && rating.workingRate < 1 && (
              <span className="warn">⚠ {Math.round((1 - rating.workingRate) * 100)}% of visits found it broken or missing</span>
            )}
          </>
        ) : (
          <span className="muted">No reviews yet. Be the first!</span>
        )}
      </div>

      <h3>Where it is</h3>
      {station.locations.length > 0 ? (
        <div className="chips">
          {station.locations.map((l) => <span key={l} className="chip">{LOCATION_LABELS[l]}</span>)}
        </div>
      ) : (
        <p className="muted">Not reported yet. Mention it in your review!</p>
      )}

      <h3>Stocked with</h3>
      {station.amenities ? (
        <div className="chips">
          {(Object.keys(AMENITY_LABELS) as (keyof typeof AMENITY_LABELS)[]).map((k) => (
            <span key={k} className={`chip ${station.amenities?.[k] ? '' : 'chip--off'}`}>
              {station.amenities?.[k] ? '✓' : '✗'} {AMENITY_LABELS[k]}
            </span>
          ))}
        </div>
      ) : (
        <p className="muted">Not reported yet.</p>
      )}
      {station.notes && <p className="notes">{station.notes}</p>}

      <a className="button" href={directions} target="_blank" rel="noreferrer">Get directions</a>

      <h3>Leave a review</h3>
      {onNeedAccount ? (
        <div className="notes">
          <p style={{ margin: '0 0 8px' }}>Sign in or create a free account to rate this place in diapers.</p>
          <button type="button" className="button" onClick={onNeedAccount}>Sign in to review</button>
        </div>
      ) : (
      <form className="form" onSubmit={submit}>
        <DiaperPicker label="Baby friendliness" value={friendliness} onChange={setFriendliness} />
        <p className="hint">High chairs, room for a stroller, welcoming staff.</p>
        <DiaperPicker label="Cleanliness" value={cleanliness} onChange={setCleanliness} />
        <p className="hint">How clean was the changing table?</p>
        <label className="check">
          <input type="checkbox" checked={working} onChange={(e) => setWorking(e.target.checked)} />
          The table was there and working
        </label>
        <textarea placeholder="How was it? (optional)" value={comment} onChange={(e) => setComment(e.target.value)} rows={3} />
        <button className="button" type="submit" disabled={cleanliness === 0 || friendliness === 0 || saving}>
          {cleanliness === 0 || friendliness === 0 ? 'Tap both diaper ratings' : 'Post review'}
        </button>
        {error && <p className="warn" role="alert">{error}</p>}
      </form>
      )}

      <h3>Reviews</h3>
      {sorted.length === 0 && <p className="muted">Nothing yet.</p>}
      <ul className="reviews">
        {sorted.map((r) => (
          <li key={r.id}>
            <span className="review__scores">
              {r.friendliness !== undefined && (
                <span><Diapers value={r.friendliness} size={16} label={`Baby friendliness ${r.friendliness} out of 5`} /> friendly</span>
              )}
              <span><Diapers value={r.cleanliness} size={16} label={`Cleanliness ${r.cleanliness} out of 5`} /> clean</span>
            </span>
            {!r.working && <span className="warn"> · table broken/missing</span>}
            <span className="muted"> · {new Date(r.createdAt).toLocaleDateString()}</span>
            {r.comment && <p>{r.comment}</p>}
          </li>
        ))}
      </ul>
    </section>
  )
}
