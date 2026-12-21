import { useEffect, useRef, useState } from 'react'
import type { PlaceResult } from '../data/search'
import { PLACE_LABELS, type LatLng } from '../types'

export type PlaceSearchFn = (query: string, near: LatLng, signal?: AbortSignal) => Promise<PlaceResult[]>

interface Props {
  /** What the parent typed in the main search box. */
  query: string
  near: LatLng
  search: PlaceSearchFn
  /** Leave out businesses that are already in the list above. */
  hide: (place: PlaceResult) => boolean
  onChoose: (place: PlaceResult) => void
}

const MIN_CHARS = 3
const DEBOUNCE_MS = 350

type State =
  | { kind: 'idle' }
  | { kind: 'loading' }
  | { kind: 'done'; results: PlaceResult[] }
  | { kind: 'error' }

/** Businesses matching the search that aren't in the app yet, from a free OpenStreetMap search. */
export function PlaceSearch({ query, near, search, hide, onChoose }: Props) {
  const [state, setState] = useState<State>({ kind: 'idle' })
  const q = query.trim()
  // Search near wherever the map is, but don't search again just because the map moved.
  const nearRef = useRef(near)
  useEffect(() => {
    nearRef.current = near
  }, [near])

  useEffect(() => {
    if (q.length < MIN_CHARS) return
    const controller = new AbortController()
    const timer = setTimeout(() => {
      setState({ kind: 'loading' })
      search(q, nearRef.current, controller.signal)
        .then((results) => setState({ kind: 'done', results }))
        .catch(() => {
          if (!controller.signal.aborted) setState({ kind: 'error' })
        })
    }, DEBOUNCE_MS)
    return () => {
      clearTimeout(timer)
      controller.abort()
    }
  }, [q, search])

  const shown = q.length >= MIN_CHARS ? state : { kind: 'idle' as const }

  const results = shown.kind === 'done' ? shown.results.filter((r) => !hide(r)) : []

  if (shown.kind === 'idle') return null
  return (
    <section className="search" aria-label="More places">
      <h3 className="search__title">More places named “{q}”</h3>
      {shown.kind === 'loading' && <p className="status">Searching…</p>}
      {shown.kind === 'error' && <p className="status status--error">Search isn’t working right now. Try again in a minute.</p>}
      {shown.kind === 'done' && results.length === 0 && <p className="status">No other places found. Try another spelling, or tap + to add it yourself.</p>}
      {results.length > 0 && (
        <ul className="search__results">
          {results.map((r) => (
            <li key={r.id}>
              <button onClick={() => onChoose(r)}>
                <strong>{r.name}</strong>
                <span>{[PLACE_LABELS[r.placeType], r.address].filter(Boolean).join(' · ')}</span>
              </button>
            </li>
          ))}
        </ul>
      )}
    </section>
  )
}
