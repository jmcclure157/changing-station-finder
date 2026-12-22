import { useState } from 'react'
import type { StationView } from '../lib/filter'
import { formatDistance } from '../lib/geo'
import { DiaperPicker, Diapers } from './Diapers'
import { WeekHours } from './OpenStatus'
import { parseHours } from '../lib/hours'
import { LOCATION_LABELS, PLACE_LABELS, REPORT_LABELS, REPORT_NOTE_MAX, SOURCE_LABELS, LIKELY_NOTE, type CheckTotal, type ReportReason, type Review, type Station } from '../types'

interface Props {
  view: StationView
  reviews: Review[]
  onClose: () => void
  onAddReview: (r: { cleanliness: number; friendliness: number; working: boolean; comment: string }) => Promise<void>
  onReport: (r: Report) => Promise<void>
  /** Totals of "Is there a changing table here?" answers. */
  check?: CheckTotal
  /** What this parent last answered here, if anything. */
  myAnswer?: boolean
  onCheck?: (hasTable: boolean) => Promise<void>
}

/** One tap: "Is there a changing table here?" Yes / No, with what other parents said. */
function CheckTable({ check, myAnswer, onCheck }: Pick<Props, 'check' | 'myAnswer' | 'onCheck'>) {
  const [saving, setSaving] = useState(false)
  const [error, setError] = useState<string | null>(null)
  if (!onCheck) return null
  const answer = async (hasTable: boolean) => {
    setSaving(true)
    setError(null)
    try {
      await onCheck(hasTable)
    } catch {
      setError('Couldn’t save your answer. Check your connection and try again.')
    } finally {
      setSaving(false)
    }
  }
  const yes = check?.yes ?? 0
  const no = check?.no ?? 0
  return (
    <div className="confirm" role="group" aria-label="Is there a changing table here?">
      <p className="confirm__q">Is there a changing table here?</p>
      <div className="confirm__buttons">
        <button type="button" className={myAnswer === true ? 'on' : ''} aria-pressed={myAnswer === true} disabled={saving} onClick={() => void answer(true)}>Yes</button>
        <button type="button" className={myAnswer === false ? 'on' : ''} aria-pressed={myAnswer === false} disabled={saving} onClick={() => void answer(false)}>No</button>
      </div>
      <p className="muted small">
        {yes + no === 0
          ? 'No parent has answered yet. Be the first!'
          : `${yes} parent${yes === 1 ? '' : 's'} said yes · ${no} said no`}
        {myAnswer !== undefined && ' · Thanks for checking!'}
      </p>
      {error && <p className="warn" role="alert">{error}</p>}
    </div>
  )
}

/** "Found online" places link to where we read it. */
function Source({ station }: { station: Station }) {
  if (station.source !== 'web' || !station.sourceUrl) return <p className="muted">{SOURCE_LABELS[station.source]}</p>
  return (
    <p className="muted">
      {SOURCE_LABELS.web}{station.sourceDate ? ` (${station.sourceDate})` : ''} ·{' '}
      <a href={station.sourceUrl} target="_blank" rel="noreferrer">source</a>. Things change, so please confirm below.
    </p>
  )
}

export interface Report {
  reviewId?: string
  reason: ReportReason
  note?: string
}

const AMENITY_LABELS = { liners: 'Liners', wipes: 'Wipes', trash: 'Diaper trash', sink: 'Sink nearby' }
const REPORT_FAILED = 'Couldn’t send your report. Check your connection and try again.'

/** "Report a problem" button that opens a short form for the whole place. */
function ReportProblem({ onReport }: { onReport: Props['onReport'] }) {
  const [open, setOpen] = useState(false)
  const [reason, setReason] = useState<ReportReason | null>(null)
  const [note, setNote] = useState('')
  const [sending, setSending] = useState(false)
  const [sent, setSent] = useState(false)
  const [error, setError] = useState<string | null>(null)

  async function send(e: React.FormEvent) {
    e.preventDefault()
    if (!reason) return
    setSending(true)
    setError(null)
    try {
      await onReport({ reason, note: note.trim() || undefined })
      setSent(true)
      setOpen(false)
      setReason(null)
      setNote('')
    } catch {
      setError(REPORT_FAILED)
    } finally {
      setSending(false)
    }
  }

  if (sent) return <p className="muted report__done" role="status">Thanks! We’ll take a look.</p>
  if (!open) {
    return (
      <button className="link link--tap" type="button" onClick={() => setOpen(true)}>Report a problem</button>
    )
  }
  return (
    <form className="form report" onSubmit={send}>
      <fieldset>
        <legend>What’s wrong?</legend>
        {(Object.keys(REPORT_LABELS) as ReportReason[]).map((r) => (
          <label key={r} className="check">
            <input type="radio" name="report-reason" value={r} checked={reason === r} onChange={() => setReason(r)} />
            {REPORT_LABELS[r]}
          </label>
        ))}
      </fieldset>
      <label className="field">
        Anything else? (optional)
        <textarea value={note} onChange={(e) => setNote(e.target.value)} rows={3} maxLength={REPORT_NOTE_MAX} />
      </label>
      <button className="button" type="submit" disabled={!reason || sending}>
        {reason ? 'Send' : 'Pick a reason'}
      </button>
      <button className="link link--tap" type="button" onClick={() => setOpen(false)}>Cancel</button>
      {error && <p className="warn" role="alert">{error}</p>}
    </form>
  )
}

/** Small "Report" link on a review, with a one-tap inline confirm. */
function ReportReview({ reviewId, onReport }: { reviewId: string; onReport: Props['onReport'] }) {
  const [state, setState] = useState<'idle' | 'confirm' | 'sending' | 'sent' | 'error'>('idle')

  async function send() {
    setState('sending')
    try {
      await onReport({ reviewId, reason: 'inappropriate' })
      setState('sent')
    } catch {
      setState('error')
    }
  }

  if (state === 'sent') return <p className="muted" role="status">Reported. Thanks! We’ll take a look.</p>
  if (state === 'idle') {
    return <button className="link link--tap link--small" type="button" onClick={() => setState('confirm')}>Report</button>
  }
  return (
    <div className="report__confirm">
      <span>Report this review as inappropriate?</span>
      <button className="link link--tap" type="button" onClick={() => void send()} disabled={state === 'sending'}>Yes, report it</button>
      <button className="link link--tap" type="button" onClick={() => setState('idle')}>Cancel</button>
      {state === 'error' && <p className="warn" role="alert">{REPORT_FAILED}</p>}
    </div>
  )
}

export function StationDetail({ view, reviews, onClose, onAddReview, onReport, check, myAnswer, onCheck }: Props) {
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
        <Source station={station} />
        <CheckTable check={check} myAnswer={myAnswer} onCheck={onCheck} />
        <ReportProblem onReport={onReport} />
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
      <Source station={station} />
      {station.likely && rating.count === 0 && !station.confirmedBy && <p className="banner">{LIKELY_NOTE}</p>}
      <CheckTable check={check} myAnswer={myAnswer} onCheck={onCheck} />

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

      {parseHours(station.hours) && (
        <>
          <h3>Hours</h3>
          <WeekHours hours={station.hours} />
        </>
      )}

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
      <ReportProblem onReport={onReport} />

      <h3>Leave a review</h3>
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
            <ReportReview reviewId={r.id} onReport={onReport} />
          </li>
        ))}
      </ul>
    </section>
  )
}
