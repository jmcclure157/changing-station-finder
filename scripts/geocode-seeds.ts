/**
 * Looks up coordinates for the "Found online" places in src/data/seeds.ts with
 * Photon (free OpenStreetMap search) and saves them as public/osm/seeds.json:
 * { "<seed id>": [lat, lng] }. Run by the deploy workflow after the snapshot.
 * A place that can't be found is left out (and listed in the log) rather than guessed.
 */
import { mkdir, writeFile } from 'node:fs/promises'
import { SEEDS } from '../src/data/seeds'
import { distanceMiles } from '../src/lib/geo'

const OUT = new URL('../public/osm/', import.meta.url)
const DFW = { lat: 32.85, lng: -96.95 }
const MAX_MILES_FROM_DFW = 60

type Hit = { lat: number; lng: number; name: string }

async function photon(q: string): Promise<Hit[]> {
  const params = new URLSearchParams({ q, lat: String(DFW.lat), lon: String(DFW.lng), limit: '5', lang: 'en' })
  const res = await fetch(`https://photon.komoot.io/api/?${params}`, { headers: { 'User-Agent': 'changy-seeds/1.0 (GitHub Actions)' } })
  if (!res.ok) throw new Error(`Photon ${res.status}`)
  const json = (await res.json()) as { features?: { geometry: { coordinates: number[] }; properties: { name?: string } }[] }
  return (json.features ?? [])
    .map((f) => ({ lat: f.geometry.coordinates[1], lng: f.geometry.coordinates[0], name: f.properties.name ?? '' }))
    .filter((h) => distanceMiles(DFW, h) <= MAX_MILES_FROM_DFW)
}

const firstWord = (s: string) => s.toLowerCase().replace(/[^a-z0-9 ]/g, '').split(' ')[0]
const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms))

async function main() {
  const out: Record<string, [number, number]> = {}
  for (const seed of SEEDS) {
    if (seed.lat !== undefined && seed.lng !== undefined) continue // already placed by hand
    const city = seed.address.split(',').slice(-2, -1)[0]?.trim() ?? 'Dallas'
    let hit: Hit | undefined
    try {
      // By name first (venues are well mapped), keeping only a result whose name matches.
      hit = (await photon(`${seed.name.split('–')[0].trim()}, ${city}`)).find((h) => firstWord(h.name) === firstWord(seed.name))
      // Then by street address.
      hit ??= (await photon(seed.address))[0]
    } catch (err) {
      console.warn(`  ${seed.name}: ${err instanceof Error ? err.message : err}`)
    }
    if (hit) {
      out[seed.id] = [Math.round(hit.lat * 1e6) / 1e6, Math.round(hit.lng * 1e6) / 1e6]
      console.log(`  ${seed.id}: ${out[seed.id].join(', ')} (${hit.name})`)
    } else {
      console.log(`  ${seed.id}: not found, left out`)
    }
    await sleep(1100) // be gentle with the free service
  }
  await mkdir(OUT, { recursive: true })
  await writeFile(new URL('seeds.json', OUT), JSON.stringify(out))
  console.log(`Placed ${Object.keys(out).length}/${SEEDS.length} found-online places.`)
}

main().catch((err) => {
  console.error('Seed geocoding failed:', err)
})
