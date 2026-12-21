import type { Filters } from '../lib/filter'
import { LOCATION_LABELS, PLACE_LABELS } from '../types'

interface Props {
  filters: Filters
  onChange: (f: Filters) => void
}

export function FilterBar({ filters, onChange }: Props) {
  const set = <K extends keyof Filters>(key: K, value: Filters[K]) => onChange({ ...filters, [key]: value })
  return (
    <div className="filters">
      <input
        type="search"
        placeholder="Search a restaurant or store…"
        aria-label="Search"
        value={filters.query}
        onChange={(e) => set('query', e.target.value)}
      />
      <div className="filters__row">
        <select aria-label="Place type" value={filters.placeType} onChange={(e) => set('placeType', e.target.value as Filters['placeType'])}>
          <option value="any">All places</option>
          {Object.entries(PLACE_LABELS).map(([v, l]) => (
            <option key={v} value={v}>{l}</option>
          ))}
        </select>
        <select aria-label="Restroom" value={filters.location} onChange={(e) => set('location', e.target.value as Filters['location'])}>
          <option value="any">Restroom</option>
          {Object.entries(LOCATION_LABELS).map(([v, l]) => (
            <option key={v} value={v}>{l}</option>
          ))}
        </select>
        <select aria-label="Minimum cleanliness" value={filters.minRating} onChange={(e) => set('minRating', Number(e.target.value))}>
          <option value={0}>Cleanliness</option>
          <option value={3}>3+ diapers clean</option>
          <option value={4}>4+ diapers clean</option>
        </select>
        <select aria-label="Open now" value={filters.openNow ? 'open' : 'any'} onChange={(e) => set('openNow', e.target.value === 'open')}>
          <option value="any">Any time</option>
          <option value="open">Open now</option>
        </select>
      </div>
    </div>
  )
}
