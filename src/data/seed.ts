import type { Review, Station } from '../types'

/**
 * Made-up sample places so the app isn't empty on first run. They are marked
 * "(sample)" in the UI and are not real businesses.
 */
const t = '2026-12-01T12:00:00.000Z'
const all = { liners: true, wipes: true, trash: true, sink: true }

export const seedStations: Station[] = [
  {
    id: 'seed-1', name: 'Riverside Diner (sample)', address: '100 Sample St',
    lat: 41.8868, lng: -87.6298, placeType: 'restaurant',
    locations: ['womens', 'mens'], amenities: all, createdAt: t,
    notes: 'Tables in both restrooms, ask for a high chair too.',
  },
  {
    id: 'seed-2', name: 'Lakeview Coffee (sample)', address: '220 Sample Ave',
    lat: 41.8826, lng: -87.6233, placeType: 'cafe',
    locations: ['family'], amenities: { liners: false, wipes: false, trash: true, sink: true },
    createdAt: t,
  },
  {
    id: 'seed-3', name: 'Market Square Mall (sample)', address: '35 Example Blvd',
    lat: 41.8925, lng: -87.6244, placeType: 'mall',
    locations: ['womens', 'mens', 'family'], amenities: all, createdAt: t,
    notes: 'Family room on level 2 by the food court, has a nursing chair.',
  },
  {
    id: 'seed-4', name: 'Corner Grocery (sample)', address: '9 Demo Rd',
    lat: 41.8789, lng: -87.6359, placeType: 'store',
    locations: ['womens'], amenities: { liners: true, wipes: false, trash: true, sink: true },
    createdAt: t,
  },
  {
    id: 'seed-5', name: 'Harbor Park Pavilion (sample)', address: '1 Park Loop',
    lat: 41.8757, lng: -87.6189, placeType: 'park',
    locations: ['family'], amenities: { liners: false, wipes: false, trash: true, sink: false },
    createdAt: t,
  },
]

export const seedReviews: Review[] = [
  { id: 'seed-r1', stationId: 'seed-1', cleanliness: 5, working: true, comment: 'Spotless and stocked with liners.', createdAt: t },
  { id: 'seed-r2', stationId: 'seed-1', cleanliness: 4, working: true, comment: "Nice that it's in the men's room too.", createdAt: t },
  { id: 'seed-r3', stationId: 'seed-2', cleanliness: 3, working: true, comment: 'Fine, but bring your own liner.', createdAt: t },
  { id: 'seed-r4', stationId: 'seed-3', cleanliness: 5, working: true, comment: 'Best family room around.', createdAt: t },
  { id: 'seed-r5', stationId: 'seed-4', cleanliness: 2, working: false, comment: 'Strap was broken last time.', createdAt: t },
]
