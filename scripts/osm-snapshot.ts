/**
 * Saves our own copy of OpenStreetMap's changing tables into public/osm/, so the
 * site serves them itself instead of every phone asking the busy Overpass servers.
 * Run by the deploy workflow (on every deploy and once a week): `npm run osm:snapshot`.
 *
 * If a region can't be downloaded from any server, the copy from the live site is
 * reused for that region, so a bad day at Overpass never empties the map.
 */
import { mkdir, rm, writeFile } from 'node:fs/promises'
import { OVERPASS_URLS, likelyBrandsFilter, parseOverpass } from '../src/data/osm'
import { SNAPSHOT_REGIONS, inBox, toTiles, type Box, type SnapshotIndex } from '../src/data/snapshot'
import type { Station } from '../src/types'
import { KNOWN_STATIONS } from '../src/data/known'
import { SUPABASE_PUBLISHABLE_KEY, SUPABASE_URL } from '../src/config'

const OUT = new URL('../public/osm/', import.meta.url)
const LIVE_SITE = process.env.LIVE_SITE_URL ?? 'https://jmcclure157.github.io/changing-station-finder/'
const ATTEMPTS_PER_SERVER = 2
/** Places rarely lose their tags in bulk, so a region shrinking below this share of last week's is a bad download. */
const MIN_SHARE_OF_PREVIOUS = 0.8
const RETRY_MS = Number(process.env.SNAPSHOT_RETRY_MS ?? 10_000)
// For trying the script against a local test server.
const SERVERS = process.env.OVERPASS_URL ? [process.env.OVERPASS_URL] : OVERPASS_URLS

function regionQuery([s, w, n, e]: Box): string {
  const bbox = `(${s},${w},${n},${e})`
  return `[out:json][timeout:300];(nwr["changing_table"~"^(yes|limited)$"]${bbox};nwr["diaper"="yes"]${bbox};${likelyBrandsFilter(bbox)});out center tags;`
}

const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms))

async function download(query: string): Promise<Station[]> {
  let lastError: unknown
  for (const url of SERVERS) {
    for (let attempt = 1; attempt <= ATTEMPTS_PER_SERVER; attempt++) {
      try {
        const res = await fetch(url, {
          method: 'POST',
          headers: { 'Content-Type': 'application/x-www-form-urlencoded', 'User-Agent': 'changy-snapshot/1.0 (GitHub Actions)' },
          body: `data=${encodeURIComponent(query)}`,
          signal: AbortSignal.timeout(330_000),
        })
        if (!res.ok) throw new Error(`${url} answered ${res.status}`)
        const json = (await res.json()) as { elements?: unknown[]; remark?: string }
        // Overpass reports timeouts and memory limits in "remark" with a 200 status.
        if (json.remark && /error|timed out|runtime/i.test(json.remark)) throw new Error(`${url}: ${json.remark}`)
        return parseOverpass(json as Parameters<typeof parseOverpass>[0])
      } catch (err) {
        lastError = err
        console.warn(`  ${query.slice(0, 80)}… via ${url}, try ${attempt}: ${err instanceof Error ? err.message : err}`)
        await sleep(RETRY_MS * attempt)
      }
    }
  }
  throw lastError
}

let liveIndex: Promise<SnapshotIndex | null> | undefined
function getLiveIndex() {
  liveIndex ??= fetch(`${LIVE_SITE}osm/index.json`)
    .then((r) => (r.ok ? (r.json() as Promise<SnapshotIndex>) : null))
    .catch(() => null)
  return liveIndex
}

/** The live site's stations for a region, if its copy covered that region. */
async function fromLiveSite(box: Box): Promise<Station[] | null> {
  const idx = await getLiveIndex()
  if (!idx || !idx.regions.some((r) => r.join() === box.join())) return null
  const out: Station[] = []
  for (const key of idx.tiles) {
    const [lat, lng] = key.split('_').map(Number)
    if (!inBox({ lat: lat + 0.5, lng: lng + 0.5 }, [box[0] - 1, box[1] - 1, box[2] + 1, box[3] + 1])) continue
    const res = await fetch(`${LIVE_SITE}osm/tiles/${key}.json`)
    if (!res.ok) return null
    out.push(...((await res.json()) as Station[]).filter((s) => inBox(s, box)))
  }
  return out
}

async function main() {
  const regions: Box[] = []
  const byId = new Map<string, Station>()
  for (const box of SNAPSHOT_REGIONS) {
    console.log(`Region ${box.join(',')}`)
    let stations: Station[] | null
    try {
      stations = await download(regionQuery(box))
      console.log(`  ${stations.length} places from Overpass`)
      // A busy server can send a cut-short answer. If it's much smaller than last time, keep last time's.
      const previous = await fromLiveSite(box)
      if (previous && stations.length < previous.length * MIN_SHARE_OF_PREVIOUS) {
        console.log(`  that's under ${MIN_SHARE_OF_PREVIOUS * 100}% of the ${previous.length} saved last time, so keeping last time's`)
        stations = previous
      }
    } catch {
      stations = await fromLiveSite(box)
      console.log(stations ? `  reused ${stations.length} places from the live site` : '  skipped: phones will ask Overpass live here')
    }
    if (!stations) continue
    regions.push(box)
    for (const s of stations) byId.set(s.id, s)
  }

  await rm(OUT, { recursive: true, force: true })
  await mkdir(new URL('tiles/', OUT), { recursive: true })
  const tiles = toTiles([...byId.values()])
  for (const [key, list] of tiles) {
    await writeFile(new URL(`tiles/${key}.json`, OUT), JSON.stringify(list))
  }
  const index: SnapshotIndex = { generatedAt: new Date().toISOString(), regions, tiles: [...tiles.keys()].sort() }
  await writeFile(new URL('index.json', OUT), JSON.stringify(index))
  const hours = await hoursForPlaces()
  await writeFile(new URL('hours.json', OUT), JSON.stringify(hours))
  console.log(`Found opening hours for ${Object.keys(hours).length} built-in and parent-added places.`)
  console.log(`Saved ${byId.size} places in ${tiles.size} tiles covering ${regions.length}/${SNAPSHOT_REGIONS.length} regions.`)
}

/** First word of a name, letters and digits only, for a loose OSM name match ("Sadelle's" → "Sadelle"). */
function nameStem(name: string): string {
  return (name.split(/\s+/)[0] ?? '').replace(/[^\p{L}\p{N}]/gu, '')
}

type Spot = { id: string; name: string; lat: number; lng: number }

async function userPlacesWithoutHours(): Promise<Spot[]> {
  if (!SUPABASE_URL || !SUPABASE_PUBLISHABLE_KEY) return []
  try {
    const res = await fetch(`${SUPABASE_URL}/rest/v1/stations?select=id,name,lat,lng&opening_hours=is.null&limit=300`, {
      headers: { apikey: SUPABASE_PUBLISHABLE_KEY, Authorization: `Bearer ${SUPABASE_PUBLISHABLE_KEY}` },
    })
    return res.ok ? ((await res.json()) as Spot[]) : []
  } catch {
    return []
  }
}

/**
 * Opening hours for our built-in places and for places parents added without hours,
 * matched to the OpenStreetMap place with the same name within ~100 m.
 * Saved as osm/hours.json: { "<station id>": "<opening_hours>" }.
 */
async function hoursForPlaces(): Promise<Record<string, string>> {
  const spots: Spot[] = [...KNOWN_STATIONS, ...(await userPlacesWithoutHours())]
  const out: Record<string, string> = {}
  for (const s of spots) {
    const stem = nameStem(s.name)
    if (stem.length < 3) continue
    const query = `[out:json][timeout:20];nwr(around:100,${s.lat},${s.lng})["name"~"${stem}",i]["opening_hours"];out body center 1;`
    try {
      const [match] = await download(query)
      if (match?.hours) out[s.id] = match.hours
    } catch {
      // Unknown hours just means no "Open now" badge for this place.
    }
  }
  return out
}

main().catch((err) => {
  // Never block a deploy: without a copy, phones simply ask Overpass live.
  console.error('Snapshot failed:', err)
})
