'use client';

import { useState } from 'react';
import dynamic from 'next/dynamic';
import { useRouter } from 'next/navigation';
import { Calendar, CheckCircle, ExternalLink, FileCheck, FilePlus, Loader2, MapPin, Phone, ShieldAlert, User, X, XCircle } from 'lucide-react';
import toast from 'react-hot-toast';
import {
  useArchivoReporte, useCambiarEstadoReporte, useCrearIncidenciaDeReporte,
  type ArchivoReporte, type EstadoReporte, type ReporteApp,
} from '@/hooks/useReportesApp';
import { CATEGORIAS, infoSubtipo } from './categoriasReporte';
import { cn } from '@/lib/utils';

const AlertaMapView = dynamic(() => import('./AlertaMapView'), {
  ssr: false,
  loading: () => <div className="w-full h-64 bg-gray-100 dark:bg-gray-800 animate-pulse" />,
});

export const ESTADOS: Record<EstadoReporte, { label: string; punto: string; cls: string }> = {
  RECIBIDO:    { label: 'Pendiente',   punto: 'bg-red-500',     cls: 'bg-red-50 dark:bg-red-500/10 text-red-700 dark:text-red-400 border-red-200 dark:border-red-500/25' },
  EN_ATENCION: { label: 'En atención', punto: 'bg-amber-500',   cls: 'bg-amber-50 dark:bg-amber-500/10 text-amber-700 dark:text-amber-400 border-amber-200 dark:border-amber-500/25' },
  ATENDIDO:    { label: 'Atendido',    punto: 'bg-emerald-500', cls: 'bg-emerald-50 dark:bg-emerald-500/10 text-emerald-700 dark:text-emerald-400 border-emerald-200 dark:border-emerald-500/25' },
  CERRADO:     { label: 'Cerrado',     punto: 'bg-slate-400',   cls: 'bg-slate-100 dark:bg-slate-500/10 text-slate-600 dark:text-slate-300 border-slate-200 dark:border-slate-500/25' },
};

export function EstadoReporteBadge({ estado }: { estado: EstadoReporte }) {
  const e = ESTADOS[estado];
  return (
    <span className={cn('inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-xs font-semibold whitespace-nowrap border', e.cls)}>
      <span className={cn('w-1.5 h-1.5 rounded-full', e.punto)} />
      {e.label}
    </span>
  );
}

export function mensajeError(e: any, porDefecto: string) {
  const m = e?.response?.data?.message;
  return typeof m === 'string' ? m : porDefecto;
}

function Evidencia({ reporteId, archivo }: { reporteId: number; archivo: ArchivoReporte }) {
  const { url, error } = useArchivoReporte(reporteId, archivo.id);
  if (error) return <p className="text-xs text-red-600 dark:text-red-400">No se pudo abrir la evidencia</p>;
  if (!url) return <div className={cn('rounded-lg bg-gray-100 dark:bg-gray-800 animate-pulse', archivo.tipo === 'AUDIO' ? 'h-12 col-span-2' : 'h-48')} />;
  if (archivo.tipo === 'AUDIO') return <audio src={url} controls className="w-full col-span-2" />;
  if (archivo.tipo === 'VIDEO') return <video src={url} controls className="w-full h-48 rounded-lg bg-black object-contain" />;
  return (
    <a href={url} target="_blank" rel="noopener noreferrer" title="Abrir en grande">
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img src={url} alt="Foto enviada por el vecino" className="w-full h-48 rounded-lg object-cover" />
    </a>
  );
}

const BOTON = 'flex items-center gap-1.5 disabled:opacity-50 text-white text-xs font-semibold px-3 py-2 rounded-lg transition-colors';

export default function DetalleReporte({ reporte, onClose }: { reporte: ReporteApp; onClose: () => void }) {
  const router = useRouter();
  const cambiar = useCambiarEstadoReporte();
  const crear = useCrearIncidenciaDeReporte();
  const [actual, setActual] = useState(reporte);

  const categoria = CATEGORIAS[actual.categoria];
  const { label, icono: Icono } = infoSubtipo(actual.subtipo);
  const abierto = actual.estado === 'RECIBIDO' || actual.estado === 'EN_ATENCION';
  const ocupado = cambiar.isPending || crear.isPending;

  async function marcar(estado: EstadoReporte) {
    try {
      setActual(await cambiar.mutateAsync({ id: actual.id, estado }));
      toast.success(`Reporte: ${ESTADOS[estado].label.toLowerCase()}`);
    } catch (e) {
      toast.error(mensajeError(e, 'No se pudo cambiar el estado'));
    }
  }

  async function crearIncidencia() {
    try {
      const r = await crear.mutateAsync(actual.id);
      toast.success(`Incidencia ${r.codigoIncidencia} creada`);
      if (r.evidenciasFallidas) toast.error(`${r.evidenciasFallidas} evidencia(s) no se pudieron copiar`, { duration: 8000 });
      router.push(`/incidencias/${r.incidenciaId}`);
    } catch (e) {
      toast.error(mensajeError(e, 'No se pudo crear la incidencia'));
    }
  }

  return (
    <div className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-black/50 p-4" role="dialog" aria-modal="true">
      <div className="bg-white dark:bg-gray-900 rounded-2xl shadow-2xl w-full max-w-2xl max-h-[94vh] overflow-y-auto">
        <div className="flex items-center justify-between gap-3 px-5 py-4 border-b border-gray-200 dark:border-gray-700">
          <div className="flex items-center gap-2 flex-wrap">
            <span className={cn('p-1.5 rounded-lg', categoria.color.fondo)}><Icono className={cn('h-4 w-4', categoria.color.texto)} /></span>
            <span className="font-bold text-gray-800 dark:text-gray-100">{label}</span>
            <span className="text-xs text-gray-400">{categoria.label} · Reporte #{actual.id}</span>
            <EstadoReporteBadge estado={actual.estado} />
          </div>
          <button onClick={onClose} aria-label="Cerrar" className="p-1.5 hover:bg-gray-100 dark:hover:bg-gray-800 rounded-lg transition-colors">
            <X className="h-5 w-5 text-gray-500" />
          </button>
        </div>

        <div className="p-5 space-y-4">
          <p className="text-sm text-gray-800 dark:text-gray-100 whitespace-pre-wrap break-words">{actual.descripcion}</p>

          {actual.archivos.length > 0 && (
            <div className="grid grid-cols-2 gap-3">
              {actual.archivos.map((a) => <Evidencia key={a.id} reporteId={actual.id} archivo={a} />)}
            </div>
          )}

          <div className="bg-gray-50 dark:bg-gray-800 rounded-xl p-4 space-y-2.5 text-sm text-gray-600 dark:text-gray-400">
            <p className="flex items-center gap-2">
              <User className="h-4 w-4 text-gray-400" />
              <span className="font-semibold text-gray-800 dark:text-gray-100">{actual.user.nombres} {actual.user.apellidos}</span>
              <span className="text-xs text-gray-400">DNI {actual.user.dni}</span>
            </p>
            <p className="flex items-center gap-2"><Phone className="h-4 w-4 text-gray-400" />{actual.user.telefono}</p>
            <p className="flex items-center gap-2">
              <Calendar className="h-4 w-4 text-gray-400" />
              {new Date(actual.createdAt).toLocaleString('es-PE', { timeZone: 'America/Lima', dateStyle: 'short', timeStyle: 'short' })}
            </p>
            <p className="flex items-center gap-2">
              <MapPin className="h-4 w-4 text-gray-400 flex-shrink-0" />
              {[actual.direccionAprox, actual.jurisdiccion?.nombre].filter(Boolean).join(' · ') || `${actual.lat}, ${actual.lng}`}
            </p>
            {actual.operadorRef && !abierto && <p className="text-xs">Gestionado por <strong>{actual.operadorRef}</strong></p>}
            {actual.operadorRef && actual.estado === 'EN_ATENCION' && <p className="text-xs">En atención por <strong>{actual.operadorRef}</strong></p>}
          </div>

          <div className="rounded-xl overflow-hidden border border-gray-200 dark:border-gray-700 h-64">
            <AlertaMapView lat={actual.lat} lng={actual.lng} />
          </div>

          {abierto && (
            <div className="border border-gray-200 dark:border-gray-700 rounded-xl p-3 flex flex-wrap gap-2">
              {actual.estado === 'RECIBIDO' && (
                <button disabled={ocupado} onClick={() => marcar('EN_ATENCION')} className={cn(BOTON, 'bg-yellow-500 hover:bg-yellow-600')}>
                  <ShieldAlert className="h-3.5 w-3.5" /> Atender
                </button>
              )}
              <button disabled={ocupado} onClick={() => marcar('ATENDIDO')} className={cn(BOTON, 'bg-green-600 hover:bg-green-700')}>
                <CheckCircle className="h-3.5 w-3.5" /> Marcar atendido
              </button>
              <button disabled={ocupado} onClick={() => marcar('CERRADO')} className={cn(BOTON, 'bg-gray-500 hover:bg-gray-600')}>
                <XCircle className="h-3.5 w-3.5" /> Cerrar sin atención
              </button>
            </div>
          )}

          <div className="flex gap-3">
            {actual.incidenciaCecom ? (
              <button
                onClick={() => router.push(`/incidencias/${actual.incidenciaCecom!.id}`)}
                className="flex-1 flex items-center justify-center gap-2 bg-green-50 dark:bg-green-900/20 border border-green-200 dark:border-green-800 text-green-700 dark:text-green-400 font-semibold text-sm py-2.5 rounded-xl"
              >
                <FileCheck className="h-4 w-4" /> Ver incidencia {actual.incidenciaCecom.codigoIncidencia}
              </button>
            ) : (
              <button
                disabled={ocupado}
                onClick={crearIncidencia}
                className="flex-1 flex items-center justify-center gap-2 bg-blue-600 hover:bg-blue-700 disabled:opacity-50 text-white font-semibold text-sm py-2.5 rounded-xl transition-colors"
              >
                {crear.isPending ? <Loader2 className="h-4 w-4 animate-spin" /> : <FilePlus className="h-4 w-4" />} Crear incidencia
              </button>
            )}
            <a
              href={`https://www.google.com/maps?q=${actual.lat},${actual.lng}`}
              target="_blank"
              rel="noopener noreferrer"
              className="flex-1 flex items-center justify-center gap-2 border border-gray-300 dark:border-gray-600 text-gray-700 dark:text-gray-300 hover:bg-gray-50 dark:hover:bg-gray-800 font-semibold text-sm py-2.5 rounded-xl transition-colors"
            >
              <ExternalLink className="h-4 w-4" /> Ver en Google Maps
            </a>
          </div>
        </div>
      </div>
    </div>
  );
}
