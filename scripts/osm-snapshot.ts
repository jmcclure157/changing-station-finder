/**
 * Saves our own copy of OpenStreetMap's changing tables into public/osm/, so the
 * site serves them itself instead of every phone asking the busy Overpass servers.
 * Run by the deploy workflow (on every deploy and once a week): `npm run osm:snapshot`.
 *
 * If a region can't be downloaded from any server, the copy from the live site is
 * reused for that region, so a bad day at Overpass never empties the map.
 */
import { mkdir, rm, writeFile } from 'node:fs/promises'
import { OVERPASS_URLS, parseOverpass } from '../src/data/osm'
import { SNAPSHOT_REGIONS, inBox, toTiles, type Box, type SnapshotIndex } from '../src/data/snapshot'
import type { Station } from '../src/types'

const OUT = new URL('../public/osm/', import.meta.url)
const LIVE_SITE = process.env.LIVE_SITE_URL ?? 'https://jmcclure157.github.io/changing-station-finder/'
const ATTEMPTS_PER_SERVER = 2
const RETRY_MS = Number(process.env.SNAPSHOT_RETRY_MS ?? 10_000)
// For trying the script against a local test server.
const SERVERS = process.env.OVERPASS_URL ? [process.env.OVERPASS_URL] : OVERPASS_URLS

function regionQuery([s, w, n, e]: Box): string {
  const bbox = `(${s},${w},${n},${e})`
  return `[out:json][timeout:300];(nwr["changing_table"~"^(yes|limited)$"]${bbox};nwr["diaper"="yes"]${bbox};);out center tags;`
}

const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms))

async function download(box: Box): Promise<Station[]> {
  const query = regionQuery(box)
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
        console.warn(`  ${box.join(',')} via ${url}, try ${attempt}: ${err instanceof Error ? err.message : err}`)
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
      stations = await download(box)
      console.log(`  ${stations.length} places from Overpass`)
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
  console.log(`Saved ${byId.size} places in ${tiles.size} tiles covering ${regions.length}/${SNAPSHOT_REGIONS.length} regions.`)
}

main().catch((err) => {
  // Never block a deploy: without a copy, phones simply ask Overpass live.
  console.error('Snapshot failed:', err)
})
