'use client';

import { Marker, Popup } from 'react-leaflet';
import MapView, { createMarkerIcon } from './MapView';
import type { Incidencia } from '@/types';

export interface PuntoPorValidar {
  clave: string;
  lat: number;
  lng: number;
  color: string;
  titulo: string;
  quien: string;
  detalle: string;
  fecha: string;
  abrir: () => void;
}

/** Mapa único: incidencias con código y, encima, lo que aún está por validar. */
export default function MapaEnVivo({ incidencias, porValidar }: { incidencias: Incidencia[]; porValidar: PuntoPorValidar[] }) {
  return (
    <MapView incidencias={incidencias}>
      {porValidar.map((p) => (
        <Marker key={p.clave} position={[p.lat, p.lng]} icon={createMarkerIcon({ color: p.color, pulse: true, size: 16 })} zIndexOffset={1000}>
          <Popup maxWidth={240}>
            <div style={{ fontFamily: 'inherit', fontSize: 13 }}>
              <p style={{ fontWeight: 700, color: p.color, marginBottom: 4 }}>{p.titulo} · por validar</p>
              <p style={{ color: '#374151', fontWeight: 600, marginBottom: 4 }}>{p.quien}</p>
              <p style={{ fontSize: 11, color: '#6b7280', marginBottom: 3 }}>{p.detalle}</p>
              <p style={{ fontSize: 11, color: '#9ca3af', marginBottom: 8 }}>{p.fecha}</p>
              <button
                onClick={p.abrir}
                style={{
                  display: 'block', width: '100%', padding: '6px 0', background: '#16a34a', color: 'white',
                  border: 'none', borderRadius: 6, fontSize: 12, fontWeight: 600, cursor: 'pointer',
                }}
              >
                Abrir y validar →
              </button>
            </div>
          </Popup>
        </Marker>
      ))}
    </MapView>
  );
}
