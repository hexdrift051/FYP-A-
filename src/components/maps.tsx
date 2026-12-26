import React, { useEffect, useMemo, useState } from 'react'
import L from 'leaflet'
import { Circle, MapContainer, Marker, Polyline, Popup, TileLayer, Tooltip, useMap, useMapEvents } from 'react-leaflet'
import 'leaflet/dist/leaflet.css'
import { cn, MapUnavailable } from './ui'

export interface MapMarker {
  id: string
  lat: number
  lng: number
  kind: 'point' | 'truck' | 'start' | 'landfill' | 'facility' | 'stop'
  tone?: 'teal' | 'green' | 'amber' | 'red' | 'blue' | 'slate' | 'violet' | 'dark'
  label: string
  sublabel?: string
  statusLabel?: string
  selected?: boolean
  glyph?: string
  onSelect?: () => void
  popup?: React.ReactNode
}

export interface MapRoute {
  id: string
  positions: [number, number][]
  tone?: 'teal' | 'blue' | 'amber' | 'red' | 'slate'
  dashed?: boolean
}

export interface MapCircle {
  id: string
  lat: number
  lng: number
  radius: number
  color: string
  label?: string
}

interface MapCanvasProps {
  markers: MapMarker[]
  routes?: MapRoute[]
  circles?: MapCircle[]
  center?: [number, number]
  zoom?: number
  height?: number
  fitKey?: string
  focus?: { lat: number; lng: number; zoom?: number } | null
  loading?: boolean
  className?: string
  ariaLabel?: string
  onPick?: (lat: number, lng: number) => void
}

function MapClickCatcher({ onPick }: { onPick: (lat: number, lng: number) => void }) {
  useMapEvents({
    click: (event) => {
      onPick(Number(event.latlng.lat.toFixed(5)), Number(event.latlng.lng.toFixed(5)))
    },
  })
  return null
}

const TONE_COLORS: Record<string, string> = {
  teal: '#0f766e', green: '#15803d', amber: '#b45309', red: '#b91c1c', blue: '#1d4ed8', slate: '#475569', violet: '#6d28d9', dark: '#0b2420',
}

function escapeHtml(value: string) {
  return value.replace(/[&<>"']/g, (ch) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[ch] as string))
}

function pinSvg(kind: MapMarker['kind']) {
  switch (kind) {
    case 'truck':
      return '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M14 18V6a2 2 0 0 0-2-2H4a2 2 0 0 0-2 2v11a1 1 0 0 0 1 1h2"/><path d="M14 9h4l5 5v3a1 1 0 0 1-1 1h-2"/><circle cx="7" cy="18" r="2"/><circle cx="17" cy="18" r="2"/><path d="M9 18h6"/></svg>'
    case 'landfill':
      return '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="m12 3 9 6-9 6-9-6 9-6Z"/><path d="m3 14 9 6 9-6"/></svg>'
    case 'start':
      return '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><circle cx="12" cy="12" r="8"/><circle cx="12" cy="12" r="3"/></svg>'
    case 'facility':
      return '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M3 21V8l9-5 9 5v13"/><path d="M9 21v-6h6v6"/></svg>'
    case 'stop':
      return '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round"><circle cx="12" cy="12" r="7"/><path d="M12 8v4l2.5 1.5"/></svg>'
    default:
      return '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M20 10c0 6-8 12-8 12S4 16 4 10a8 8 0 1 1 16 0Z"/><circle cx="12" cy="10" r="2.5"/></svg>'
  }
}

function markerIcon(marker: MapMarker) {
  const tone = marker.tone ?? (marker.kind === 'truck' ? 'dark' : marker.kind === 'landfill' ? 'slate' : 'teal')
  const glyph = marker.glyph ? `<span class="pin-badge">${escapeHtml(marker.glyph)}</span>` : ''
  return L.divIcon({
    className: 'sw-map-marker-wrap',
    html: `<span class="sw-pin sw-pin-${marker.kind} sw-tone-${tone} ${marker.selected ? 'is-selected' : ''}" title="${escapeHtml(marker.label)}">${pinSvg(marker.kind)}${glyph}</span>`,
    iconSize: marker.kind === 'truck' ? [42, 42] : [36, 36],
    iconAnchor: marker.kind === 'truck' ? [21, 21] : [18, 18],
    popupAnchor: [0, -18],
  })
}

function MapController({ markers, routes, focus, fitKey }: { markers: MapMarker[]; routes: MapRoute[]; focus?: { lat: number; lng: number; zoom?: number } | null; fitKey?: string }) {
  const map = useMap()

  useEffect(() => {
    const timer = window.setTimeout(() => map.invalidateSize(), 250)
    return () => window.clearTimeout(timer)
  }, [map])

  useEffect(() => {
    if (focus) {
      map.flyTo([focus.lat, focus.lng], focus.zoom ?? 14, { duration: 0.55, easeLinearity: 0.4 })
      return
    }
    const coords: [number, number][] = [
      ...markers.map((m) => [m.lat, m.lng] as [number, number]),
      ...routes.flatMap((r) => r.positions),
    ]
    if (!coords.length) return
    if (coords.length === 1) {
      map.setView(coords[0], 13)
      return
    }
    const bounds = L.latLngBounds(coords)
    if (bounds.isValid()) map.fitBounds(bounds, { padding: [42, 42], maxZoom: 13.5 })
    // fitKey intentionally drives re-fitting; arrays are derived from it.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [fitKey, focus?.lat, focus?.lng, focus?.zoom, map])

  return null
}

export function MapCanvas({ markers, routes = [], circles = [], center = [33.691, 73.061], zoom = 11, height = 420, fitKey, focus, loading, className, ariaLabel = 'Interactive demonstration map', onPick }: MapCanvasProps) {
  const [tileError, setTileError] = useState(false)
  const [settled, setSettled] = useState(false)

  useEffect(() => {
    const timer = window.setTimeout(() => setSettled(true), 800)
    return () => window.clearTimeout(timer)
  }, [])

  const icons = useMemo(() => new Map(markers.map((m) => [m.id + (m.selected ? '-sel' : ''), markerIcon(m)])), [markers])

  return (
    <div className={cn('map-shell', tileError && 'tiles-unavailable', onPick && 'map-pickable', className)} style={{ height }}>
      <MapContainer center={center} zoom={zoom} scrollWheelZoom className="leaflet-map" aria-label={ariaLabel}>
        {onPick ? <MapClickCatcher onPick={onPick} /> : null}
        <TileLayer
          attribution='&copy; <a href="https://www.openstreetmap.org/copyright" target="_blank" rel="noreferrer">OpenStreetMap</a> contributors'
          url="https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png"
          eventHandlers={{ tileerror: () => setTileError(true), load: () => setTileError(false) }}
        />
        {circles.map((circle) => (
          <Circle key={circle.id} center={[circle.lat, circle.lng]} radius={circle.radius} pathOptions={{ color: circle.color, weight: 1.5, opacity: 0.8, fillColor: circle.color, fillOpacity: 0.09, dashArray: '5 6' }}>
            {circle.label ? <Tooltip sticky>{circle.label}</Tooltip> : null}
          </Circle>
        ))}
        {routes.map((route) => (
          <Polyline
            key={route.id}
            positions={route.positions}
            pathOptions={{ color: TONE_COLORS[route.tone ?? 'teal'], weight: route.id.includes('landfill') ? 4 : 5, opacity: 0.9, dashArray: route.dashed ? '8 9' : undefined, lineCap: 'round', lineJoin: 'round' }}
          />
        ))}
        {markers.map((marker) => (
          <Marker
            key={marker.id + (marker.selected ? '-selected' : '')}
            position={[marker.lat, marker.lng]}
            icon={icons.get(marker.id + (marker.selected ? '-sel' : ''))}
            zIndexOffset={marker.selected ? 900 : marker.kind === 'truck' ? 600 : 0}
            eventHandlers={{ click: () => marker.onSelect?.() }}
          >
            {marker.selected ? (
              <Tooltip permanent direction="top" offset={[0, -22]} opacity={1} className="map-label-tip">
                <strong>{marker.label}</strong>
                {marker.statusLabel ? <span>{marker.statusLabel}</span> : null}
              </Tooltip>
            ) : null}
            <Popup>
              <div className="map-popup">
                <strong>{marker.label}</strong>
                {marker.sublabel ? <span>{marker.sublabel}</span> : null}
                {marker.statusLabel ? <em>{marker.statusLabel}</em> : null}
                {marker.popup}
              </div>
            </Popup>
          </Marker>
        ))}
        <MapController markers={markers} routes={routes} focus={focus} fitKey={fitKey} />
      </MapContainer>
      {tileError ? <MapUnavailable /> : null}
      {(loading || !settled) && !tileError ? (
        <div className="map-loading" role="status"><span className="map-spinner" aria-hidden="true" /> Loading demo map…</div>
      ) : null}
      <div className="map-legend" aria-hidden="true">
        <span><i className="legend-dot teal" /> Pickup point</span>
        <span><i className="legend-dot dark" /> Truck</span>
        <span><i className="legend-dot slate" /> Landfill</span>
      </div>
    </div>
  )
}

export function routeToneForStop(status: string): NonNullable<MapMarker['tone']> {
  switch (status) {
    case 'completed': return 'green'
    case 'incomplete': return 'amber'
    case 'missed': return 'red'
    case 'in_progress': return 'blue'
    default: return 'red'
  }
}
