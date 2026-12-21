import { describe, expect, it } from 'vitest'
import { MAP_COLORS, recolorStyle, type MapStyle } from './mapStyle'

const style: MapStyle = {
  version: 8,
  layers: [
    { id: 'background', type: 'background', paint: { 'background-color': '#f2f3f0' } },
    { id: 'water', type: 'fill', 'source-layer': 'water', paint: { 'fill-color': 'rgb(194,200,202)' } },
    { id: 'park', type: 'fill', 'source-layer': 'park', paint: { 'fill-color': '#e6e9e5', 'fill-outline-color': '#ccc' } },
    { id: 'landcover_wood', type: 'fill', 'source-layer': 'landcover', paint: {} },
    { id: 'building', type: 'fill', 'source-layer': 'building', paint: {} },
    { id: 'highway_motorway_casing', type: 'line', 'source-layer': 'transportation', paint: {} },
    { id: 'highway_motorway', type: 'line', 'source-layer': 'transportation', paint: {} },
    { id: 'highway_minor', type: 'line', 'source-layer': 'transportation', paint: { 'line-width': 2 } },
    { id: 'poi_r1', type: 'symbol', 'source-layer': 'poi', layout: { 'text-field': '{name}' } },
    { id: 'water_name', type: 'symbol', 'source-layer': 'water_name' },
    { id: 'place_city', type: 'symbol', 'source-layer': 'place' },
  ],
}

describe('map recolor', () => {
  const out = recolorStyle(style)
  const layer = (id: string) => out.layers.find((l) => l.id === id)!

  it('uses the app palette for land, water, parks and buildings', () => {
    expect(layer('background').paint?.['background-color']).toBe(MAP_COLORS.land)
    expect(layer('water').paint?.['fill-color']).toBe(MAP_COLORS.water)
    expect(layer('park').paint?.['fill-color']).toBe(MAP_COLORS.park)
    expect(layer('park').paint?.['fill-outline-color']).toBeUndefined()
    expect(layer('landcover_wood').paint?.['fill-color']).toBe(MAP_COLORS.park)
    expect(layer('building').paint?.['fill-color']).toBe(MAP_COLORS.building)
  })

  it('colors roads, keeping other paint settings', () => {
    expect(layer('highway_motorway_casing').paint?.['line-color']).toBe(MAP_COLORS.roadCasing)
    expect(layer('highway_motorway').paint?.['line-color']).toBe(MAP_COLORS.highway)
    expect(layer('highway_minor').paint).toMatchObject({ 'line-color': MAP_COLORS.road, 'line-width': 2 })
  })

  it('hides base-map shop icons and colors labels', () => {
    expect(layer('poi_r1').layout).toMatchObject({ visibility: 'none', 'text-field': '{name}' })
    expect(layer('water_name').paint?.['text-color']).toBe(MAP_COLORS.waterLabel)
    expect(layer('place_city').paint).toMatchObject({ 'text-color': MAP_COLORS.label, 'text-halo-color': MAP_COLORS.halo })
  })

  it('does not change the original style', () => {
    expect(style.layers[0].paint?.['background-color']).toBe('#f2f3f0')
    expect(out.version).toBe(8)
  })
})
