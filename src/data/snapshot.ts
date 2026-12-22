import { distanceMiles } from '../lib/geo'
import type { LatLng, Station } from '../types'
import { DEFAULT_RADIUS_METERS, fetchOsmStations } from './osm'

/**
 * Our own weekly copy of OpenStreetMap's changing tables, saved with the site by
 * scripts/osm-snapshot.ts. Phones read it straight from GitHub Pages, so they
 * don't depend on the busy public Overpass servers. Outside the covered areas
 * (or if the copy is missing) the app asks Overpass live, as before.
 *
 * Layout: osm/index.json lists the covered boxes and the 1°×1° tiles that hold
 * places; each tile is osm/tiles/<lat>_<lng>.json, an array of stations.
 */

/** [south, west, north, east] in degrees. */
export type Box = [number, number, number, number]

export interface SnapshotIndex {
  generatedAt: string
  regions: Box[]
  tiles: string[]
}

/** Areas the weekly copy covers: the lower 48 (with the edges of Canada and Mexico), Alaska and Hawaii. */
export const SNAPSHOT_REGIONS: Box[] = [
  [24.3, -125.0, 49.5, -110.0],
  [24.3, -110.0, 49.5, -95.0],
  [24.3, -95.0, 49.5, -82.0],
  [24.3, -82.0, 49.5, -66.8],
  [51.0, -180.0, 71.6, -129.9],
  [18.8, -160.3, 22.3, -154.7],
]

export function tileKey(lat: number, lng: number): string {
  return `${Math.floor(lat)}_${Math.floor(lng)}`
}

/** Groups stations into 1°×1° tiles. */
export function toTiles(stations: Station[]): Map<string, Station[]> {
  const tiles = new Map<string, Station[]>()
  for (const s of stations) {
    const key = tileKey(s.lat, s.lng)
    const list = tiles.get(key)
    if (list) list.push(s)
    else tiles.set(key, [s])
  }
  return tiles
}

export function inBox(p: LatLng, [s, w, n, e]: Box): boolean {
  return p.lat >= s && p.lat <= n && p.lng >= w && p.lng <= e
}

/** Keys of every tile touched by a circle around `center`. */
export function tilesAround(center: LatLng, radiusMeters: number): string[] {
  const dLat = radiusMeters / 111_320
  const dLng = radiusMeters / (111_320 * Math.max(0.05, Math.cos((center.lat * Math.PI) / 180)))
  const keys: string[] = []
  for (let lat = Math.floor(center.lat - dLat); lat <= Math.floor(center.lat + dLat); lat++) {
    for (let lng = Math.floor(center.lng - dLng); lng <= Math.floor(center.lng + dLng); lng++) {
      keys.push(`${lat}_${lng}`)
    }
  }
  return keys
}

type FetchFn = typeof fetch

async function getJson<T>(url: string, fetchFn: FetchFn): Promise<T> {
  const res = await fetchFn(url)
  if (!res.ok) throw new Error(`Couldn't load ${url} (${res.status})`)
  return (await res.json()) as T
}

/**
 * Makes the app's "load places near here" function: the saved copy first,
 * live Overpass when the copy doesn't cover the spot or can't be read.
 */
export function makeNearbyLoader(
  baseUrl: string,
  fetchFn: FetchFn = (...args) => fetch(...args),
  live: (center: LatLng, radiusMeters?: number) => Promise<Station[]> = fetchOsmStations,
) {
  let index: Promise<SnapshotIndex | null> | undefined
  const tiles = new Map<string, Promise<Station[]>>()

  const loadIndex = () => {
    index ??= getJson<SnapshotIndex>(`${baseUrl}osm/index.json`, fetchFn).catch(() => {
      index = undefined // try again next time
      return null
    })
    return index
  }

  const loadTile = (key: string) => {
    let p = tiles.get(key)
    if (!p) {
      p = getJson<Station[]>(`${baseUrl}osm/tiles/${key}.json`, fetchFn)
      p.catch(() => tiles.delete(key))
      tiles.set(key, p)
    }
    return p
  }

  return async function loadNearby(center: LatLng, radiusMeters = DEFAULT_RADIUS_METERS): Promise<Station[]> {
    const idx = await loadIndex()
    if (!idx || !idx.regions.some((r) => inBox(center, r))) return live(center, radiusMeters)
    const have = new Set(idx.tiles)
    try {
      const lists = await Promise.all(tilesAround(center, radiusMeters).filter((k) => have.has(k)).map(loadTile))
      const miles = radiusMeters / 1609.34
      return lists.flat().filter((s) => distanceMiles(center, s) <= miles)
    } catch {
      return live(center, radiusMeters)
    }
  }
}

/** Opening hours found for built-in and parent-added places, by station id (osm/hours.json). */
export async function loadPlaceHours(baseUrl: string, fetchFn: FetchFn = (...args) => fetch(...args)): Promise<Record<string, string>> {
  try {
    return await getJson<Record<string, string>>(`${baseUrl}osm/hours.json`, fetchFn)
  } catch {
    return {}
  }
}

/** Coordinates for the "Found online" places, by seed id (osm/seeds.json, made at deploy). */
export async function loadSeedCoords(baseUrl: string, fetchFn: FetchFn = (...args) => fetch(...args)): Promise<Record<string, [number, number]>> {
  try {
    return await getJson<Record<string, [number, number]>>(`${baseUrl}osm/seeds.json`, fetchFn)
  } catch {
    return {}
  }
}
