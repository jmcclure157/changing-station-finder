import type { StationView } from '../lib/filter'
import { formatDistance } from '../lib/geo'
import { Diapers } from './Diapers'
import { OpenStatus } from './OpenStatus'
import { LIKELY_LABEL, LOCATION_LABELS, PLACE_LABELS, SOURCE_LABELS } from '../types'

interface Props {
  views: StationView[]
  onSelect: (id: string) => void
}

export function StationList({ views, onSelect }: Props) {
  if (views.length === 0) {
    return <p className="empty">No changing tables listed near here yet. Know one? Tap + to add it so other parents can find it too.</p>
  }
  return (
    <ul className="list">
      {views.map(({ station, rating, distance }) => {
        const noTable = station.hasTable === false
        return (
          <li key={station.id}>
            <button className={`card${noTable ? ' card--none' : ''}`} onClick={() => onSelect(station.id)}>
              <div className="card__top">
                <strong>{station.name}</strong>
                {distance !== null && <span className="muted">{formatDistance(distance)}</span>}
              </div>
              {noTable ? (
                <div className="warn">✗ No changing table</div>
              ) : (
                <div className="muted">
                  {PLACE_LABELS[station.placeType]}
                  {station.locations.length > 0 && ` · ${station.locations.map((l) => LOCATION_LABELS[l]).join(', ')}`}
                </div>
              )}
              {!noTable && <OpenStatus hours={station.hours} />}
              <div className="card__bottom">
                {noTable ? null : rating.count > 0 ? (
                  <span className="rating-line">
                    {rating.friendliness !== null ? (
                      <>
                        <Diapers value={rating.friendliness} label={`Baby friendliness ${rating.friendliness} out of 5 diapers`} />
                        <span className="muted">{rating.friendliness} baby-friendly · {rating.average} clean ({rating.count})</span>
                      </>
                    ) : (
                      <>
                        <Diapers value={rating.average ?? 0} label={`Cleanliness ${rating.average} out of 5 diapers`} />
                        <span className="muted">{rating.average} clean ({rating.count})</span>
                      </>
                    )}
                  </span>
                ) : (
                  <span className="muted">No reviews yet</span>
                )}
                {station.confirmedBy ? (
                  <span className="tag tag--known">✓ Confirmed by {station.confirmedBy} parent{station.confirmedBy === 1 ? '' : 's'}</span>
                ) : station.likely && rating.count === 0 ? (
                  <span className="tag tag--likely">{LIKELY_LABEL}</span>
                ) : (
                  <span className={`tag tag--${station.source}`}>{SOURCE_LABELS[station.source]}</span>
                )}
              </div>
            </button>
          </li>
        )
      })}
    </ul>
  )
}
