import L from 'leaflet'
import { useEffect } from 'react'
import { CircleMarker, MapContainer, Marker, TileLayer, useMap, useMapEvents } from 'react-leaflet'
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
      <TileLayer
        attribution='&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors'
        url="https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png"
      />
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
