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

describe('SupabaseStore.sendFeedback', () => {
  const fakeDb = (error: unknown = null) => {
    const insert = vi.fn().mockResolvedValue({ error })
    const from = vi.fn().mockReturnValue({ insert })
    return { db: { from } as unknown as SupabaseClient, from, insert }
  }

  it('inserts the trimmed message, contact and page, without user_id or a read-back', async () => {
    const { db, from, insert } = fakeDb()
    await new SupabaseStore(db).sendFeedback({ message: ' Great app ', contact: ' 555-1234 ' })
    expect(from).toHaveBeenCalledWith('feedback')
    expect(insert).toHaveBeenCalledWith({ message: 'Great app', contact: '555-1234', page: window.location.pathname })
    expect(insert.mock.calls[0][0]).not.toHaveProperty('user_id')
  })

  it('sends a null contact when none is given, and rejects empty or failed sends', async () => {
    const { db, insert } = fakeDb()
    await new SupabaseStore(db).sendFeedback({ message: 'Hi' })
    expect(insert).toHaveBeenCalledWith(expect.objectContaining({ contact: null }))
    await expect(new SupabaseStore(db).sendFeedback({ message: '   ' })).rejects.toThrow()
    await expect(new SupabaseStore(fakeDb({ message: 'nope' }).db).sendFeedback({ message: 'Hi' })).rejects.toMatchObject({ message: 'nope' })
  })
})
