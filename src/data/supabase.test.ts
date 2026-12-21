import type { SupabaseClient } from '@supabase/supabase-js'
import { describe, expect, it } from 'vitest'
import { reviewFromRow, stationFromRow, SupabaseAuth } from './supabase'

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

describe('SupabaseAuth keeps the child’s name off the server', () => {
  const profile = { childName: 'Rocky', zip: '75205', zipCenter: { lat: 32.8, lng: -96.8 } }

  function fakeClient(row: Record<string, unknown> | null = null) {
    const calls: { metadata?: unknown; upsert?: Record<string, unknown>; select?: string } = {}
    const query = {
      select: (cols: string) => ((calls.select = cols), query),
      eq: () => query,
      maybeSingle: async () => ({ data: row, error: null }),
      upsert: async (values: Record<string, unknown>) => ((calls.upsert = values), { error: null }),
    }
    const client = {
      auth: {
        signInAnonymously: async ({ options }: { options: { data: unknown } }) => {
          calls.metadata = options.data
          return { data: { user: { id: 'anon1', is_anonymous: true } }, error: null }
        },
      },
      from: () => query,
    }
    return { client: client as unknown as SupabaseClient, calls }
  }

  it('sends the zip but no name when the account is made', async () => {
    const { client, calls } = fakeClient()
    await new SupabaseAuth(client).startAnonymous(profile)
    expect(calls.metadata).toEqual({ child_name: null, zip: '75205', zip_lat: 32.8, zip_lng: -96.8 })
    expect(JSON.stringify(calls.metadata)).not.toContain('Rocky')
  })

  it('never writes the name when saving the profile', async () => {
    const { client, calls } = fakeClient()
    await new SupabaseAuth(client).saveProfile({ id: 'u1', email: null, anonymous: true }, profile)
    expect(calls.upsert).toMatchObject({ id: 'u1', child_name: '', zip: '75205', zip_lat: 32.8, zip_lng: -96.8 })
    expect(JSON.stringify(calls.upsert)).not.toContain('Rocky')
  })

  it('does not read a name back from the account', async () => {
    const { client, calls } = fakeClient({ child_name: 'Old name', zip: '75205', zip_lat: 32.8, zip_lng: -96.8 })
    const p = await new SupabaseAuth(client).loadProfile({ id: 'u1', email: null, anonymous: true })
    expect(calls.select).not.toContain('child_name')
    expect(p).toEqual({ childName: '', zip: '75205', zipCenter: { lat: 32.8, lng: -96.8 } })
  })
})
