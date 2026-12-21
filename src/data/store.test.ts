import { beforeEach, describe, expect, it } from 'vitest'
import { LocalStore } from './store'

describe('LocalStore', () => {
  beforeEach(() => localStorage.clear())

  it('starts empty and keeps data between loads', async () => {
    const store = new LocalStore(localStorage)
    expect(await store.listStations()).toEqual([])
    await store.addReview({ stationId: 'known-taverna-knox', cleanliness: 4, working: true, comment: '' })
    expect((await new LocalStore(localStorage).listReviews()).length).toBe(1)
  })

  it('removes the old made-up sample places', async () => {
    localStorage.setItem('csf.stations.v1', JSON.stringify([{ id: 'seed-1' }, { id: 'mine' }]))
    localStorage.setItem('csf.reviews.v1', JSON.stringify([{ id: 'seed-r1', stationId: 'seed-1' }, { id: 'x', stationId: 'mine' }]))
    const store = new LocalStore(localStorage)
    expect((await store.listStations()).map((s) => s.id)).toEqual(['mine'])
    expect((await store.listReviews()).map((r) => r.id)).toEqual(['x'])
  })

  it('adds stations as user-sourced and rejects bad ratings', async () => {
    const store = new LocalStore(localStorage)
    const s = await store.addStation({
      name: 'Test Cafe', address: '', lat: 1, lng: 2, placeType: 'cafe',
      locations: ['family'], amenities: { liners: true, wipes: true, trash: true, sink: true },
    })
    expect(s.source).toBe('user')
    expect((await store.listStations()).some((x) => x.id === s.id)).toBe(true)
    await expect(store.addReview({ stationId: s.id, cleanliness: 6, working: true, comment: '' })).rejects.toThrow()
    await expect(store.addReview({ stationId: s.id, cleanliness: 4, friendliness: 0, working: true, comment: '' })).rejects.toThrow()
    await expect(store.addReview({ stationId: s.id, cleanliness: 4, friendliness: 5, working: true, comment: '' })).resolves.toMatchObject({ friendliness: 5 })
  })
})
