import { describe, expect, it } from 'vitest'
import { reviewFromRow, stationFromRow } from './supabase'

describe('Supabase row mapping', () => {
  it('maps station rows', () => {
    const s = stationFromRow({
      id: 'abc', name: 'Cafe', address: '1 Main', lat: 1, lng: 2, place_type: 'cafe',
      locations: ['family'], amenities: null, notes: null, has_table: false, created_at: 't',
    })
    expect(s).toMatchObject({ id: 'abc', placeType: 'cafe', hasTable: false, amenities: undefined, source: 'user' })
    expect(stationFromRow({ id: 'x', name: 'n', address: '', lat: 0, lng: 0, place_type: 'other', locations: null as never, amenities: null, notes: null, has_table: true, created_at: 't' })).toMatchObject({ hasTable: undefined, locations: [] })
  })

  it('maps review rows', () => {
    expect(reviewFromRow({ id: 'r', station_id: 'known-taverna-knox', cleanliness: 4, friendliness: null, working: true, comment: '', created_at: 't' }))
      .toEqual({ id: 'r', stationId: 'known-taverna-knox', cleanliness: 4, friendliness: undefined, working: true, comment: '', createdAt: 't' })
  })
})
