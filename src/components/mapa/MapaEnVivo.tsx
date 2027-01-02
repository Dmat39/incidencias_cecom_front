'use client';

import L from 'leaflet';
import { Marker, Popup } from 'react-leaflet';
import MapView, { createMarkerIcon } from './MapView';
import type { Incidencia } from '@/types';

/** Un caso de la app: por validar o enviado a una subgerencia. */
export interface PuntoCaso {
  clave: string;
  lat: number;
  lng: number;
  color: string;
  titulo: string;
  estado: string;
  /** Quién reporta o quién lo recibió */
  quien: string;
  area?: string;
  detalle?: string;
  fecha: string;
  abrir: () => void;
}

const ICONO_SUBGERENCIA = L.divIcon({
  html: `<div style="width:24px;height:24px;border-radius:6px;background:#0d9488;border:2.5px solid white;box-shadow:0 2px 6px rgba(0,0,0,.35);display:flex;align-items:center;justify-content:center;">
      <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="white" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round"><path d="M6 22V4a2 2 0 0 1 2-2h8a2 2 0 0 1 2 2v18M4 22h16M10 7h.01M14 7h.01M10 12h.01M14 12h.01M10 17h4"/></svg>
    </div>`,
  className: '',
  iconSize: [24, 24],
  iconAnchor: [12, 12],
  popupAnchor: [0, -16],
});

function Puntos({ puntos, icono, accion }: { puntos: PuntoCaso[]; icono: (p: PuntoCaso) => L.DivIcon; accion: string }) {
  return puntos.map((p) => (
    <Marker key={p.clave} position={[p.lat, p.lng]} icon={icono(p)} zIndexOffset={1000}>
      <Popup maxWidth={240}>
        <div style={{ fontFamily: 'inherit', fontSize: 13 }}>
          <p style={{ fontWeight: 700, color: p.color, marginBottom: 4 }}>{p.titulo} · {p.estado}</p>
          <p style={{ color: '#374151', fontWeight: 600, marginBottom: 4 }}>{p.quien}</p>
          {p.area && <p style={{ fontSize: 11, color: '#6b7280', marginBottom: 3 }}>Área: {p.area}</p>}
          {p.detalle && <p style={{ fontSize: 11, color: '#6b7280', marginBottom: 3 }}>{p.detalle}</p>}
          <p style={{ fontSize: 11, color: '#9ca3af', marginBottom: 8 }}>{p.fecha}</p>
          <button
            onClick={p.abrir}
            style={{
              display: 'block', width: '100%', padding: '6px 0', background: '#16a34a', color: 'white',
              border: 'none', borderRadius: 6, fontSize: 12, fontWeight: 600, cursor: 'pointer',
            }}
          >
            {accion} →
          </button>
        </div>
      </Popup>
    </Marker>
  ));
}

/** Mapa único: incidencias con código y, encima, lo que está por validar y lo que tienen las subgerencias. */
export default function MapaEnVivo({ incidencias, porValidar, enSubgerencias }: { incidencias: Incidencia[]; porValidar: PuntoCaso[]; enSubgerencias: PuntoCaso[] }) {
  return (
    <MapView incidencias={incidencias}>
      <Puntos puntos={porValidar} icono={(p) => createMarkerIcon({ color: p.color, pulse: true, size: 16 })} accion="Abrir y validar" />
      <Puntos puntos={enSubgerencias} icono={() => ICONO_SUBGERENCIA} accion="Abrir caso" />
    </MapView>
  );
}
