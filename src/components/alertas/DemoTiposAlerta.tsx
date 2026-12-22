'use client';

/**
 * DEMOSTRACIÓN — DATOS SIMULADOS.
 * Cómo se vería Alertas SJL con la app Vecino Seguro 2.0, donde el vecino elige
 * qué reporta: Emergencias, Urgencias u Otros reportes, y dentro de cada uno un tipo
 * concreto. El botón SOS (pánico) es un tipo de Emergencia, el más urgente.
 * Cada categoría tiene operadores designados.
 * La categoría y el tipo se derivan del id de la alerta; los operadores son inventados.
 * Para quitar la demo: borrar este archivo y las líneas marcadas DEMO-TIPOS
 * en app/(dashboard)/alertas-sjl/page.tsx.
 */

import {
  Siren, ShieldAlert, AlertTriangle, Leaf, LayoutGrid,
  VenetianMask, Bandage, CarFront, Flame, Ambulance, UserSearch,
  Wine, Volume2, Glasses, Swords, CircleParking, Dog,
  ShoppingCart, Construction, Trash2, UtilityPole, Droplets, LightbulbOff,
  type LucideIcon,
} from 'lucide-react';
import { cn } from '@/lib/utils';

export type TipoDemo = 'emergencia' | 'incidente' | 'otros';
export type FiltroTipoDemo = TipoDemo | 'todos';

interface Subtipo { id: string; label: string; icono: LucideIcon }

export const TIPOS_DEMO: Record<TipoDemo, {
  label: string;
  descripcion: string;
  icono: LucideIcon;
  color: { borde: string; fondo: string; texto: string; badge: string; activo: string; chip: string };
  subtipos: Subtipo[];
  operadores: { nombre: string; enTurno: boolean }[];
}> = {
  emergencia: {
    label: 'Emergencias',
    descripcion: 'Riesgo inmediato para la vida, incluye el botón SOS',
    icono: ShieldAlert,
    color: {
      borde: 'border-red-200 dark:border-red-900', fondo: 'bg-red-50 dark:bg-red-950/30', texto: 'text-red-600 dark:text-red-400',
      badge: 'bg-red-100 text-red-700 dark:bg-red-900/40 dark:text-red-300', activo: 'ring-2 ring-red-500 border-red-400', chip: 'bg-red-600 border-red-600 text-white',
    },
    subtipos: [
      { id: 'sos',         label: 'SOS (botón de pánico)',   icono: Siren },
      { id: 'robo',        label: 'Robo',                    icono: VenetianMask },
      { id: 'agresion',    label: 'Agresión con heridos',    icono: Bandage },
      { id: 'accidente',   label: 'Accidente de tránsito',   icono: CarFront },
      { id: 'incendio',    label: 'Incendio',                icono: Flame },
      { id: 'medica',      label: 'Emergencia médica',       icono: Ambulance },
      { id: 'desaparecida', label: 'Persona desaparecida',   icono: UserSearch },
    ],
    operadores: [
      { nombre: 'Carla Medina', enTurno: true },
      { nombre: 'Jorge Paredes', enTurno: true },
      { nombre: 'Rosa Torres', enTurno: true },
      { nombre: 'Lucía Vargas', enTurno: false },
    ],
  },
  incidente: {
    label: 'Urgencias',
    descripcion: 'Requiere atención pronta, sin riesgo para la vida',
    icono: AlertTriangle,
    color: {
      borde: 'border-orange-200 dark:border-orange-900', fondo: 'bg-orange-50 dark:bg-orange-950/30', texto: 'text-orange-600 dark:text-orange-400',
      badge: 'bg-orange-100 text-orange-700 dark:bg-orange-900/40 dark:text-orange-300', activo: 'ring-2 ring-orange-500 border-orange-400', chip: 'bg-orange-500 border-orange-500 text-white',
    },
    subtipos: [
      { id: 'alcohol',      label: 'Consumo de alcohol o drogas', icono: Wine },
      { id: 'ruidos',       label: 'Ruidos molestos',             icono: Volume2 },
      { id: 'sospechosa',   label: 'Persona sospechosa',          icono: Glasses },
      { id: 'pelea',        label: 'Pelea callejera',             icono: Swords },
      { id: 'estacionamiento', label: 'Estacionamiento indebido', icono: CircleParking },
      { id: 'animal',       label: 'Animal suelto o agresivo',    icono: Dog },
    ],
    operadores: [
      { nombre: 'Pedro Salazar', enTurno: true },
      { nombre: 'Ana Quispe', enTurno: true },
    ],
  },
  otros: {
    label: 'Otros reportes',
    descripcion: 'Problemas de la vía pública y servicios',
    icono: Leaf,
    color: {
      borde: 'border-green-200 dark:border-green-900', fondo: 'bg-green-50 dark:bg-green-950/30', texto: 'text-green-700 dark:text-green-400',
      badge: 'bg-green-100 text-green-700 dark:bg-green-900/40 dark:text-green-300', activo: 'ring-2 ring-green-600 border-green-500', chip: 'bg-green-600 border-green-600 text-white',
    },
    subtipos: [
      { id: 'ambulatorio', label: 'Comercio ambulatorio',          icono: ShoppingCart },
      { id: 'obstruida',   label: 'Vereda o pista obstruida',      icono: Construction },
      { id: 'basura',      label: 'Basura o quema de basura',      icono: Trash2 },
      { id: 'poste',       label: 'Poste, cable o árbol caído',    icono: UtilityPole },
      { id: 'agua',        label: 'Fuga de agua',                  icono: Droplets },
      { id: 'alumbrado',   label: 'Alumbrado público apagado',     icono: LightbulbOff },
    ],
    operadores: [
      { nombre: 'Luis Huamán', enTurno: true },
    ],
  },
};

const ORDEN: TipoDemo[] = ['emergencia', 'incidente', 'otros'];

/** Categoría simulada, fija por alerta: 50 % emergencia (la mitad SOS), 30 % incidente, 20 % otros. */
export function tipoDemoDeAlerta(id: number): TipoDemo {
  const r = id % 10;
  return r < 5 ? 'emergencia' : r < 8 ? 'incidente' : 'otros';
}
export function esSosDemo(id: number) {
  return id % 10 < 2 || id % 10 === 4;
}
/** Tipo concreto simulado dentro de la categoría. */
export function subtipoDemoDeAlerta(id: number): Subtipo {
  const t = tipoDemoDeAlerta(id);
  const subs = TIPOS_DEMO[t].subtipos;
  if (t === 'emergencia') {
    if (esSosDemo(id)) return subs[0];
    const resto = subs.slice(1);
    return resto[(id * 7) % resto.length];
  }
  return subs[(id * 7) % subs.length];
}

/** Celda de la tabla: solo qué pasó (el color indica la categoría). */
export function TipoAlertaDemoBadge({ id }: { id: number }) {
  const t = TIPOS_DEMO[tipoDemoDeAlerta(id)];
  const sub = subtipoDemoDeAlerta(id);
  const Icono = sub.icono;
  if (sub.id === 'sos') {
    return (
      <span className="inline-flex items-center gap-1 rounded-md bg-rose-600 px-1.5 py-0.5 text-xs font-bold text-white whitespace-nowrap">
        <Icono className="h-3.5 w-3.5" /> SOS
      </span>
    );
  }
  return (
    <span className={cn('inline-flex items-center gap-1.5 text-sm font-medium whitespace-nowrap', t.color.texto)} title={t.label}>
      <Icono className="h-4 w-4" /> {sub.label}
    </span>
  );
}

export function DemoPanelTiposAlerta({
  ids, filtro, onFiltro, subtipo, onSubtipo,
}: {
  /** ids de las alertas visibles (para contar) */
  ids: number[];
  filtro: FiltroTipoDemo;
  onFiltro: (f: FiltroTipoDemo) => void;
  subtipo: string | null;
  onSubtipo: (s: string | null) => void;
}) {
  const cuenta = (t: TipoDemo) => ids.filter((id) => tipoDemoDeAlerta(id) === t).length;
  const nSos = ids.filter((id) => subtipoDemoDeAlerta(id).id === 'sos').length;
  const elegir = (f: FiltroTipoDemo) => { onFiltro(f); onSubtipo(null); };

  return (
    <div className="space-y-3">
      <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-3">
        {/* Todas */}
        <button
          onClick={() => elegir('todos')}
          className={cn(
            'text-left rounded-xl border bg-white dark:bg-gray-900 p-4 shadow-sm transition-all hover:shadow-md',
            filtro === 'todos' ? 'ring-2 ring-gray-800 dark:ring-gray-200 border-gray-500' : 'border-gray-200 dark:border-gray-700',
          )}
        >
          <div className="flex items-center justify-between">
            <span className="flex items-center gap-2 font-semibold text-gray-800 dark:text-gray-100">
              <LayoutGrid className="h-4 w-4" /> Todas
            </span>
            <span className="text-2xl font-bold text-gray-800 dark:text-gray-100">{ids.length}</span>
          </div>
          <p className="mt-1 text-xs text-gray-500 dark:text-gray-400">Vista de supervisión</p>
        </button>

        {ORDEN.map((k) => {
          const t = TIPOS_DEMO[k];
          const Icono = t.icono;
          const activo = filtro === k;
          const n = cuenta(k);
          return (
            <button
              key={k}
              onClick={() => elegir(activo ? 'todos' : k)}
              className={cn(
                'relative text-left rounded-xl border p-4 shadow-sm transition-all hover:shadow-md',
                t.color.fondo, activo ? t.color.activo : t.color.borde,
              )}
            >
              {k === 'emergencia' && nSos > 0 && (
                <span className="absolute -top-2 right-3 inline-flex items-center gap-1 rounded-full bg-rose-600 px-2 py-0.5 text-[11px] font-bold text-white shadow">
                  <span className="relative flex h-2 w-2">
                    <span className="absolute inline-flex h-full w-full rounded-full bg-white opacity-70 animate-ping" />
                    <span className="relative inline-flex h-2 w-2 rounded-full bg-white" />
                  </span>
                  {nSos} SOS
                </span>
              )}
              <div className="flex items-center justify-between">
                <span className={cn('flex items-center gap-2 font-semibold', t.color.texto)}>
                  <Icono className="h-4 w-4" /> {t.label}
                </span>
                <span className={cn('text-2xl font-bold', t.color.texto)}>{n}</span>
              </div>
              <p className="mt-1 text-xs text-gray-600 dark:text-gray-300">{t.descripcion}</p>

            </button>
          );
        })}
      </div>

      {/* Tipos dentro de la categoría elegida */}
      {filtro !== 'todos' && (
        <div className="flex flex-wrap items-center gap-1.5">
          <span className="text-xs font-medium text-gray-500 dark:text-gray-400 mr-1">Tipo:</span>
          <button onClick={() => onSubtipo(null)}
            className={cn('px-2.5 py-1 rounded-full text-xs font-medium border transition-colors',
              subtipo === null ? TIPOS_DEMO[filtro].color.chip : 'border-gray-300 dark:border-gray-600 text-gray-600 dark:text-gray-300 hover:bg-gray-50 dark:hover:bg-gray-800')}>
            Todos
          </button>
          {TIPOS_DEMO[filtro].subtipos.map((s) => {
            const n = ids.filter((id) => tipoDemoDeAlerta(id) === filtro && subtipoDemoDeAlerta(id).id === s.id).length;
            const Icono = s.icono;
            return (
              <button key={s.id} onClick={() => onSubtipo(subtipo === s.id ? null : s.id)}
                className={cn('inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-xs font-medium border transition-colors',
                  subtipo === s.id ? TIPOS_DEMO[filtro].color.chip : 'border-gray-300 dark:border-gray-600 text-gray-600 dark:text-gray-300 hover:bg-gray-50 dark:hover:bg-gray-800')}>
                <Icono className="h-3.5 w-3.5" /> {s.label}
                <span className="opacity-70">({n})</span>
              </button>
            );
          })}
        </div>
      )}
    </div>
  );
}
