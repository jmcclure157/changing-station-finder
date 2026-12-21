import { describe, expect, it } from 'vitest'
import { seedReviews, seedStations } from '../data/seed'
import { buildViews, DEFAULT_FILTERS } from './filter'
import { distanceMiles, formatDistance } from './geo'
import { stars, summarize } from './ratings'

describe('geo', () => {
  it('measures a known distance (Chicago to Milwaukee ≈ 81 mi)', () => {
    const d = distanceMiles({ lat: 41.8781, lng: -87.6298 }, { lat: 43.0389, lng: -87.9065 })
    expect(d).toBeGreaterThan(79)
    expect(d).toBeLessThan(83)
  })
  it('formats short distances in feet', () => {
    expect(formatDistance(0.05)).toBe('264 ft')
    expect(formatDistance(1.234)).toBe('1.2 mi')
  })
})

describe('ratings', () => {
  it('summarizes reviews', () => {
    const s = summarize(seedReviews.filter((r) => r.stationId === 'seed-1'))
    expect(s).toEqual({ average: 4.5, count: 2, workingRate: 1 })
    expect(summarize([])).toEqual({ average: null, count: 0, workingRate: null })
  })
  it('renders stars', () => {
    expect(stars(4)).toBe('★★★★☆')
  })
})

describe('buildViews', () => {
  const origin = { lat: 41.8868, lng: -87.6298 }

  it('sorts nearest first', () => {
    const views = buildViews(seedStations, seedReviews, DEFAULT_FILTERS, origin)
    expect(views[0].station.id).toBe('seed-1')
    expect(views[0].distance).toBeCloseTo(0, 3)
  })
  it('filters by search, restroom and rating', () => {
    expect(buildViews(seedStations, seedReviews, { ...DEFAULT_FILTERS, query: 'diner' }, origin).map((v) => v.station.id)).toEqual(['seed-1'])
    const mens = buildViews(seedStations, seedReviews, { ...DEFAULT_FILTERS, location: 'mens' }, origin)
    expect(mens.every((v) => v.station.locations.includes('mens'))).toBe(true)
    const good = buildViews(seedStations, seedReviews, { ...DEFAULT_FILTERS, minRating: 4 }, origin)
    expect(good.map((v) => v.station.id).sort()).toEqual(['seed-1', 'seed-3'])
  })
  it('sorts by name without a location', () => {
    const views = buildViews(seedStations, seedReviews, DEFAULT_FILTERS, null)
    expect(views[0].station.name).toBe('Corner Grocery (sample)')
    expect(views[0].distance).toBeNull()
  })
})
