'use client';

import { useEffect, useMemo, useState } from 'react';
import Link from 'next/link';
import { useRouter, useSearchParams } from 'next/navigation';
import { ArrowRightLeft, ChevronLeft, ChevronRight, Eye, LayoutGrid, Lock, MapPin, Mic, Paperclip, Siren, Smartphone } from 'lucide-react';
import BarraHerramientas from '@/components/layout/BarraHerramientas';
import { Skeleton } from '@/components/ui/skeleton';
import type { Caso } from '@/hooks/useCasos';
import { useAbrirCaso } from '@/hooks/useTurno';
import { useVecinosApp } from '@/hooks/usePanicoAlertas';
import { SUBTIPO_SOS, useHistorialApp, type CategoriaReporte, type FilaHistorial, type Registro } from '@/hooks/useReportesApp';
import { ajenoDe, claveCaso, useTurnos } from '@/lib/turnos';
import { useAuthStore } from '@/store/authStore';
import { cn } from '@/lib/utils';
import { CATEGORIAS, ORDEN_CATEGORIAS, infoReporte, infoSubtipo } from './categoriasReporte';
import CasoAbierto from './CasoAbierto';
import { PanicoBadge } from './DetalleAlerta';
import { formatFecha } from './MarcoCaso';
import OrigenBadge from './OrigenBadge';
import { EstadoReporteBadge } from './DetalleReporte';

const COLUMNAS = ['N°', 'Fecha / Hora', 'Código', 'Qué llegó', 'Quién reporta', 'Detalle', 'Jurisdicción', 'Estado'];
const REGISTRO: Record<Registro, { label: string; filtro: string; punto: string; texto: string }> = {
  por_validar: { label: 'Falta validar', filtro: 'Por validar', punto: 'bg-amber-500 animate-pulse', texto: 'text-amber-700 dark:text-amber-400' },
  con_codigo: { label: 'Con código', filtro: 'Con código', punto: 'bg-green-500', texto: 'text-green-700 dark:text-green-400' },
  sin_codigo: { label: 'Atendido sin código', filtro: 'Atendidos sin código', punto: 'bg-red-500', texto: 'text-red-600 dark:text-red-400' },
  descartado: { label: 'Descartado', filtro: 'Descartados', punto: 'bg-gray-400', texto: 'text-gray-500 dark:text-gray-400' },
};
const REGISTROS = Object.keys(REGISTRO) as Registro[];

const hoyLima = () => new Date().toLocaleDateString('sv-SE', { timeZone: 'America/Lima' });
const infoTipo = (subtipo: string) => (subtipo === SUBTIPO_SOS ? { label: 'Botón SOS', icono: Siren } : infoSubtipo(subtipo));

/** ¿Se creó la incidencia en Registro general? Verde: tiene código. */
function Codigo({ fila }: { fila: FilaHistorial }) {
  const { label, punto, texto } = REGISTRO[fila.registro];
  const inc = fila.dato.incidenciaCecom;
  const cls = cn('inline-flex items-center gap-2 text-xs font-semibold whitespace-nowrap', texto);
  const luz = <span className={cn('h-2.5 w-2.5 shrink-0 rounded-full', punto)} />;
  if (!inc) return <span className={cls}>{luz}{label}</span>;
  return (
    <Link
      href={`/incidencias/${inc.id}`}
      onClick={(e) => e.stopPropagation()}
      onKeyDown={(e) => e.stopPropagation()}
      title="Abrir en Registro general"
      className={cn(cls, 'font-mono hover:underline')}
    >
      {luz}{inc.codigoIncidencia || 'Ver incidencia'}
    </Link>
  );
}

/** Todo lo que llegó de la app (SOS y reportes) en una sola lista, tenga o no código. */
export default function HistorialValidacion() {
  const router = useRouter();
  const parametros = useSearchParams();
  const pedida = parametros.get('ver');
  const casoPedido = parametros.get('abrir');
  const [page, setPage] = useState(1);
  const [fecha, setFecha] = useState('');
  const [registro, setRegistro] = useState<Registro>();
  const [origen, setOrigen] = useState<string>();
  const [categoria, setCategoria] = useState<CategoriaReporte>();
  const [subtipo, setSubtipo] = useState<string>();

  const elegir = (c?: CategoriaReporte, s?: string) => { setCategoria(c); setSubtipo(s); setPage(1); };
  // Los avisos y el dashboard abren esta pantalla ya filtrada
  useEffect(() => {
    if (pedida === 'sos') elegir('emergencia', SUBTIPO_SOS);
    else elegir(ORDEN_CATEGORIAS.find((c) => c === pedida));
  }, [pedida]);

  const { data, isLoading, isError, refetch } = useHistorialApp({ page, fecha: fecha || undefined, registro, origen, categoria, subtipo });
  const { abierto, abrir, cerrar } = useAbrirCaso();
  const yo = useAuthStore((s) => s.user?.username);
  const turnos = useTurnos((s) => s.turnos);
  // Tocar un aviso trae aquí con su caso: se abre aunque no esté en esta página ni en estos filtros
  useEffect(() => {
    const m = /^(sos|reporte)-(\d+)$/.exec(casoPedido ?? '');
    if (!m) return;
    router.replace('/validacion');
    abrir({ clase: m[1] as Caso['clase'], id: Number(m[2]) });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [casoPedido]);

  const { data: vecinos = [] } = useVecinosApp();
  const bloqueados = useMemo(() => new Map(vecinos.filter((v) => v.estado !== 'ACTIVO').map((v) => [v.dni, v.estado])), [vecinos]);

  const conteos = data?.conteos ?? [];
  const totalDe = (c?: CategoriaReporte) => conteos.filter((x) => !c || x.categoria === c).reduce((n, x) => n + x.total, 0);
  const totalRegistro = data ? Object.values(data.porRegistro).reduce((a, b) => a + b, 0) : 0;
  const tipos = conteos
    .filter((x) => x.categoria === categoria)
    .sort((a, b) => Number(b.subtipo === SUBTIPO_SOS) - Number(a.subtipo === SUBTIPO_SOS) || b.total - a.total);
  const chip = (activo: boolean, cls: string) => cn(
    'inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-xs font-medium border transition-colors',
    activo ? cls : 'border-gray-300 dark:border-gray-600 text-gray-600 dark:text-gray-300 hover:bg-gray-50 dark:hover:bg-gray-800',
  );

  return (
    <>
    <div className="space-y-5">
      {/* Categorías */}
      <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-3">
        <button
          onClick={() => elegir()}
          aria-pressed={!categoria}
          className={cn(
            'text-left rounded-xl border bg-white dark:bg-gray-900 p-4 shadow-sm transition-all hover:shadow-md text-gray-800 dark:text-gray-100',
            !categoria ? 'ring-2 ring-gray-800 dark:ring-gray-200 border-gray-500' : 'border-gray-200 dark:border-gray-700',
          )}
        >
          <span className="flex items-center justify-between">
            <span className="flex items-center gap-2 font-semibold"><LayoutGrid className="h-4 w-4" /> Todos</span>
            <span className="text-2xl font-bold">{totalDe()}</span>
          </span>
          <span className="mt-1 block text-xs text-gray-500 dark:text-gray-400">Vecinos y personal municipal, incluido el botón SOS</span>
        </button>
        {ORDEN_CATEGORIAS.map((c) => {
          const { label, descripcion, icono: Icono, color } = CATEGORIAS[c];
          const activa = categoria === c;
          return (
            <button
              key={c}
              onClick={() => (activa ? elegir() : elegir(c))}
              aria-pressed={activa}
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

      <BarraHerramientas
        acciones={
          <>
            <label htmlFor="fecha-historial" className="text-xs text-gray-500 dark:text-gray-400 font-medium">Fecha</label>
            <input
              id="fecha-historial"
              type="date"
              value={fecha}
              max={hoyLima()}
              onChange={(e) => { setFecha(e.target.value); setPage(1); }}
              className="border border-gray-300 dark:border-gray-600 rounded-lg px-2.5 py-1.5 text-xs bg-white dark:bg-gray-800 dark:text-gray-200 focus:outline-none focus:ring-2 focus:ring-red-500"
            />
            {fecha && <button onClick={() => { setFecha(''); setPage(1); }} className="text-xs text-gray-500 hover:text-red-600">Limpiar</button>}
          </>
        }
        debajo={<>
          <div className="flex flex-wrap items-center gap-1.5">
            <span className="text-xs font-medium text-gray-500 dark:text-gray-400 mr-1">De quién es:</span>
            {[undefined, ...(data?.porOrigen ?? [])].map((x) => (
              <button
                key={x?.origen ?? 'todos'}
                onClick={() => { setOrigen(x?.origen); setPage(1); }}
                aria-pressed={origen === x?.origen}
                className={chip(origen === x?.origen, 'bg-blue-600 border-blue-600 text-white')}
              >
                {x?.origen ?? 'Todos'} {x && <span className="opacity-70">({x.total})</span>}
              </button>
            ))}
          </div>
          {categoria && <div className="mt-2 flex flex-wrap items-center gap-1.5">
            <span className="text-xs font-medium text-gray-500 dark:text-gray-400 mr-1">Tipo:</span>
            <button onClick={() => elegir(categoria)} className={chip(!subtipo, CATEGORIAS[categoria].color.chip)}>Todos</button>
            {tipos.map((x) => {
              const { label, icono: Icono } = infoTipo(x.subtipo);
              const activo = subtipo === x.subtipo;
              return (
                <button key={x.subtipo} onClick={() => elegir(categoria, activo ? undefined : x.subtipo)} className={chip(activo, CATEGORIAS[categoria].color.chip)}>
                  <Icono className="h-3.5 w-3.5" /> {label} <span className="opacity-70">({x.total})</span>
                </button>
              );
            })}
          </div>}
        </>}
      >
        <div className="flex flex-wrap gap-2">
          {[undefined, ...REGISTROS].map((id) => (
            <button
              key={id ?? 'todos'}
              onClick={() => { setRegistro(id); setPage(1); }}
              aria-pressed={registro === id}
              className={cn(
                'inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold transition-colors',
                registro === id ? 'bg-red-600 text-white' : 'bg-gray-100 dark:bg-gray-800 text-gray-600 dark:text-gray-300 hover:bg-gray-200 dark:hover:bg-gray-700',
              )}
            >
              {id && <span className={cn('h-2 w-2 rounded-full', REGISTRO[id].punto)} />}
              {id ? REGISTRO[id].filtro : 'Todos'} {data && <span className="opacity-75">({id ? data.porRegistro[id] : totalRegistro})</span>}
            </button>
          ))}
        </div>
      </BarraHerramientas>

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
            <tbody className="divide-y divide-gray-100 dark:divide-gray-800 text-gray-600 dark:text-gray-400">
              {isLoading ? (
                [...Array(8)].map((_, i) => (
                  <tr key={i}>{COLUMNAS.map((c) => <td key={c} className="px-4 py-3"><Skeleton className="h-4 w-full" /></td>)}</tr>
                ))
              ) : isError || !data?.data.length ? (
                <tr>
                  <td colSpan={COLUMNAS.length} className="px-4 py-12 text-center text-sm text-gray-400 dark:text-gray-500">
                    <Smartphone className="h-8 w-8 mx-auto mb-2 opacity-30" />
                    {isError ? (
                      <>No se pudo cargar el historial. <button onClick={() => refetch()} className="text-blue-600 dark:text-blue-400 hover:underline">Reintentar</button></>
                    ) : 'No hay nada con estos filtros'}
                  </td>
                </tr>
              ) : data.data.map((f, i) => {
                const cat = f.clase === 'sos' ? 'emergencia' : f.dato.categoria;
                const { label, icono: Icono } = f.clase === 'sos' ? infoTipo(SUBTIPO_SOS) : infoReporte(f.dato);
                const dni = f.clase === 'sos' ? f.dato.dniReportante : f.dato.user.dni;
                const bloqueo = dni ? bloqueados.get(dni) : undefined;
                const caso = { clase: f.clase, id: f.dato.id };
                const abrirFila = () => abrir(caso);
                const viendo = ajenoDe(turnos, claveCaso(caso), yo);
                return (
                  <tr
                    key={`${f.clase}-${f.dato.id}`}
                    tabIndex={0}
                    onClick={abrirFila}
                    onKeyDown={(e) => { if (e.key === 'Enter') abrirFila(); }}
                    className={cn('cursor-pointer transition-colors', f.clase === 'sos' && f.registro === 'por_validar'
                      ? 'bg-red-50/60 dark:bg-red-950/20 hover:bg-red-100/70 dark:hover:bg-red-900/20'
                      : 'hover:bg-gray-50 dark:hover:bg-gray-800/50')}
                  >
                    <td className="px-4 py-3 font-mono text-xs">{(data.page - 1) * data.limit + i + 1}</td>
                    <td className="px-4 py-3 whitespace-nowrap">{formatFecha(f.fecha)}</td>
                    <td className="px-4 py-3">
                      <Codigo fila={f} />
                      {viendo && (
                        <span className="mt-1 flex items-center gap-1 whitespace-nowrap text-xs font-semibold text-amber-700 dark:text-amber-400">
                          <Eye className="h-3.5 w-3.5" /> Lo está viendo {viendo}
                        </span>
                      )}
                    </td>
                    <td className="px-4 py-3">
                      <span className={cn('flex items-center gap-1.5 font-semibold whitespace-nowrap', CATEGORIAS[cat].color.texto)}>
                        <Icono className="h-4 w-4 shrink-0" /> {label}
                      </span>
                      <span className="text-xs text-gray-400">{CATEGORIAS[cat].label}</span>
                      {f.dato.derivadaA && (
                        <span className="mt-0.5 flex items-center gap-1 whitespace-nowrap text-xs font-semibold text-blue-700 dark:text-blue-400">
                          <ArrowRightLeft className="h-3 w-3" /> Derivado a {f.dato.derivadaA}
                        </span>
                      )}
                    </td>
                    <td className="px-4 py-3 font-medium text-gray-800 dark:text-gray-100">
                      {f.clase === 'sos' ? f.dato.nombreReportante ?? '—' : `${f.dato.user.nombres} ${f.dato.user.apellidos}`}
                      <OrigenBadge area={f.clase === 'reporte' && f.dato.esPersonal ? f.dato.area ?? 'Personal municipal' : undefined} />
                      {bloqueo && (
                        <span className="ml-2 inline-flex items-center gap-1 text-xs font-semibold text-red-600 dark:text-red-400">
                          <Lock className="h-3 w-3" /> {bloqueo === 'BLOQUEADO' ? 'Bloqueado' : 'Suspendido'}
                        </span>
                      )}
                    </td>
                    <td className="px-4 py-3 max-w-[16rem]">
                      {f.clase === 'sos' ? (
                        <span className="flex items-center gap-1.5"><MapPin className="h-3.5 w-3.5 shrink-0" /><span className="truncate">{f.dato.direccion ?? 'Ubicación GPS'}</span></span>
                      ) : (
                        <span className="flex items-center gap-1.5">
                          <span className="truncate">{f.dato.descripcion || 'Sin descripción'}</span>
                          {f.dato.archivos.some((a) => a.tipo !== 'AUDIO') && <Paperclip className="h-3.5 w-3.5 shrink-0" aria-label="Con foto o video" />}
                          {f.dato.archivos.some((a) => a.tipo === 'AUDIO') && <Mic className="h-3.5 w-3.5 shrink-0" aria-label="Con nota de voz" />}
                        </span>
                      )}
                    </td>
                    <td className="px-4 py-3">{f.dato.jurisdiccion?.nombre ?? '—'}</td>
                    <td className="px-4 py-3">
                      {f.clase === 'sos' ? <PanicoBadge estado={f.dato.estadoApp} /> : <EstadoReporteBadge estado={f.dato.estado} />}
                      {f.dato.operadorRef && !['RECIBIDA', 'RECIBIDO'].includes((f.clase === 'sos' ? f.dato.estadoApp : f.dato.estado) ?? '') && <span className="block pt-0.5 pl-1 text-[10px] text-gray-400">{f.dato.operadorRef}</span>}
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>

        {(data?.totalPages ?? 0) > 1 && (
          <div className="flex items-center justify-between px-4 py-3 border-t border-gray-100 dark:border-gray-800">
            <p className="text-xs text-gray-500 dark:text-gray-400">{data!.total} en total · Página {data!.page} de {data!.totalPages}</p>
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

    </div>
    {/* Fuera de la lista: su separación dejaría una franja sin cubrir arriba */}
    {abierto && <CasoAbierto abierto={abierto} abrir={abrir} cerrar={cerrar} />}
    </>
  );
}
