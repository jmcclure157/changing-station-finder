import type { StationView } from '../lib/filter'
import { formatDistance } from '../lib/geo'
import { stars } from '../lib/ratings'
import { LOCATION_LABELS, PLACE_LABELS } from '../types'

interface Props {
  views: StationView[]
  onSelect: (id: string) => void
}

export function StationList({ views, onSelect }: Props) {
  if (views.length === 0) {
    return <p className="empty">No changing stations match. Know one? Add it with the + button.</p>
  }
  return (
    <ul className="list">
      {views.map(({ station, rating, distance }) => (
        <li key={station.id}>
          <button className="card" onClick={() => onSelect(station.id)}>
            <div className="card__top">
              <strong>{station.name}</strong>
              {distance !== null && <span className="muted">{formatDistance(distance)}</span>}
            </div>
            <div className="muted">
              {PLACE_LABELS[station.placeType]} · {station.locations.map((l) => LOCATION_LABELS[l]).join(', ')}
            </div>
            <div>
              {rating.average !== null ? (
                <span className="stars" aria-label={`${rating.average} out of 5`}>
                  {stars(rating.average)} <span className="muted">{rating.average} ({rating.count})</span>
                </span>
              ) : (
                <span className="muted">No reviews yet</span>
              )}
            </div>
          </button>
        </li>
      ))}
    </ul>
  )
}
