import type { LatLng, PlaceType } from '../types'

/**
 * Business search by name, using Photon: a free OpenStreetMap search service
 * (no key, no account). https://photon.komoot.io
 */
export const PHOTON_URL = 'https://photon.komoot.io/api/'

export interface PlaceResult {
  /** Same id format as OpenStreetMap stations (osm-node-123), so we can spot places already on the map. */
  id: string
  name: string
  address: string
  lat: number
  lng: number
  placeType: PlaceType
}

interface PhotonFeature {
  geometry?: { coordinates?: number[] }
  properties?: Record<string, string | number | undefined>
}

const OSM_TYPES: Record<string, string> = { N: 'node', W: 'way', R: 'relation' }

// Roads, towns and the like aren't places you'd change a diaper.
const SKIP_KEYS = new Set(['highway', 'place', 'boundary', 'railway', 'waterway', 'natural', 'landuse', 'route'])

function placeType(key: string, value: string): PlaceType {
  if (key === 'amenity') {
    if (['restaurant', 'fast_food', 'food_court', 'pub', 'bar', 'biergarten'].includes(value)) return 'restaurant'
    if (value === 'cafe' || value === 'ice_cream') return 'cafe'
    if (value === 'fuel') return 'gas'
    return 'other'
  }
  if (key === 'shop') return value === 'mall' || value === 'department_store' ? 'mall' : 'store'
  if (key === 'leisure' && (value === 'park' || value === 'playground')) return 'park'
  return 'other'
}

export function parsePhoton(json: { features?: PhotonFeature[] }): PlaceResult[] {
  const out: PlaceResult[] = []
  const seen = new Set<string>()
  for (const f of json.features ?? []) {
    const p = f.properties ?? {}
    const coords = f.geometry?.coordinates
    const name = typeof p.name === 'string' ? p.name.trim() : ''
    const key = String(p.osm_key ?? '')
    if (!coords || coords.length < 2 || !name || SKIP_KEYS.has(key)) continue
    const id = `osm-${OSM_TYPES[String(p.osm_type)] ?? 'node'}-${p.osm_id}`
    if (seen.has(id)) continue
    seen.add(id)
    const street = [p.housenumber, p.street].filter(Boolean).join(' ')
    out.push({
      id,
      name,
      address: [street, p.city ?? p.district].filter(Boolean).join(', '),
      lat: coords[1],
      lng: coords[0],
      placeType: placeType(key, String(p.osm_value ?? '')),
    })
  }
  return out
}

export async function searchPlaces(query: string, near: LatLng, fetchFn: typeof fetch = fetch, signal?: AbortSignal): Promise<PlaceResult[]> {
  const params = new URLSearchParams({
    q: query,
    lat: near.lat.toFixed(4),
    lon: near.lng.toFixed(4),
    limit: '10',
    lang: 'en',
  })
  const res = await fetchFn(`${PHOTON_URL}?${params}`, { signal })
  if (!res.ok) throw new Error(`Search failed (${res.status})`)
  return parsePhoton(await res.json()).slice(0, 8)
}
