import type { Review, Station } from '../types'

const base = { address: '', locations: [], source: 'user' as const, createdAt: '' }

export const stations: Station[] = [
  { ...base, id: 'a', name: 'Alpha Diner', lat: 32.8241, lng: -96.7907, placeType: 'restaurant', locations: ['womens', 'mens'] },
  { ...base, id: 'b', name: 'Bravo Cafe', lat: 32.83, lng: -96.79, placeType: 'cafe', locations: ['family'] },
  { ...base, id: 'c', name: 'Charlie Mall', lat: 32.86, lng: -96.8, placeType: 'mall', locations: ['womens', 'mens', 'family'] },
  { ...base, id: 'n', name: 'Nope Cantina', lat: 32.8242, lng: -96.7908, placeType: 'restaurant', hasTable: false },
]

const r = (id: string, stationId: string, cleanliness: number, working = true, friendliness?: number): Review => ({
  id, stationId, cleanliness, friendliness, working, comment: '', createdAt: '2026-12-01T00:00:00.000Z',
})

export const reviews: Review[] = [r('r1', 'a', 5, true, 5), r('r2', 'a', 4), r('r3', 'b', 3), r('r4', 'c', 2, false)]
