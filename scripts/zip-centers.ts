/**
 * Turns the US Census ZCTA gazetteer (public domain) into public/zips/<first 3 digits>.json,
 * { "65801": [lat, lng] }, so the app finds a zip's centre without an outside geocoder.
 * Usage: tsx scripts/zip-centers.ts <path to 20xx_Gaz_zcta_national.txt>
 * The deploy workflow downloads the file from census.gov first; if that fails this
 * script isn't run and the app falls back to the OpenStreetMap geocoder.
 */
import { mkdir, readFile, rm, writeFile } from 'node:fs/promises'

const OUT = new URL('../public/zips/', import.meta.url)

async function main() {
  const file = process.argv[2]
  if (!file) throw new Error('Pass the gazetteer .txt path')
  const lines = (await readFile(file, 'utf8')).split(/\r?\n/)
  const header = lines[0].split('\t').map((h) => h.trim())
  const zipCol = header.indexOf('GEOID')
  const latCol = header.indexOf('INTPTLAT')
  const lngCol = header.indexOf('INTPTLONG')
  if (zipCol < 0 || latCol < 0 || lngCol < 0) throw new Error(`Unexpected columns: ${header.join(', ')}`)
  const groups = new Map<string, Record<string, [number, number]>>()
  for (const line of lines.slice(1)) {
    const cols = line.split('\t')
    const zip = cols[zipCol]?.trim()
    const lat = Number(cols[latCol])
    const lng = Number(cols[lngCol])
    if (!/^\d{5}$/.test(zip ?? '') || !Number.isFinite(lat) || !Number.isFinite(lng)) continue
    const key = zip.slice(0, 3)
    const g = groups.get(key) ?? {}
    g[zip] = [Math.round(lat * 1e4) / 1e4, Math.round(lng * 1e4) / 1e4]
    groups.set(key, g)
  }
  await rm(OUT, { recursive: true, force: true })
  await mkdir(OUT, { recursive: true })
  let count = 0
  for (const [key, table] of groups) {
    count += Object.keys(table).length
    await writeFile(new URL(`${key}.json`, OUT), JSON.stringify(table))
  }
  console.log(`Saved ${count} zip codes in ${groups.size} files.`)
}

main().catch((err) => {
  console.error('Zip centres failed:', err)
  process.exitCode = 0 // never block a deploy
})
