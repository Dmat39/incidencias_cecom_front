'use client';

import { memo, useEffect, useState } from 'react';
import { useRouter } from 'next/navigation';
import { MapContainer, TileLayer, Marker, Popup, useMap, ZoomControl, Circle } from 'react-leaflet';
import L from 'leaflet';
import 'leaflet/dist/leaflet.css';
import type { Incidencia } from '@/types';
import { formatDate } from '@/lib/date';
import { useAreas } from '@/hooks/useCasos';
import type { CamaraCercana } from '@/hooks/useCamarasCercanas';

// Fix default Leaflet icons
delete (L.Icon.Default.prototype as unknown as Record<string, unknown>)._getIconUrl;
L.Icon.Default.mergeOptions({
  iconRetinaUrl: 'https://cdnjs.cloudflare.com/ajax/libs/leaflet/1.9.4/images/marker-icon-2x.png',
  iconUrl: 'https://cdnjs.cloudflare.com/ajax/libs/leaflet/1.9.4/images/marker-icon.png',
  shadowUrl: 'https://cdnjs.cloudflare.com/ajax/libs/leaflet/1.9.4/images/marker-shadow.png',
});

interface MarkerStyle { color: string; pulse: boolean; size: number }

function getMarkerStyle(estado?: string): MarkerStyle {
  const lower = (estado || '').toLowerCase();
  if (!lower || lower.includes('pendiente'))                           return { color: '#ef4444', pulse: true,  size: 16 };
  if (lower.includes('atencion') || lower.includes('atención')) return { color: '#f59e0b', pulse: false, size: 14 };
  if (lower.includes('atendida'))                            return { color: '#22c55e', pulse: false, size: 12 };
  return { color: '#6b7280', pulse: false, size: 10 };
}

const iconos = new Map<string, L.DivIcon>();

/** Hay pocos estilos distintos: los puntos iguales comparten el mismo icono */
export function createMarkerIcon({ color, pulse, size }: MarkerStyle) {
  const clave = `${color}|${pulse}|${size}`;
  const listo = iconos.get(clave);
  if (listo) return listo;
  const ring = pulse
    ? `<div style="position:absolute;top:50%;left:50%;transform:translate(-50%,-50%);
         width:${size + 12}px;height:${size + 12}px;border-radius:50%;
         border:2px solid ${color};animation:lf-pulse 1.6s ease-out infinite;opacity:0.55;"></div>`
    : '';
  const icono = L.divIcon({
    html: `<div style="position:relative;width:${size}px;height:${size}px;">
        ${ring}
        <div style="position:absolute;top:0;left:0;width:${size}px;height:${size}px;
          border-radius:50%;background:${color};border:2.5px solid white;
          box-shadow:0 2px 6px rgba(0,0,0,.30);"></div>
      </div>`,
    className: '',
    iconSize:   [size, size],
    iconAnchor: [size / 2, size / 2],
    popupAnchor:[0, -(size / 2 + 6)],
  });
  iconos.set(clave, icono);
  return icono;
}

function SetView({ center, zoom }: { center: [number, number]; zoom: number }) {
  const map = useMap();
  map.setView(center, zoom);
  return null;
}

/** Leaflet no nota cuando se oculta un panel o el menú: sin esto queda una franja sin mapa */
function AjustarTamano() {
  const map = useMap();
  useEffect(() => {
    const obs = new ResizeObserver(() => map.invalidateSize({ animate: false }));
    obs.observe(map.getContainer());
    return () => obs.disconnect();
  }, [map]);
  return null;
}

function createCameraIcon(tipo: 'municipal' | 'vecinal') {
  const color = tipo === 'municipal' ? '#3b82f6' : '#8b5cf6';
  return L.divIcon({
    html: `<div style="
      width:28px;height:28px;border-radius:50%;
      background:${color};border:3px solid white;
      box-shadow:0 2px 6px rgba(0,0,0,.35);
      display:flex;align-items:center;justify-content:center;
    ">
      <svg width="14" height="14" viewBox="0 0 24 24" fill="white" xmlns="http://www.w3.org/2000/svg">
        <path d="M15 10l4.553-2.277A1 1 0 0121 8.72v6.56a1 1 0 01-1.447.898L15 14M3 8a2 2 0 012-2h10a2 2 0 012 2v8a2 2 0 01-2 2H5a2 2 0 01-2-2V8z"/>
      </svg>
    </div>`,
    className: '',
    iconSize:   [28, 28],
    iconAnchor: [14, 14],
    popupAnchor:[0, -18],
  });
}

function DetallePunto({ inc }: { inc: Incidencia }) {
  const router = useRouter();
  const { data: areas } = useAreas();
  const area = areas?.find((a) => a.id === inc.areaId)?.nombre;
  const style = getMarkerStyle(inc.situacion?.descripcion);
  return (
    <div style={{ fontFamily: 'inherit', fontSize: 13 }}>
      {/* Código */}
      <p style={{ fontWeight: 700, color: '#1f2937', marginBottom: 4 }}>
        {inc.codigoIncidencia || `#${inc.id}`}
      </p>

      {/* Tipo */}
      <p style={{ color: '#374151', fontWeight: 600, marginBottom: 6 }}>
        {inc.tipoCaso?.descripcion || 'Sin tipo'}
      </p>

      {/* Detalles */}
      {area && (
        <p style={{ fontSize: 11, color: '#6b7280', marginBottom: 3 }}>
          Área: {area}
        </p>
      )}
      {inc.unidad?.descripcion && (
        <p style={{ fontSize: 11, color: '#6b7280', marginBottom: 3 }}>
          Unidad: {inc.unidad.descripcion}
        </p>
      )}
      {inc.direccion && (
        <p style={{ fontSize: 11, color: '#6b7280', marginBottom: 3 }}>
          📍 {inc.direccion}
        </p>
      )}
      {inc.registradoEn && (
        <p style={{ fontSize: 11, color: '#9ca3af', marginBottom: 8 }}>
          {formatDate(inc.registradoEn, 'dd/MM/yy HH:mm')}
        </p>
      )}

      {/* Estado chip */}
      <div style={{ marginBottom: 10 }}>
        <span style={{
          display: 'inline-block',
          padding: '2px 8px',
          borderRadius: 9999,
          fontSize: 11,
          fontWeight: 600,
          background: style.color + '20',
          color: style.color,
          border: `1px solid ${style.color}40`,
        }}>
          {inc.situacion?.descripcion || 'Sin estado'}
        </span>
      </div>

      {/* Botón Ver */}
      <button
        onClick={() => router.push(`/incidencias/${inc.id}`)}
        style={{
          display: 'block', width: '100%', padding: '6px 0',
          background: '#16a34a', color: 'white', border: 'none',
          borderRadius: 6, fontSize: 12, fontWeight: 600, cursor: 'pointer',
        }}
      >
        Ver detalle →
      </button>
    </div>
  );
}

/** Con más puntos que estos, el mapa los dibuja en una sola imagen: miles de iconos lo trabarían */
const MAX_ICONOS = 1000;

const puntoDe = (inc: Incidencia): [number, number] | null =>
  (Number(inc.latitud) && Number(inc.longitud) ? [Number(inc.latitud), Number(inc.longitud)] : null);

const PuntosIncidencias = memo(function PuntosIncidencias({ incidencias }: { incidencias: Incidencia[] }) {
  if (incidencias.length > MAX_ICONOS) return <PuntosDibujados incidencias={incidencias} />;
  return incidencias.map((inc) => {
    const punto = puntoDe(inc);
    return punto && (
      <Marker key={inc.id} position={punto} icon={createMarkerIcon(getMarkerStyle(inc.situacion?.descripcion))}>
        <Popup maxWidth={240}><DetallePunto inc={inc} /></Popup>
      </Marker>
    );
  });
});

function PuntosDibujados({ incidencias }: { incidencias: Incidencia[] }) {
  const map = useMap();
  const [elegida, setElegida] = useState<Incidencia | null>(null);

  useEffect(() => {
    // Si llega una incidencia nueva, el detalle que se está leyendo no se cierra
    setElegida((e) => (e && incidencias.find((i) => i.id === e.id)) ?? null);
    const renderer = L.canvas({ padding: 0.3 });
    const capa = L.layerGroup();
    for (const inc of incidencias) {
      const punto = puntoDe(inc);
      if (!punto) continue;
      const { color, size } = getMarkerStyle(inc.situacion?.descripcion);
      L.circleMarker(punto, { renderer, radius: size / 2, color: 'white', weight: 2, fillColor: color, fillOpacity: 1 })
        .on('click', () => setElegida(inc))
        .addTo(capa);
    }
    capa.addTo(map);
    return () => { capa.remove(); renderer.remove(); };
  }, [incidencias, map]);

  return elegida && (
    <Popup key={elegida.id} position={puntoDe(elegida)!} maxWidth={240} eventHandlers={{ remove: () => setElegida(null) }}>
      <DetallePunto inc={elegida} />
    </Popup>
  );
}

interface Props {
  incidencias: Incidencia[];
  center?: [number, number];
  zoom?: number;
  camaras?: CamaraCercana[];
  radioMetros?: number;
  /** Marcadores de otras capas */
  children?: React.ReactNode;
}

// San Juan de Lurigancho — igual que SGDH-FRONT
const DEFAULT_CENTER: [number, number] = [-11.9699, -76.998];

export default function MapView({ incidencias, center, zoom = 13, camaras, radioMetros, children }: Props) {
  return (
    <MapContainer
      center={center || DEFAULT_CENTER}
      zoom={zoom}
      style={{ height: '100%', width: '100%' }}
      minZoom={11}
      maxZoom={18}
      zoomControl={false}
    >
      <ZoomControl position="bottomright" />
      <AjustarTamano />
      <TileLayer
        attribution='&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors'
        url="https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png"
      />
      {center && <SetView center={center} zoom={zoom} />}

      {/* Círculo de radio de búsqueda de cámaras */}
      {center && radioMetros && (
        <Circle
          center={center}
          radius={radioMetros}
          pathOptions={{ color: '#3b82f6', fillColor: '#3b82f6', fillOpacity: 0.06, weight: 1.5, dashArray: '6 4' }}
        />
      )}

      {/* Marcadores de cámaras cercanas */}
      {(camaras ?? []).map((cam) => (
        <Marker
          key={cam.id}
          position={[cam.latitude, cam.longitude]}
          icon={createCameraIcon(cam.tipo)}
        >
          <Popup maxWidth={220}>
            <div style={{ fontFamily: 'inherit', fontSize: 13 }}>
              <p style={{ fontWeight: 700, color: '#1f2937', marginBottom: 4 }}>
                {cam.tipo === 'municipal' ? 'Cámara Municipal' : 'Cámara Vecinal'}
              </p>
              {cam.nombre && (
                <p style={{ color: '#374151', fontWeight: 600, marginBottom: 4 }}>{cam.nombre}</p>
              )}
              <p style={{ fontSize: 11, color: '#6b7280', marginBottom: 3 }}>📍 {cam.direccion}</p>
              {cam.tipoCamara && (
                <p style={{ fontSize: 11, color: '#6b7280', marginBottom: 3 }}>Tipo: {cam.tipoCamara}</p>
              )}
              {cam.marca && (
                <p style={{ fontSize: 11, color: '#6b7280', marginBottom: 3 }}>Marca: {cam.marca}</p>
              )}
              <p style={{ fontSize: 11, color: '#9ca3af' }}>{cam.distanciaM.toFixed(0)} m de distancia</p>
            </div>
          </Popup>
        </Marker>
      ))}

      <PuntosIncidencias incidencias={incidencias} />
      {children}
    </MapContainer>
  );
}
