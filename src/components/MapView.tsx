import L from 'leaflet'
import { useEffect, useState } from 'react'
import { CircleMarker, MapContainer, Marker, TileLayer, useMap, useMapEvents } from 'react-leaflet'
import { MAP_STYLE_URL, recolorStyle, supportsWebGL, type MapStyle } from '../lib/mapStyle'
import type { LatLng } from '../types'
import type { StationView } from '../lib/filter'

const stationIcon = (selected: boolean, noTable: boolean) =>
  L.divIcon({
    className: '',
    html: noTable
      ? '<div class="pin pin--none">✕</div>'
      : `<div class="pin${selected ? ' pin--selected' : ''}"></div>`,
    iconSize: selected ? [44, 44] : [36, 36],
    // The teardrop's point sits at the bottom-left corner before rotation, i.e. bottom-centre after.
    iconAnchor: noTable ? [18, 18] : selected ? [22, 52] : [18, 43],
  })

const ATTRIBUTION =
  '<a href="https://openfreemap.org" target="_blank" rel="noopener">OpenFreeMap</a> · &copy; <a href="https://www.openstreetmap.org/copyright" target="_blank" rel="noopener">OpenStreetMap</a> contributors'

/**
 * The smooth, recolored map (free OpenFreeMap vector tiles drawn with MapLibre).
 * If the browser has no WebGL or the style can't load, falls back to plain OpenStreetMap tiles.
 */
function BaseMap() {
  const map = useMap()
  const [mode, setMode] = useState<'vector' | 'tiles'>(() => (supportsWebGL() ? 'vector' : 'tiles'))

  useEffect(() => {
    if (mode !== 'vector') return
    let layer: L.Layer | null = null
    let cancelled = false
    void (async () => {
      try {
        const [res, gl] = await Promise.all([
          fetch(MAP_STYLE_URL),
          import('@maplibre/maplibre-gl-leaflet'),
          import('maplibre-gl/dist/maplibre-gl.css'),
        ])
        if (!res.ok) throw new Error(`Map style failed (${res.status})`)
        const style = recolorStyle((await res.json()) as MapStyle)
        if (cancelled) return
        layer = gl.maplibreGL({ style: style as never, attributionControl: false })
        layer.getAttribution = () => ATTRIBUTION
        layer.addTo(map)
      } catch {
        if (!cancelled) setMode('tiles')
      }
    })()
    return () => {
      cancelled = true
      if (layer) map.removeLayer(layer)
    }
  }, [map, mode])

  if (mode === 'vector') return null
  return (
    <TileLayer
      attribution='&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors'
      url="https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png"
    />
  )
}

function Recenter({ center }: { center: LatLng }) {
  const map = useMap()
  useEffect(() => {
    map.setView(center, map.getZoom())
  }, [center, map])
  return null
}

function MapEvents({ onPick, onMove }: { onPick?: (p: LatLng) => void; onMove?: (p: LatLng) => void }) {
  const map = useMapEvents({
    click(e) {
      onPick?.({ lat: e.latlng.lat, lng: e.latlng.lng })
    },
    moveend() {
      const c = map.getCenter()
      onMove?.({ lat: c.lat, lng: c.lng })
    },
  })
  return null
}

interface Props {
  center: LatLng
  user: LatLng | null
  views: StationView[]
  selectedId: string | null
  onSelect: (id: string) => void
  picked: LatLng | null
  onPick?: (p: LatLng) => void
  onMove?: (p: LatLng) => void
}

export function MapView({ center, user, views, selectedId, onSelect, picked, onPick, onMove }: Props) {
  return (
    <MapContainer center={center} zoom={14} className="map" scrollWheelZoom>
      <BaseMap />
      <Recenter center={center} />
      <MapEvents onPick={onPick} onMove={onMove} />
      {user && (
        <CircleMarker center={user} radius={8} pathOptions={{ color: '#fff', fillColor: '#2f6fed', fillOpacity: 1, weight: 3 }} />
      )}
      {views.map(({ station }) => (
        <Marker
          key={station.id}
          position={station}
          icon={stationIcon(station.id === selectedId, station.hasTable === false)}
          eventHandlers={{ click: () => onSelect(station.id) }}
          title={station.name}
        />
      ))}
      {picked && (
        <CircleMarker center={picked} radius={10} pathOptions={{ color: '#e8590c', fillOpacity: 0.4 }} />
      )}
    </MapContainer>
  )
}
