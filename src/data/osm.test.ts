import { describe, expect, it, vi } from 'vitest'
import type { Station } from '../types'
import { KNOWN_STATIONS } from './known'
import { buildQuery, cacheKey, fetchOsmStations, mergeStations, parseOverpass } from './osm'

const memoryCache = () => {
  const m = new Map<string, string>()
  return { getItem: (k: string) => m.get(k) ?? null, setItem: (k: string, v: string) => void m.set(k, v) }
}

const sample = {
  elements: [
    {
      type: 'node', id: 1, lat: 32.8, lon: -96.8,
      tags: { name: 'Big Store', shop: 'department_store', changing_table: 'yes', 'changing_table:location': 'female_toilet;male_toilet', 'addr:housenumber': '10', 'addr:street': 'Main St', 'addr:city': 'Dallas' },
    },
    { type: 'way', id: 2, center: { lat: 32.81, lon: -96.81 }, tags: { amenity: 'toilets', indoor: 'yes', changing_table: 'limited', 'changing_table:location': 'wheelchair_toilet' } },
    { type: 'node', id: 3, lat: 32.82, lon: -96.82, tags: { name: 'Taco Spot', amenity: 'fast_food', diaper: 'yes' } },
    { type: 'relation', id: 4, tags: { name: 'No coords' } },
  ],
} as const

describe('OpenStreetMap loader', () => {
  it('builds an Overpass query around a point', () => {
    const q = buildQuery({ lat: 32.8241, lng: -96.7907 }, 5000)
    expect(q).toContain('around:5000,32.82410,-96.79070')
    expect(q).toContain('changing_table')
  })

  it('parses elements into stations', () => {
    const out = parseOverpass(sample as never)
    expect(out).toHaveLength(3)
    expect(out[0]).toMatchObject({
      id: 'osm-node-1', name: 'Big Store', placeType: 'mall', locations: ['womens', 'mens'],
      address: '10 Main St, Dallas', source: 'osm',
    })
    expect(out[1]).toMatchObject({ id: 'osm-way-2', name: 'Public restroom', locations: ['family'], lat: 32.81 })
    expect(out[1].notes).toMatch(/limited/)
    expect(out[2]).toMatchObject({ name: 'Taco Spot', placeType: 'restaurant', locations: [] })
  })

  it('posts the query and throws on HTTP errors', async () => {
    const ok = vi.fn().mockResolvedValue({ ok: true, json: async () => sample })
    await expect(fetchOsmStations({ lat: 1, lng: 2 }, 1000, ok as never, ['a'], memoryCache())).resolves.toHaveLength(3)
    expect(ok.mock.calls[0][1].body).toMatch(/^data=/)
    const bad = vi.fn().mockResolvedValue({ ok: false, status: 429 })
    await expect(fetchOsmStations({ lat: 1, lng: 2 }, 1000, bad as never, ['a'], memoryCache())).rejects.toThrow('429')
  })

  it('falls back to the next server when one is busy', async () => {
    const fetchFn = vi.fn((url: string) =>
      Promise.resolve(url === 'busy' ? { ok: false, status: 504 } : { ok: true, json: async () => sample }),
    )
    const out = await fetchOsmStations({ lat: 1, lng: 2 }, 1000, fetchFn as never, ['busy', 'backup'], memoryCache())
    expect(out).toHaveLength(3)
    expect(fetchFn.mock.calls.map((c) => c[0])).toEqual(['busy', 'backup'])
  })

  it("doesn't wait on a slow server: asks the next one and takes the first answer", async () => {
    const fetchFn = vi.fn((url: string, init: { signal?: AbortSignal }) =>
      url === 'slow'
        ? new Promise((_, reject) => init.signal?.addEventListener('abort', () => reject(new Error('aborted'))))
        : Promise.resolve({ ok: true, json: async () => sample }),
    )
    const out = await fetchOsmStations({ lat: 1, lng: 2 }, 1000, fetchFn as never, ['slow', 'fast', 'spare'], memoryCache(), 10)
    expect(out).toHaveLength(3)
    expect(fetchFn.mock.calls.map((c) => c[0])).toEqual(['slow', 'fast'])
  })

  it('uses the last results for the area when every server fails', async () => {
    const cache = memoryCache()
    const ok = vi.fn().mockResolvedValue({ ok: true, json: async () => sample })
    await fetchOsmStations({ lat: 32.8241, lng: -96.79 }, 1000, ok as never, ['a'], cache)
    expect(cache.getItem(cacheKey({ lat: 32.82, lng: -96.79 }, 1000))).toBeTruthy()
    const down = vi.fn().mockRejectedValue(new TypeError('Failed to fetch'))
    const out = await fetchOsmStations({ lat: 32.8239, lng: -96.7901 }, 1000, down as never, ['a', 'b'], cache)
    expect(out.map((s) => s.name)).toContain('Big Store')
    expect(down).toHaveBeenCalledTimes(2)
  })

  it('drops OSM duplicates of known places', () => {
    const taverna = KNOWN_STATIONS[0]
    const dupe: Station = { ...taverna, id: 'osm-node-9', source: 'osm', lat: taverna.lat + 0.0001 }
    const far: Station = { ...taverna, id: 'osm-node-10', source: 'osm', lat: taverna.lat + 0.05 }
    const merged = mergeStations(KNOWN_STATIONS, [], [dupe, far])
    expect(merged.map((s) => s.id)).toContain('osm-node-10')
    expect(merged.map((s) => s.id)).not.toContain('osm-node-9')
  })
})

describe('chains and restrooms', () => {
  it('marks chain stores as likely and leaves out standalone restrooms', () => {
    const out = parseOverpass({
      elements: [
        { type: 'node', id: 1, lat: 1, lon: 1, tags: { name: 'Target', brand: 'Target', shop: 'department_store' } },
        { type: 'node', id: 2, lat: 1, lon: 1, tags: { name: 'Café', amenity: 'cafe', changing_table: 'yes' } },
        { type: 'node', id: 3, lat: 1, lon: 1, tags: { amenity: 'toilets', changing_table: 'yes' } },
        { type: 'node', id: 4, lat: 1, lon: 1, tags: { amenity: 'toilets', changing_table: 'yes', indoor: 'yes' } },
      ],
    })
    expect(out.map((s) => [s.id, s.likely ?? false])).toEqual([
      ['osm-node-1', true],
      ['osm-node-2', false],
      ['osm-node-4', false],
    ])
  })

  it('asks Overpass for the chains too', () => {
    expect(buildQuery({ lat: 1, lng: 2 })).toContain('"brand"~"^(Target|Walmart|')
  })
})
