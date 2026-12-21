import type { PlaceResult } from '../data/search'
import { PLACE_LABELS } from '../types'

interface Props {
  place: PlaceResult
  needsAccount: boolean
  onAdd: () => void
  onClose: () => void
}

/** A business found by search that nobody has said anything about yet. */
export function FoundPlace({ place, needsAccount, onAdd, onClose }: Props) {
  return (
    <section className="detail" aria-label={place.name}>
      <button className="detail__close" onClick={onClose} aria-label="Close">✕</button>
      <h2>{place.name}</h2>
      <p className="muted">{[PLACE_LABELS[place.placeType], place.address].filter(Boolean).join(' · ')}</p>
      <p>No parent has said yet whether {place.name} has a changing table. Been there? Let everyone know.</p>
      <button className="button" onClick={onAdd}>{needsAccount ? 'Sign in to add it' : 'Add what you know'}</button>
    </section>
  )
}
