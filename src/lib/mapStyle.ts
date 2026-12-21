/**
 * Recolors a free OpenFreeMap vector style (OpenMapTiles schema) to match the
 * app's "Playdate" look: cream land, soft teal water, white roads, ink labels.
 * Works layer by layer from each layer's type and source-layer, so it keeps
 * working if OpenFreeMap renames or adds layers.
 */
export const MAP_STYLE_URL = 'https://tiles.openfreemap.org/styles/positron'

export const MAP_COLORS = {
  land: '#fff7e8',
  landuse: '#fbefd9',
  park: '#dcf1cf',
  water: '#bfe9e4',
  building: '#f3e3c7',
  road: '#ffffff',
  roadCasing: '#ead9bb',
  highway: '#ffe48a',
  boundary: '#c9b896',
  label: '#1d2b36',
  waterLabel: '#0b5d66',
  halo: '#fff7e8',
} as const

export interface StyleLayer {
  id: string
  type: string
  'source-layer'?: string
  paint?: Record<string, unknown>
  layout?: Record<string, unknown>
  [key: string]: unknown
}

export interface MapStyle {
  layers: StyleLayer[]
  [key: string]: unknown
}

const GREEN = /park|grass|wood|forest|wetland|scrub|meadow|garden|pitch|cemetery/

function fillColor(layer: StyleLayer): string {
  const src = layer['source-layer'] ?? ''
  if (src === 'water') return MAP_COLORS.water
  if (src === 'building') return MAP_COLORS.building
  if (src === 'park' || (src === 'landcover' && GREEN.test(layer.id)) || GREEN.test(layer.id)) return MAP_COLORS.park
  if (src === 'landcover' || src === 'landuse' || src === 'aeroway') return MAP_COLORS.landuse
  return MAP_COLORS.landuse
}

function lineColor(layer: StyleLayer): string {
  const src = layer['source-layer'] ?? ''
  const id = layer.id
  if (src === 'waterway' || src === 'water') return MAP_COLORS.water
  if (src === 'boundary') return MAP_COLORS.boundary
  if (src === 'building') return MAP_COLORS.roadCasing
  if (src === 'transportation' || src === 'aeroway') {
    if (/casing|outline/.test(id)) return MAP_COLORS.roadCasing
    if (/rail|transit/.test(id)) return MAP_COLORS.roadCasing
    if (/motorway|trunk/.test(id)) return MAP_COLORS.highway
    return MAP_COLORS.road
  }
  return MAP_COLORS.roadCasing
}

export function recolorStyle<T extends MapStyle>(style: T): T {
  const layers = style.layers.map((layer) => {
    const paint = { ...(layer.paint ?? {}) }
    const layout = { ...(layer.layout ?? {}) }
    const src = layer['source-layer'] ?? ''
    switch (layer.type) {
      case 'background':
        paint['background-color'] = MAP_COLORS.land
        break
      case 'fill':
        paint['fill-color'] = fillColor(layer)
        delete paint['fill-outline-color']
        break
      case 'fill-extrusion':
        paint['fill-extrusion-color'] = MAP_COLORS.building
        break
      case 'line':
        paint['line-color'] = lineColor(layer)
        break
      case 'symbol':
        // Our own pins are the points of interest; the base map's shop icons just add clutter.
        if (src === 'poi') layout.visibility = 'none'
        paint['text-color'] = src === 'water_name' || src === 'waterway' ? MAP_COLORS.waterLabel : MAP_COLORS.label
        paint['text-halo-color'] = MAP_COLORS.halo
        break
    }
    return { ...layer, paint, layout }
  })
  return { ...style, layers }
}

/** WebGL is needed for the smooth map; older phones and test browsers fall back to plain tiles. */
export function supportsWebGL(): boolean {
  try {
    if (typeof document === 'undefined' || /jsdom/i.test(navigator.userAgent)) return false
    const canvas = document.createElement('canvas')
    return Boolean(canvas.getContext('webgl2') ?? canvas.getContext('webgl'))
  } catch {
    return false
  }
}
