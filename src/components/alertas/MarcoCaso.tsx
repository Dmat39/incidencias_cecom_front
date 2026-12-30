'use client';

import { useState, type ReactNode } from 'react';
import { useCalle } from '@/hooks/useCalle';
import { sinDireccion } from '@/lib/direccion';
import { Check, Clock, Copy, MapPin, Phone, User, X, type LucideIcon } from 'lucide-react';
import toast from 'react-hot-toast';
import { cn } from '@/lib/utils';
import OrigenBadge from './OrigenBadge';

export function formatFecha(iso: string | null) {
  if (!iso) return '—';
  return new Date(iso).toLocaleString('es-PE', { timeZone: 'America/Lima', dateStyle: 'short', timeStyle: 'short' });
}

/** "hace 5 min": lo primero que se quiere saber de un caso. */
function hace(iso: string) {
  const min = Math.max(0, Math.floor((Date.now() - new Date(iso).getTime()) / 60_000));
  if (min < 1) return 'ahora mismo';
  if (min < 60) return `hace ${min} min`;
  const horas = Math.floor(min / 60);
  if (horas < 24) return `hace ${horas} h`;
  const dias = Math.floor(horas / 24);
  return dias === 1 ? 'hace 1 día' : `hace ${dias} días`;
}

export function PhoneDisplay({ phone }: { phone: string }) {
  const [copied, setCopied] = useState(false);

  function handleCopy(e: React.MouseEvent) {
    e.preventDefault();
    e.stopPropagation();
    navigator.clipboard.writeText(phone).then(() => {
      setCopied(true);
      toast.success('Número copiado');
      setTimeout(() => setCopied(false), 2000);
    });
  }

  return (
    <span className="inline-flex items-center gap-1.5">
      <span className="text-lg font-bold tabular-nums text-green-600 dark:text-green-400">{phone}</span>
      <button
        onClick={handleCopy}
        title="Copiar número"
        className="text-gray-400 hover:text-gray-600 dark:hover:text-gray-300 transition-colors"
      >
        {copied ? <Check className="h-3.5 w-3.5 text-green-500" /> : <Copy className="h-3.5 w-3.5" />}
      </button>
    </span>
  );
}

interface MarcoProps {
  icono: LucideIcon;
  color: { fondo: string; texto: string };
  titulo: string;
  detalle: string;
  estado: ReactNode;
  aviso?: ReactNode;
  /** Qué pasó: foto o mapa y descripción */
  izquierda: ReactNode;
  /** Quién y dónde */
  derecha: ReactNode;
  /** Segundo paso, a solas: mientras se ve, el caso se oculta sin perder lo escrito */
  formulario?: ReactNode;
  enFormulario?: boolean;
  /** Botones, siempre a la vista */
  pie?: ReactNode;
  onClose: () => void;
}

/** Ventana de un caso, sea SOS o reporte: se entiende sin bajar la pantalla. */
export default function MarcoCaso({ icono: Icono, color, titulo, detalle, estado, aviso, izquierda, derecha, formulario, enFormulario = false, pie, onClose }: MarcoProps) {
  return (
    <div className="fixed inset-0 z-50 flex items-end justify-center bg-black/60 p-2 sm:items-center sm:p-4" role="dialog" aria-modal="true" aria-label={titulo}>
      <div className={cn('flex max-h-[94vh] w-full flex-col overflow-hidden rounded-2xl bg-white shadow-2xl dark:bg-gray-900', enFormulario ? 'max-w-2xl' : 'max-w-5xl')}>
        <header className={cn('flex items-center gap-3 border-b border-gray-200 px-5 py-3 dark:border-gray-700', color.fondo)}>
          <Icono className={cn('h-7 w-7 shrink-0', color.texto)} />
          <div className="min-w-0 flex-1">
            <h2 className="truncate text-lg font-bold leading-tight text-gray-900 dark:text-gray-50">{titulo}</h2>
            <p className="truncate text-xs text-gray-600 dark:text-gray-300">{detalle}</p>
          </div>
          {estado}
          <button onClick={onClose} aria-label="Cerrar" className="rounded-lg p-1.5 text-gray-500 transition-colors hover:bg-black/10 dark:text-gray-300 dark:hover:bg-white/10">
            <X className="h-5 w-5" />
          </button>
        </header>

        {aviso && <div className="space-y-2 px-6 pt-5 empty:hidden">{aviso}</div>}
        <div className="min-h-0 flex-1 overflow-y-auto p-6">
          <div className={cn('grid gap-8 lg:grid-cols-[1.25fr_1fr]', enFormulario && 'hidden')}>
            <div className="min-w-0 space-y-5">{izquierda}</div>
            <div className="min-w-0 space-y-6">{derecha}</div>
          </div>
          {formulario && <div className={cn(!enFormulario && 'hidden')}>{formulario}</div>}
        </div>

        {pie && <footer className="flex flex-wrap items-center gap-2 border-t border-gray-200 bg-white px-6 py-4 dark:border-gray-700 dark:bg-gray-900">{pie}</footer>}
      </div>
    </div>
  );
}

function Dato({ icono: Icono, titulo, children }: { icono: LucideIcon; titulo: string; children: ReactNode }) {
  return (
    <div className="flex items-start gap-3">
      <Icono className="mt-0.5 h-4 w-4 shrink-0 text-gray-400" />
      <div className="min-w-0 flex-1 break-words">
        <p className="mb-0.5 text-xs font-medium text-gray-500 dark:text-gray-400">{titulo}</p>
        {children}
      </div>
    </div>
  );
}

interface DatosProps {
  nombre: string;
  dni?: string | null;
  telefono?: string | null;
  /** Área del trabajador; sin valor es un vecino */
  area?: string;
  fecha: string | null;
  /** Si pasó antes de enviarlo */
  ocurrido?: string | null;
  direccion?: string | null;
  jurisdiccion?: string | null;
  /** De dónde se envió; sin él, llegó sin ubicación */
  punto: { lat: number; lng: number } | null;
  /** Quién lo atendió y por qué se cerró */
  notas?: ReactNode;
}

/** Quién, cuándo y dónde. */
export function DatosCaso({ nombre, dni, telefono, area, fecha, ocurrido, direccion, jurisdiccion, punto, notas }: DatosProps) {
  const soloPunto = sinDireccion(direccion);
  const calle = useCalle(punto, soloPunto);
  const lugar = !soloPunto ? direccion : !punto ? 'Llegó sin ubicación'
    : calle.data ? `Cerca de ${calle.data}` : calle.isFetching ? 'Buscando la calle…' : 'Solo se tiene el punto del mapa';
  const tenue = 'text-xs text-gray-500 dark:text-gray-400';
  return (
    <div className="space-y-5 text-sm text-gray-800 dark:text-gray-100">
      <Dato icono={User} titulo="Quién reporta">
        <p className="flex flex-wrap items-center gap-x-2 gap-y-0.5 font-semibold">{nombre}<OrigenBadge area={area} /></p>
        {dni && <p className={tenue}>DNI {dni}</p>}
      </Dato>
      {telefono && <Dato icono={Phone} titulo="Teléfono"><PhoneDisplay phone={telefono} /></Dato>}
      {fecha && (
        <Dato icono={Clock} titulo="Cuándo lo envió">
          <p><strong className="font-semibold">{hace(fecha)}</strong> <span className={tenue}>{formatFecha(fecha)}</span></p>
          {ocurrido && <p className={tenue}>Ocurrió {formatFecha(ocurrido)}</p>}
        </Dato>
      )}
      <Dato icono={MapPin} titulo="Dónde es">
        <p className="font-semibold">{lugar}</p>
        <p className={tenue}>
          {jurisdiccion && `Jurisdicción ${jurisdiccion}`}
          {jurisdiccion && punto && ' · '}
          {punto && <a href={`https://www.google.com/maps?q=${punto.lat},${punto.lng}`} target="_blank" rel="noopener noreferrer" className="font-semibold text-blue-600 hover:underline dark:text-blue-400">Ver en Google Maps</a>}
        </p>
      </Dato>
      {notas && <div className="space-y-1 text-gray-600 empty:hidden dark:text-gray-300">{notas}</div>}
    </div>
  );
}

const TONOS = {
  verde: 'bg-green-600 hover:bg-green-700 text-white',
  azul: 'border border-blue-300 text-blue-700 hover:bg-blue-50 dark:border-blue-700 dark:text-blue-300 dark:hover:bg-blue-900/20',
  neutro: 'border border-gray-300 text-gray-700 hover:bg-gray-100 dark:border-gray-600 dark:text-gray-200 dark:hover:bg-gray-800',
  discreto: 'text-gray-600 hover:bg-gray-100 dark:text-gray-300 dark:hover:bg-gray-800',
  rojo: 'text-red-600 hover:bg-red-50 dark:text-red-400 dark:hover:bg-red-900/20',
} as const;

export function BotonCaso({ icono: Icono, tono = 'neutro', disabled, onClick, children }: {
  icono: LucideIcon; tono?: keyof typeof TONOS; disabled?: boolean; onClick: () => void; children: ReactNode;
}) {
  return (
    <button disabled={disabled} onClick={onClick} className={cn('flex items-center gap-1.5 rounded-lg px-3 py-2 text-sm font-semibold transition-colors disabled:opacity-50', TONOS[tono])}>
      <Icono className="h-4 w-4" /> {children}
    </button>
  );
}
