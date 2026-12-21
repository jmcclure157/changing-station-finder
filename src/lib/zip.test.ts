import { describe, expect, it, vi } from 'vitest'
import { makeZipLookup } from './profile'

describe('zip lookup', () => {
  it('uses our saved zip list first', async () => {
    const fetchFn = vi.fn(async (url: string) =>
      url === 'b/zips/658.json' ? { ok: true, json: async () => ({ '65801': [37.2153, -93.2981] }) } : { ok: false },
    ) as never as typeof fetch
    const fallback = vi.fn()
    expect(await makeZipLookup('b/', fetchFn, fallback)('65801')).toEqual({ lat: 37.2153, lng: -93.2981 })
    expect(fallback).not.toHaveBeenCalled()
  })

  it('falls back to the geocoder when the list is missing', async () => {
    const fetchFn = vi.fn().mockRejectedValue(new Error('offline')) as never as typeof fetch
    const fallback = vi.fn().mockResolvedValue({ lat: 1, lng: 2 })
    expect(await makeZipLookup('b/', fetchFn, fallback)('65801')).toEqual({ lat: 1, lng: 2 })
  })
})
