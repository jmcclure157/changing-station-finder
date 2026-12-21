import { beforeEach, describe, expect, it } from 'vitest'
import { LocalStore } from './store'

describe('LocalStore', () => {
  beforeEach(() => localStorage.clear())

  it('seeds sample data on first run only', async () => {
    const store = new LocalStore(localStorage)
    expect((await store.listStations()).length).toBe(5)
    await store.addReview({ stationId: 'seed-2', cleanliness: 4, working: true, comment: '' })
    const again = new LocalStore(localStorage)
    expect((await again.listReviews()).length).toBe(6)
  })

  it('adds stations and rejects bad ratings', async () => {
    const store = new LocalStore(localStorage)
    const s = await store.addStation({
      name: 'Test Cafe', address: '', lat: 1, lng: 2, placeType: 'cafe',
      locations: ['family'], amenities: { liners: true, wipes: true, trash: true, sink: true },
    })
    expect((await store.listStations()).some((x) => x.id === s.id)).toBe(true)
    await expect(store.addReview({ stationId: s.id, cleanliness: 6, working: true, comment: '' })).rejects.toThrow()
  })
})
