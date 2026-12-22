import type { CheckTotal, LatLng, PlaceType, RestroomLocation, Review, Station } from '../types'
import { distanceMiles } from './geo'
import { isOpenAt } from './hours'
import { summarize, type RatingSummary } from './ratings'

export interface Filters {
  query: string
  placeType: PlaceType | 'any'
  location: RestroomLocation | 'any'
  minRating: number
  /** Only places whose hours say they're open right now. */
  openNow: boolean
}

export const DEFAULT_FILTERS: Filters = { query: '', placeType: 'any', location: 'any', minRating: 0, openNow: false }

export interface StationView {
  station: Station
  rating: RatingSummary
  distance: number | null
}

/** Attach ratings and distance, apply filters, and sort nearest first (or by name with no location). */
export function buildViews(
  stations: Station[],
  reviews: Review[],
  filters: Filters,
  origin: LatLng | null,
  now: Date = new Date(),
): StationView[] {
  const byStation = new Map<string, Review[]>()
  for (const r of reviews) {
    byStation.set(r.stationId, [...(byStation.get(r.stationId) ?? []), r])
  }
  const q = filters.query.trim().toLowerCase()

  return stations
    .map((station) => ({
      station,
      rating: summarize(byStation.get(station.id) ?? []),
      distance: origin ? distanceMiles(origin, station) : null,
    }))
    .filter(({ station, rating }) => {
      // Places with no table only show up when you search for them by name.
      if (station.hasTable === false && !q) return false
      if (q && !`${station.name} ${station.address}`.toLowerCase().includes(q)) return false
      if (filters.placeType !== 'any' && station.placeType !== filters.placeType) return false
      if (filters.location !== 'any' && station.hasTable !== false && !station.locations.includes(filters.location)) return false
      if (filters.openNow && isOpenAt(station.hours, now) !== true) return false
      if (filters.minRating > 0 && station.hasTable !== false && (rating.average ?? 0) < filters.minRating) return false
      return true
    })
    .sort((a, b) =>
      a.distance !== null && b.distance !== null
        ? a.distance - b.distance
        : a.station.name.localeCompare(b.station.name),
    )
}

/** Parents' answers win: more "no" than "yes" means no table; any "yes" majority confirms it. */
export function applyChecks(stations: Station[], checks: Map<string, CheckTotal>): Station[] {
  return stations.map((s) => {
    const c = checks.get(s.id)
    if (!c || c.yes + c.no === 0) return s
    if (c.no > c.yes) return { ...s, hasTable: false, confirmedBy: undefined }
    return { ...s, hasTable: undefined, likely: undefined, confirmedBy: c.yes }
  })
}

