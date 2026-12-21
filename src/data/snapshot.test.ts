import { describe, expect, it, vi } from 'vitest'
import type { Station } from '../types'
import { makeNearbyLoader, tileKey, tilesAround, toTiles, type SnapshotIndex } from './snapshot'

const st = (id: string, lat: number, lng: number): Station => ({
  id, name: id, address: '', lat, lng, placeType: 'store', locations: [], source: 'osm', createdAt: '',
})
const near = st('near', 32.82, -96.79)
const far = st('far', 32.99, -96.2)
const index: SnapshotIndex = { generatedAt: '2026-12-21T00:00:00Z', regions: [[24.3, -110, 49.5, -95]], tiles: ['32_-97', '32_-96'] }

function server(files: Record<string, unknown>) {
  return vi.fn(async (url: string) => (url in files ? { ok: true, json: async () => files[url] } : { ok: false, status: 404 })) as never as typeof fetch
}

describe('saved OpenStreetMap copy', () => {
  it('tiles by whole degrees', () => {
    expect(tileKey(32.82, -96.79)).toBe('32_-97')
    expect([...toTiles([near, far, st('x', 40.1, -74.2)]).keys()]).toEqual(['32_-97', '40_-75'])
    expect(tilesAround({ lat: 32.5, lng: -96.5 }, 8000)).toEqual(['32_-97'])
    expect(tilesAround({ lat: 32.99, lng: -96.01 }, 8000)).toHaveLength(4)
  })

  it('reads nearby places from the saved copy without asking Overpass', async () => {
    const fetchFn = server({ 'b/osm/index.json': index, 'b/osm/tiles/32_-97.json': [near, far] })
    const live = vi.fn()
    const load = makeNearbyLoader('b/', fetchFn, live)
    const out = await load({ lat: 32.83, lng: -96.8 }, 8000)
    expect(out.map((s) => s.id)).toEqual(['near'])
    expect(live).not.toHaveBeenCalled()
  })

  it('asks Overpass live outside the covered areas or when the copy is missing', async () => {
    const live = vi.fn().mockResolvedValue([far])
    const covered = makeNearbyLoader('b/', server({ 'b/osm/index.json': index }), live)
    await covered({ lat: 51.5, lng: -0.1 }, 8000)
    expect(live).toHaveBeenCalledTimes(1)
    const missing = makeNearbyLoader('b/', server({}), live)
    expect(await missing({ lat: 32.83, lng: -96.8 }, 8000)).toEqual([far])
    expect(live).toHaveBeenCalledTimes(2)
  })
})
