'use client';

import { useState } from 'react';
import { ChevronLeft, ChevronRight, FileCheck, LayoutGrid, Mic, Paperclip, Smartphone } from 'lucide-react';
import { useQueryClient } from '@tanstack/react-query';
import BarraHerramientas from '@/components/layout/BarraHerramientas';
import { Skeleton } from '@/components/ui/skeleton';
import { useSocket } from '@/hooks/useSocket';
import { useReportesApp, type CategoriaReporte, type EstadoReporte, type ReporteApp } from '@/hooks/useReportesApp';
import { cn } from '@/lib/utils';
import { CATEGORIAS, ORDEN_CATEGORIAS, infoSubtipo } from './categoriasReporte';
import DetalleReporte, { ESTADOS, EstadoReporteBadge } from './DetalleReporte';

const COLUMNAS = ['N°', 'Fecha / Hora', 'Reporte', 'Vecino', 'Descripción', 'Jurisdicción', 'Estado', 'Incidencia'];
const hoyLima = () => new Date().toLocaleDateString('sv-SE', { timeZone: 'America/Lima' });

/** Reportes que los vecinos envían desde la app (no incluye el botón SOS). */
export default function ReportesVecinos() {
  const qc = useQueryClient();
  const [page, setPage] = useState(1);
  const [fecha, setFecha] = useState('');
  const [estado, setEstado] = useState<EstadoReporte>();
  const [categoria, setCategoria] = useState<CategoriaReporte>();
  const [subtipo, setSubtipo] = useState<string>();
  const [seleccionado, setSeleccionado] = useState<ReporteApp | null>(null);

  const { data, isLoading, isError, refetch } = useReportesApp({ page, fecha: fecha || undefined, estado, categoria, subtipo });
  useSocket({
    'reporte-app-actualizado': () => qc.invalidateQueries({ queryKey: ['panico', 'reportes'] }),
  });

  const conteos = data?.conteos ?? [];
  const totalDe = (c?: CategoriaReporte) =>
    conteos.filter((x) => !c || x.categoria === c).reduce((n, x) => n + x.total, 0);

  const elegirCategoria = (c?: CategoriaReporte) => { setCategoria(c); setSubtipo(undefined); setPage(1); };
  const chip = (activo: boolean, cls: string) => cn(
    'inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-xs font-medium border transition-colors',
    activo ? cls : 'border-gray-300 dark:border-gray-600 text-gray-600 dark:text-gray-300 hover:bg-gray-50 dark:hover:bg-gray-800',
  );

  return (
    <div className="space-y-5">
      <BarraHerramientas
        acciones={
          <div className="flex items-center gap-2 flex-wrap">
            <label htmlFor="fecha-reportes" className="text-xs text-gray-500 dark:text-gray-400 font-medium">Fecha</label>
            <input
              id="fecha-reportes"
              type="date"
              value={fecha}
              max={hoyLima()}
              onChange={(e) => { setFecha(e.target.value); setPage(1); }}
              className="border border-gray-300 dark:border-gray-600 rounded-lg px-2.5 py-1.5 text-xs bg-white dark:bg-gray-800 dark:text-gray-200 focus:outline-none focus:ring-2 focus:ring-red-500"
            />
            {fecha && <button onClick={() => { setFecha(''); setPage(1); }} className="text-xs text-gray-500 hover:text-red-600">Limpiar</button>}
          </div>
        }
      >
        <div className="flex flex-wrap gap-2">
          {([undefined, ...Object.keys(ESTADOS)] as (EstadoReporte | undefined)[]).map((e) => (
            <button
              key={e ?? 'todos'}
              onClick={() => { setEstado(e); setPage(1); }}
              className={cn(
                'px-3 py-1.5 rounded-lg text-xs font-semibold transition-colors',
                estado === e ? 'bg-red-600 text-white' : 'bg-gray-100 dark:bg-gray-800 text-gray-600 dark:text-gray-300 hover:bg-gray-200 dark:hover:bg-gray-700',
              )}
            >
              {e ? ESTADOS[e].label : 'Todos'}
            </button>
          ))}
        </div>
      </BarraHerramientas>

      {/* Categorías */}
      <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-3">
        <button
          onClick={() => elegirCategoria()}
          className={cn(
            'text-left rounded-xl border bg-white dark:bg-gray-900 p-4 shadow-sm transition-all hover:shadow-md text-gray-800 dark:text-gray-100',
            !categoria ? 'ring-2 ring-gray-800 dark:ring-gray-200 border-gray-500' : 'border-gray-200 dark:border-gray-700',
          )}
        >
          <span className="flex items-center justify-between">
            <span className="flex items-center gap-2 font-semibold"><LayoutGrid className="h-4 w-4" /> Todos</span>
            <span className="text-2xl font-bold">{totalDe()}</span>
          </span>
          <span className="mt-1 block text-xs text-gray-500 dark:text-gray-400">Todos los reportes de vecinos</span>
        </button>
        {ORDEN_CATEGORIAS.map((c) => {
          const { label, descripcion, icono: Icono, color } = CATEGORIAS[c];
          const activa = categoria === c;
          return (
            <button
              key={c}
              onClick={() => elegirCategoria(activa ? undefined : c)}
              className={cn('text-left rounded-xl border p-4 shadow-sm transition-all hover:shadow-md', color.fondo, activa ? color.activo : color.borde)}
            >
              <span className={cn('flex items-center justify-between', color.texto)}>
                <span className="flex items-center gap-2 font-semibold"><Icono className="h-4 w-4" /> {label}</span>
                <span className="text-2xl font-bold">{totalDe(c)}</span>
              </span>
              <span className="mt-1 block text-xs text-gray-600 dark:text-gray-300">{descripcion}</span>
            </button>
          );
        })}
      </div>

      {/* Tipos dentro de la categoría elegida */}
      {categoria && (
        <div className="flex flex-wrap items-center gap-1.5">
          <span className="text-xs font-medium text-gray-500 dark:text-gray-400 mr-1">Tipo:</span>
          <button onClick={() => { setSubtipo(undefined); setPage(1); }} className={chip(!subtipo, CATEGORIAS[categoria].color.chip)}>Todos</button>
          {conteos.filter((x) => x.categoria === categoria).map((x) => {
            const { label, icono: Icono } = infoSubtipo(x.subtipo);
            const activo = subtipo === x.subtipo;
            return (
              <button key={x.subtipo} onClick={() => { setSubtipo(activo ? undefined : x.subtipo); setPage(1); }} className={chip(activo, CATEGORIAS[categoria].color.chip)}>
                <Icono className="h-3.5 w-3.5" /> {label} <span className="opacity-70">({x.total})</span>
              </button>
            );
          })}
        </div>
      )}

      {/* Tabla */}
      <div className="rounded-xl border border-gray-200 dark:border-gray-700 bg-white dark:bg-gray-900 shadow-sm overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-sm">
            <thead>
              <tr className="bg-gray-50 dark:bg-gray-800 border-b border-gray-200 dark:border-gray-700">
                {COLUMNAS.map((c) => (
                  <th key={c} className="text-left px-4 py-3 text-xs font-semibold text-gray-500 dark:text-gray-400 uppercase tracking-wide">{c}</th>
                ))}
              </tr>
            </thead>
            <tbody className="divide-y divide-gray-100 dark:divide-gray-800">
              {isLoading ? (
                [...Array(8)].map((_, i) => (
                  <tr key={i}>{COLUMNAS.map((c) => <td key={c} className="px-4 py-3"><Skeleton className="h-4 w-full" /></td>)}</tr>
                ))
              ) : isError || !data?.data.length ? (
                <tr>
                  <td colSpan={COLUMNAS.length} className="px-4 py-12 text-center text-sm text-gray-400 dark:text-gray-500">
                    <Smartphone className="h-8 w-8 mx-auto mb-2 opacity-30" />
                    {isError ? (
                      <>No se pudieron cargar los reportes. <button onClick={() => refetch()} className="text-blue-600 dark:text-blue-400 hover:underline">Reintentar</button></>
                    ) : 'No hay reportes con estos filtros'}
                  </td>
                </tr>
              ) : (
                data.data.map((r, i) => {
                  const { label, icono: Icono } = infoSubtipo(r.subtipo);
                  return (
                    <tr
                      key={r.id}
                      tabIndex={0}
                      onClick={() => setSeleccionado(r)}
                      onKeyDown={(e) => { if (e.key === 'Enter') setSeleccionado(r); }}
                      className="cursor-pointer transition-colors hover:bg-gray-50 dark:hover:bg-gray-800/50 text-gray-600 dark:text-gray-400"
                    >
                      <td className="px-4 py-3 font-mono text-xs">{(data.page - 1) * data.limit + i + 1}</td>
                      <td className="px-4 py-3 whitespace-nowrap">
                        {new Date(r.createdAt).toLocaleString('es-PE', { timeZone: 'America/Lima', dateStyle: 'short', timeStyle: 'short' })}
                      </td>
                      <td className="px-4 py-3">
                        <span className={cn('inline-flex items-center gap-1.5 font-medium whitespace-nowrap', CATEGORIAS[r.categoria].color.texto)} title={CATEGORIAS[r.categoria].label}>
                          <Icono className="h-4 w-4" /> {label}
                        </span>
                      </td>
                      <td className="px-4 py-3 font-medium text-gray-800 dark:text-gray-100">{r.user.nombres} {r.user.apellidos}</td>
                      <td className="px-4 py-3 max-w-xs">
                        <span className="flex items-center gap-1.5">
                          <span className="truncate">{r.descripcion}</span>
                          {r.archivos.some((a) => a.tipo !== 'AUDIO') && <Paperclip className="h-3.5 w-3.5 flex-shrink-0" aria-label="Con foto o video" />}
                          {r.archivos.some((a) => a.tipo === 'AUDIO') && <Mic className="h-3.5 w-3.5 flex-shrink-0" aria-label="Con nota de voz" />}
                        </span>
                      </td>
                      <td className="px-4 py-3">{r.jurisdiccion?.nombre ?? '—'}</td>
                      <td className="px-4 py-3"><EstadoReporteBadge estado={r.estado} /></td>
                      <td className="px-4 py-3 font-mono text-xs whitespace-nowrap">
                        {r.incidenciaCecom
                          ? <span className="inline-flex items-center gap-1 text-green-700 dark:text-green-400"><FileCheck className="h-3.5 w-3.5" />{r.incidenciaCecom.codigoIncidencia}</span>
                          : '—'}
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>

        {(data?.totalPages ?? 0) > 1 && (
          <div className="flex items-center justify-between px-4 py-3 border-t border-gray-100 dark:border-gray-800">
            <p className="text-xs text-gray-500 dark:text-gray-400">{data!.total} reportes · Página {data!.page} de {data!.totalPages}</p>
            <div className="flex gap-1">
              <button aria-label="Página anterior" onClick={() => setPage((p) => p - 1)} disabled={page === 1} className="p-1.5 rounded-lg hover:bg-gray-100 dark:hover:bg-gray-800 disabled:opacity-30">
                <ChevronLeft className="h-4 w-4" />
              </button>
              <button aria-label="Página siguiente" onClick={() => setPage((p) => p + 1)} disabled={page >= data!.totalPages} className="p-1.5 rounded-lg hover:bg-gray-100 dark:hover:bg-gray-800 disabled:opacity-30">
                <ChevronRight className="h-4 w-4" />
              </button>
            </div>
          </div>
        )}
      </div>

      {seleccionado && <DetalleReporte key={seleccionado.id} reporte={seleccionado} onClose={() => setSeleccionado(null)} />}
    </div>
  );
}
