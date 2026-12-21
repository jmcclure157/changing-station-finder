import type { LatLng } from '../types'

/** What we ask parents for on the welcome screen. Stored on this device until accounts exist. */
export interface Profile {
  childName: string
  zip: string
  /** Centre of the zip code, looked up once when it's saved. */
  zipCenter?: LatLng
}

const KEY = 'csf.profile.v1'
const OLD_NAME_KEY = 'csf.kidName.v1'
export const MAX_NAME_LENGTH = 24

export const EMPTY_PROFILE: Profile = { childName: '', zip: '' }

export function cleanName(raw: string): string {
  return raw.replace(/\s+/g, ' ').trim().slice(0, MAX_NAME_LENGTH)
}

/** US 5-digit zip (a ZIP+4 is trimmed to 5). Returns '' if invalid. */
export function cleanZip(raw: string): string {
  const m = raw.trim().match(/^(\d{5})(?:-\d{4})?$/)
  return m ? m[1] : ''
}

/** null means the welcome screen hasn't been completed or skipped yet. */
export function loadProfile(storage: Storage | undefined = globalThis.localStorage): Profile | null {
  try {
    const raw = storage?.getItem(KEY)
    if (raw) {
      const p = JSON.parse(raw) as Partial<Profile>
      return {
        childName: cleanName(p.childName ?? ''),
        zip: cleanZip(p.zip ?? ''),
        zipCenter: p.zipCenter && typeof p.zipCenter.lat === 'number' ? p.zipCenter : undefined,
      }
    }
    // Carry over a name saved by the earlier tap-to-edit headline.
    const oldName = cleanName(storage?.getItem(OLD_NAME_KEY) ?? '')
    return oldName ? { ...EMPTY_PROFILE, childName: oldName } : null
  } catch {
    return null
  }
}

export function saveProfile(profile: Profile, storage: Storage | undefined = globalThis.localStorage): void {
  try {
    storage?.setItem(KEY, JSON.stringify(profile))
    storage?.removeItem(OLD_NAME_KEY)
  } catch {
    // Storage unavailable (e.g. private mode): the profile lasts for this visit only.
  }
}

export type ZipLookup = (zip: string) => Promise<LatLng | null>

/** Free OpenStreetMap geocoder. Returns null if the zip isn't found. */
export const nominatimZip: ZipLookup = async (zip) => {
  const url = `https://nominatim.openstreetmap.org/search?postalcode=${encodeURIComponent(zip)}&country=us&format=json&limit=1`
  const res = await fetch(url, { headers: { Accept: 'application/json' } })
  if (!res.ok) throw new Error(`Zip lookup failed (${res.status})`)
  const [hit] = (await res.json()) as { lat: string; lon: string }[]
  return hit ? { lat: Number(hit.lat), lng: Number(hit.lon) } : null
}

/**
 * Zip centres from our own copy of the US Census zip list, saved with the site by
 * scripts/zip-centers.ts as zips/<first 3 digits>.json ({ "65801": [lat, lng] }).
 * Falls back to the OpenStreetMap geocoder when the copy is missing.
 */
export function makeZipLookup(baseUrl: string, fetchFn: typeof fetch = (...a) => fetch(...a), fallback: ZipLookup = nominatimZip): ZipLookup {
  return async (zip) => {
    try {
      const res = await fetchFn(`${baseUrl}zips/${zip.slice(0, 3)}.json`)
      if (res.ok) {
        const table = (await res.json()) as Record<string, [number, number]>
        const hit = table[zip]
        if (hit) return { lat: hit[0], lng: hit[1] }
      }
    } catch {
      // Use the geocoder below.
    }
    return fallback(zip)
  }
}

export const lookupZip: ZipLookup = makeZipLookup(import.meta.env?.BASE_URL ?? '/')
