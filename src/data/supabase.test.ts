import type { SupabaseClient } from '@supabase/supabase-js'
import { describe, expect, it, vi } from 'vitest'
import { reviewFromRow, stationFromRow, SupabaseStore } from './supabase'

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

describe('SupabaseStore reports', () => {
  const mockDb = (error: unknown = null) => {
    const insert = vi.fn().mockResolvedValue({ data: null, error })
    const from = vi.fn().mockReturnValue({ insert })
    return { db: { from } as unknown as SupabaseClient, from, insert }
  }

  it('inserts a report without user_id or reading it back', async () => {
    const { db, from, insert } = mockDb()
    await new SupabaseStore(db).addReport({ stationId: 'known-taverna-knox', reason: 'wrong_info', note: '  Wrong street  ' })
    expect(from).toHaveBeenCalledWith('reports')
    expect(insert).toHaveBeenCalledWith({ station_id: 'known-taverna-knox', review_id: null, reason: 'wrong_info', note: 'Wrong street' })
  })

  it('sends the review id and turns an empty note into null', async () => {
    const { db, insert } = mockDb()
    await new SupabaseStore(db).addReport({ stationId: 's1', reviewId: 'r1', reason: 'inappropriate', note: '   ' })
    expect(insert).toHaveBeenCalledWith({ station_id: 's1', review_id: 'r1', reason: 'inappropriate', note: null })
  })

  it('rejects bad input and passes on database errors', async () => {
    const { db, insert } = mockDb()
    const store = new SupabaseStore(db)
    await expect(store.addReport({ stationId: 's1', reason: 'spam' as never })).rejects.toThrow()
    await expect(store.addReport({ stationId: 's1', reason: 'other', note: 'x'.repeat(1001) })).rejects.toThrow()
    expect(insert).not.toHaveBeenCalled()
    await expect(new SupabaseStore(mockDb({ message: 'denied' }).db).addReport({ stationId: 's1', reason: 'other' })).rejects.toMatchObject({ message: 'denied' })
  })
})
