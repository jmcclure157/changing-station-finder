import { describe, expect, it, vi } from 'vitest'
import { parsePhoton, searchPlaces } from './search'

const sample = {
  features: [
    { geometry: { coordinates: [-96.79, 32.82] }, properties: { osm_type: 'N', osm_id: 5, osm_key: 'amenity', osm_value: 'restaurant', name: 'Taverna', housenumber: '3312', street: 'Knox St', city: 'Dallas' } },
    { geometry: { coordinates: [-96.8, 32.83] }, properties: { osm_type: 'W', osm_id: 6, osm_key: 'shop', osm_value: 'department_store', name: 'Big Store' } },
    { geometry: { coordinates: [-96.8, 32.83] }, properties: { osm_type: 'W', osm_id: 7, osm_key: 'highway', osm_value: 'residential', name: 'Knox St' } },
    { geometry: { coordinates: [-96.8, 32.83] }, properties: { osm_type: 'N', osm_id: 8, osm_key: 'amenity', osm_value: 'cafe' } },
    { geometry: { coordinates: [-96.79, 32.82] }, properties: { osm_type: 'N', osm_id: 5, osm_key: 'amenity', osm_value: 'restaurant', name: 'Taverna' } },
  ],
}

describe('business search', () => {
  it('turns Photon results into places, skipping streets, unnamed and repeated results', () => {
    const out = parsePhoton(sample)
    expect(out).toEqual([
      { id: 'osm-node-5', name: 'Taverna', address: '3312 Knox St, Dallas', lat: 32.82, lng: -96.79, placeType: 'restaurant' },
      { id: 'osm-way-6', name: 'Big Store', address: '', lat: 32.83, lng: -96.8, placeType: 'mall' },
    ])
  })

  it('searches near a point and reports errors', async () => {
    const ok = vi.fn().mockResolvedValue({ ok: true, json: async () => sample })
    await expect(searchPlaces('taverna', { lat: 32.8241, lng: -96.7907 }, ok as never)).resolves.toHaveLength(2)
    const url = new URL(ok.mock.calls[0][0])
    expect(url.searchParams.get('q')).toBe('taverna')
    expect(url.searchParams.get('lat')).toBe('32.8241')
    const bad = vi.fn().mockResolvedValue({ ok: false, status: 503 })
    await expect(searchPlaces('x', { lat: 0, lng: 0 }, bad as never)).rejects.toThrow('503')
  })
})
