import { describe, expect, it, vi } from 'vitest'
import type { Station } from '../types'
import { KNOWN_STATIONS } from './known'
import { buildQuery, fetchOsmStations, mergeStations, parseOverpass } from './osm'

const sample = {
  elements: [
    {
      type: 'node', id: 1, lat: 32.8, lon: -96.8,
      tags: { name: 'Big Store', shop: 'department_store', changing_table: 'yes', 'changing_table:location': 'female_toilet;male_toilet', 'addr:housenumber': '10', 'addr:street': 'Main St', 'addr:city': 'Dallas' },
    },
    { type: 'way', id: 2, center: { lat: 32.81, lon: -96.81 }, tags: { amenity: 'toilets', changing_table: 'limited', 'changing_table:location': 'wheelchair_toilet' } },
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
    await expect(fetchOsmStations({ lat: 1, lng: 2 }, 1000, ok as never)).resolves.toHaveLength(3)
    expect(ok.mock.calls[0][1].body).toMatch(/^data=/)
    const bad = vi.fn().mockResolvedValue({ ok: false, status: 429 })
    await expect(fetchOsmStations({ lat: 1, lng: 2 }, 1000, bad as never)).rejects.toThrow('429')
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
