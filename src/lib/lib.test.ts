import { describe, expect, it } from 'vitest'
import { reviews, stations } from '../test/fixtures'
import { buildViews, DEFAULT_FILTERS } from './filter'
import { distanceMiles, formatDistance } from './geo'
import { isValidRating, summarize } from './ratings'

describe('geo', () => {
  it('measures a known distance (Dallas to Fort Worth ≈ 31 mi)', () => {
    const d = distanceMiles({ lat: 32.7767, lng: -96.797 }, { lat: 32.7555, lng: -97.3308 })
    expect(d).toBeGreaterThan(29)
    expect(d).toBeLessThan(33)
  })
  it('formats short distances in feet', () => {
    expect(formatDistance(0.05)).toBe('264 ft')
    expect(formatDistance(1.234)).toBe('1.2 mi')
  })
})

describe('ratings', () => {
  it('summarizes cleanliness and baby friendliness', () => {
    expect(summarize(reviews.filter((x) => x.stationId === 'a'))).toEqual({
      average: 4.5, count: 2, friendliness: 5, friendlinessCount: 1, workingRate: 1,
    })
    expect(summarize([])).toEqual({ average: null, count: 0, friendliness: null, friendlinessCount: 0, workingRate: null })
  })
  it('validates 1–5 diaper ratings', () => {
    expect([1, 5].every(isValidRating)).toBe(true)
    expect([0, 6, 2.5, '3', undefined].some(isValidRating)).toBe(false)
  })
})

describe('buildViews', () => {
  const origin = { lat: 32.8241, lng: -96.7907 }
  const ids = (f = DEFAULT_FILTERS) => buildViews(stations, reviews, f, origin).map((v) => v.station.id)

  it('sorts nearest first and hides no-table places by default', () => {
    expect(ids()).toEqual(['a', 'b', 'c'])
  })
  it('shows a no-table place when you search for it', () => {
    expect(ids({ ...DEFAULT_FILTERS, query: 'cantina' })).toEqual(['n'])
  })
  it('filters by restroom and rating', () => {
    expect(ids({ ...DEFAULT_FILTERS, location: 'family' })).toEqual(['b', 'c'])
    expect(ids({ ...DEFAULT_FILTERS, minRating: 3 })).toEqual(['a', 'b'])
  })
  it('sorts by name without a location', () => {
    const views = buildViews(stations, reviews, DEFAULT_FILTERS, null)
    expect(views.map((v) => v.station.id)).toEqual(['a', 'b', 'c'])
    expect(views[0].distance).toBeNull()
  })
})
