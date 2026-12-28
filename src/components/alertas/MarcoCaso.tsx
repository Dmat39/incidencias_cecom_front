'use client';

import { useState, type ReactNode } from 'react';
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
      <span className="text-green-600 dark:text-green-400 font-semibold">{phone}</span>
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
  /** Quién, dónde y qué hacer */
  derecha: ReactNode;
  /** Botones, siempre a la vista */
  pie?: ReactNode;
  onClose: () => void;
}

/** Ventana de un caso, sea SOS o reporte: se entiende sin bajar la pantalla. */
export default function MarcoCaso({ icono: Icono, color, titulo, detalle, estado, aviso, izquierda, derecha, pie, onClose }: MarcoProps) {
  return (
    <div className="fixed inset-0 z-50 flex items-end justify-center bg-black/60 p-2 sm:items-center sm:p-4" role="dialog" aria-modal="true" aria-label={titulo}>
      <div className="flex max-h-[94vh] w-full max-w-5xl flex-col overflow-hidden rounded-2xl bg-white shadow-2xl dark:bg-gray-900">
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

        <div className="min-h-0 flex-1 space-y-4 overflow-y-auto p-5">
          {aviso}
          <div className="grid gap-5 lg:grid-cols-2">
            <div className="min-w-0 space-y-4">{izquierda}</div>
            <div className="min-w-0 space-y-4">{derecha}</div>
          </div>
        </div>

        {pie && <footer className="flex flex-wrap items-center gap-2 border-t border-gray-200 bg-gray-50 px-5 py-3 dark:border-gray-700 dark:bg-gray-950/40">{pie}</footer>}
      </div>
    </div>
  );
}

function Dato({ icono: Icono, children }: { icono: LucideIcon; children: ReactNode }) {
  return (
    <div className="flex items-start gap-3">
      <Icono className="mt-0.5 h-4 w-4 shrink-0 text-gray-400" />
      <div className="min-w-0 flex-1 break-words">{children}</div>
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
  mapa: string | null;
  /** Quién lo atendió y por qué se cerró */
  notas?: ReactNode;
}

/** Quién, cuándo y dónde. */
export function DatosCaso({ nombre, dni, telefono, area, fecha, ocurrido, direccion, jurisdiccion, mapa, notas }: DatosProps) {
  const tenue = 'text-xs text-gray-500 dark:text-gray-400';
  return (
    <div className="space-y-3 rounded-xl bg-gray-50 p-4 text-sm text-gray-800 dark:bg-gray-800 dark:text-gray-100">
      <Dato icono={User}>
        <p className="font-semibold">{nombre}<OrigenBadge area={area} /></p>
        {dni && <p className={tenue}>DNI {dni}</p>}
      </Dato>
      {telefono && <Dato icono={Phone}><PhoneDisplay phone={telefono} /></Dato>}
      {fecha && (
        <Dato icono={Clock}>
          <p><strong className="font-semibold">{hace(fecha)}</strong> <span className={tenue}>{formatFecha(fecha)}</span></p>
          {ocurrido && <p className={tenue}>Ocurrió {formatFecha(ocurrido)}</p>}
        </Dato>
      )}
      <Dato icono={MapPin}>
        <p>{direccion || 'Ubicación por GPS'}</p>
        <p className={tenue}>
          {jurisdiccion}
          {jurisdiccion && mapa && ' · '}
          {mapa && <a href={mapa} target="_blank" rel="noopener noreferrer" className="font-semibold text-blue-600 hover:underline dark:text-blue-400">Ver en Google Maps</a>}
        </p>
      </Dato>
      {notas}
    </div>
  );
}

const TONOS = {
  verde: 'bg-green-600 hover:bg-green-700 text-white',
  azul: 'bg-blue-600 hover:bg-blue-700 text-white',
  neutro: 'border border-gray-300 text-gray-700 hover:bg-gray-100 dark:border-gray-600 dark:text-gray-200 dark:hover:bg-gray-800',
  rojo: 'border border-red-300 text-red-600 hover:bg-red-50 dark:border-red-800 dark:text-red-400 dark:hover:bg-red-900/20',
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
