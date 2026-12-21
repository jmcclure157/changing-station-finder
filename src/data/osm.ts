import { distanceMiles } from '../lib/geo'
import type { LatLng, PlaceType, RestroomLocation, Station } from '../types'

/**
 * Loads places tagged with a baby changing table in OpenStreetMap, using the
 * free public Overpass API. Tags: https://wiki.openstreetmap.org/wiki/Key:changing_table
 */
export const OVERPASS_URL = 'https://overpass-api.de/api/interpreter'

/**
 * The main Overpass server is often overloaded and turns requests away, so we
 * fall back to other free public servers that serve the same data.
 */
export const OVERPASS_URLS = [
  OVERPASS_URL,
  'https://overpass.private.coffee/api/interpreter',
  'https://overpass.kumi.systems/api/interpreter',
  'https://maps.mail.ru/osm/tools/overpass/api/interpreter',
]
/** If a server hasn't answered after this long, also ask the next one and take whichever answers first. */
export const HEDGE_DELAY_MS = 2500
const REQUEST_TIMEOUT_MS = 20000
const CACHE_PREFIX = 'changy.osm.'
export const DEFAULT_RADIUS_METERS = 8000

/**
 * Chains whose US stores nearly always have a changing table. Shown as "Likely has one"
 * until a parent confirms. Names as OpenStreetMap's brand tag spells them.
 */
export const LIKELY_BRANDS = [
  'Target', 'Walmart', "Sam's Club", 'Costco', 'Chick-fil-A', 'Whole Foods Market', 'IKEA', "Buc-ee's",
  'Cracker Barrel', "Chuck E. Cheese", 'Nordstrom', 'Barnes & Noble', 'H-E-B', 'Wegmans', 'Meijer',
  'Publix', 'Kroger', 'Panera Bread',
]

/** Overpass filter for those chains' stores (not their gas stations), unless tagged as having no table. */
export function likelyBrandsFilter(area: string): string {
  // No regex escaping: none of the names has characters that need it (a '.' matching any letter is harmless).
  const names = LIKELY_BRANDS.join('|')
  return `nwr["brand"~"^(${names})$"]["amenity"!="fuel"]["changing_table"!="no"]${area};`
}

export function buildQuery(center: LatLng, radiusMeters = DEFAULT_RADIUS_METERS): string {
  const around = `(around:${Math.round(radiusMeters)},${center.lat.toFixed(5)},${center.lng.toFixed(5)})`
  return `[out:json][timeout:25];(nwr["changing_table"~"^(yes|limited)$"]${around};nwr["diaper"="yes"]${around};${likelyBrandsFilter(around)});out center tags 300;`
}

interface OverpassElement {
  type: 'node' | 'way' | 'relation'
  id: number
  lat?: number
  lon?: number
  center?: { lat: number; lon: number }
  tags?: Record<string, string>
}

const LOCATION_MAP: Record<string, RestroomLocation> = {
  female_toilet: 'womens',
  male_toilet: 'mens',
  unisex_toilet: 'family',
  wheelchair_toilet: 'family',
  dedicated_room: 'family',
  room: 'family',
  sales_area: 'family',
  outdoor: 'family',
}

function placeTypeFor(tags: Record<string, string>): PlaceType {
  const amenity = tags.amenity
  if (amenity === 'restaurant' || amenity === 'fast_food' || amenity === 'food_court' || amenity === 'pub' || amenity === 'bar') return 'restaurant'
  if (amenity === 'cafe' || amenity === 'ice_cream') return 'cafe'
  if (amenity === 'fuel') return 'gas'
  if (tags.shop === 'mall' || tags.shop === 'department_store') return 'mall'
  if (tags.shop) return 'store'
  if (tags.leisure === 'park' || tags.leisure === 'playground') return 'park'
  return 'other'
}

function fallbackName(tags: Record<string, string>): string {
  if (tags.amenity === 'toilets') return 'Public restroom'
  if (tags.shop) return `${tags.shop.replace(/_/g, ' ')} (unnamed)`
  return 'Unnamed place'
}

function addressFor(tags: Record<string, string>): string {
  const street = [tags['addr:housenumber'], tags['addr:street']].filter(Boolean).join(' ')
  return [street, tags['addr:city']].filter(Boolean).join(', ')
}

export function parseOverpass(json: { elements?: OverpassElement[] }): Station[] {
  const out: Station[] = []
  for (const el of json.elements ?? []) {
    const lat = el.lat ?? el.center?.lat
    const lng = el.lon ?? el.center?.lon
    const tags = el.tags ?? {}
    if (lat === undefined || lng === undefined) continue
    // Standalone public restrooms (park or roadside toilet blocks) aren't what parents want here.
    if (tags.amenity === 'toilets' && tags.indoor !== 'yes' && tags.location !== 'indoor') continue
    const tagged = /^(yes|limited)$/.test(tags.changing_table ?? '') || tags.diaper === 'yes'

    const locations = [
      ...new Set(
        (tags['changing_table:location'] ?? '')
          .split(';')
          .map((v) => LOCATION_MAP[v.trim()])
          .filter((v): v is RestroomLocation => Boolean(v)),
      ),
    ]
    const notes = [
      tags['changing_table'] === 'limited' ? 'Tagged as limited access (may need to ask staff).' : '',
      tags['changing_table:description'] ?? '',
      tags['changing_table:fee'] === 'yes' ? 'There may be a fee.' : '',
    ]
      .filter(Boolean)
      .join(' ')

    out.push({
      id: `osm-${el.type}-${el.id}`,
      name: tags.name ?? fallbackName(tags),
      address: addressFor(tags),
      lat,
      lng,
      placeType: placeTypeFor(tags),
      locations,
      notes: notes || undefined,
      hours: tags.opening_hours || undefined,
      likely: tagged ? undefined : true,
      source: 'osm',
      createdAt: '',
    })
  }
  return out
}

type Cache = Pick<Storage, 'getItem' | 'setItem'>

function defaultCache(): Cache | undefined {
  try {
    return globalThis.localStorage
  } catch {
    return undefined
  }
}

/** Results are remembered per ~1 km square so the map still fills in when every server is busy. */
export function cacheKey(center: LatLng, radiusMeters: number): string {
  return `${CACHE_PREFIX}${center.lat.toFixed(2)},${center.lng.toFixed(2)},${Math.round(radiusMeters)}`
}

async function fetchFrom(url: string, query: string, fetchFn: typeof fetch, signal?: AbortSignal): Promise<Station[]> {
  const controller = typeof AbortController === 'undefined' ? undefined : new AbortController()
  const timer = controller ? setTimeout(() => controller.abort(), REQUEST_TIMEOUT_MS) : undefined
  const stop = () => controller?.abort()
  signal?.addEventListener('abort', stop)
  try {
    const res = await fetchFn(url, {
      method: 'POST',
      headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
      body: `data=${encodeURIComponent(query)}`,
      signal: controller?.signal,
    })
    if (!res.ok) throw new Error(`OpenStreetMap lookup failed (${res.status})`)
    return parseOverpass(await res.json())
  } finally {
    if (timer) clearTimeout(timer)
    signal?.removeEventListener('abort', stop)
  }
}

/**
 * Asks the servers in order, but doesn't wait on a slow one: after `hedgeMs`
 * (or as soon as a server fails) the next one is asked too, and the first
 * good answer wins. The rest are cancelled.
 */
function firstAnswer(urls: string[], query: string, fetchFn: typeof fetch, hedgeMs: number): Promise<Station[]> {
  return new Promise((resolve, reject) => {
    const done = typeof AbortController === 'undefined' ? undefined : new AbortController()
    let next = 0
    let failed = 0
    let settled = false
    let lastError: unknown = new Error('OpenStreetMap lookup failed')
    let timer: ReturnType<typeof setTimeout> | undefined

    const launch = () => {
      if (settled || next >= urls.length) return
      const url = urls[next++]
      if (timer) clearTimeout(timer)
      timer = next < urls.length ? setTimeout(launch, hedgeMs) : undefined
      fetchFrom(url, query, fetchFn, done?.signal).then(
        (stations) => {
          if (settled) return
          settled = true
          if (timer) clearTimeout(timer)
          done?.abort()
          resolve(stations)
        },
        (err) => {
          if (settled) return
          lastError = err
          failed++
          if (failed === urls.length) {
            settled = true
            reject(lastError)
          } else {
            launch()
          }
        },
      )
    }
    if (urls.length === 0) reject(lastError)
    else launch()
  })
}

const OSM_TYPE_KEYWORD: Record<string, string> = { node: 'node', way: 'way', relation: 'rel' }

/**
 * Opening hours for one OpenStreetMap place, by its id ("osm-node-123"), or null
 * if OSM doesn't list them or every server is busy.
 */
export async function fetchOsmHours(id: string, fetchFn: typeof fetch = fetch, urls: string[] = OVERPASS_URLS, hedgeMs = HEDGE_DELAY_MS): Promise<string | null> {
  const m = /^osm-(node|way|relation)-(\d+)$/.exec(id)
  if (!m) return null
  const query = `[out:json][timeout:10];${OSM_TYPE_KEYWORD[m[1]]}(${m[2]});out body center;`
  try {
    const [place] = await firstAnswer(urls, query, fetchFn, hedgeMs)
    return place?.hours ?? null
  } catch {
    return null
  }
}

export async function fetchOsmStations(
  center: LatLng,
  radiusMeters = DEFAULT_RADIUS_METERS,
  fetchFn: typeof fetch = fetch,
  urls: string[] = OVERPASS_URLS,
  cache: Cache | undefined = defaultCache(),
  hedgeMs = HEDGE_DELAY_MS,
): Promise<Station[]> {
  const query = buildQuery(center, radiusMeters)
  const key = cacheKey(center, radiusMeters)
  try {
    const stations = await firstAnswer(urls, query, fetchFn, hedgeMs)
    try {
      cache?.setItem(key, JSON.stringify(stations))
    } catch {
      // Storage full or blocked: results still show, they just aren't remembered.
    }
    return stations
  } catch (err) {
    const saved = cache?.getItem(key)
    if (saved) {
      try {
        return JSON.parse(saved) as Station[]
      } catch {
        // Fall through to the error below.
      }
    }
    throw err
  }
}

/** Combine sources, dropping OSM entries that sit on top of a known or user-added station (~50 m). */
export function mergeStations(known: Station[], user: Station[], osm: Station[]): Station[] {
  // A known or added place takes OpenStreetMap's hours when OSM has the same spot and we don't.
  const primary = [...known, ...user].map((p) => {
    if (p.hours) return p
    const twin = osm.find((s) => s.hours && distanceMiles(p, s) < 0.03)
    return twin ? { ...p, hours: twin.hours } : p
  })
  const nearDuplicate = (s: Station) => primary.some((p) => distanceMiles(p, s) < 0.03)
  const seen = new Set<string>()
  return [...primary, ...osm.filter((s) => !nearDuplicate(s))].filter((s) => {
    if (seen.has(s.id)) return false
    seen.add(s.id)
    return true
  })
}
