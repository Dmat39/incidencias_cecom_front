'use client';

import { useEffect, useState } from 'react';
import Link from 'next/link';
import { useRouter, useSearchParams } from 'next/navigation';
import { ArrowRightLeft, CalendarDays, ChevronDown, ChevronLeft, ChevronRight, Eye, Filter, LayoutGrid, Lock, MapPin, Mic, ListChecks, Paperclip, RotateCcw, Siren, Smartphone, Tag, Users, X } from 'lucide-react';
import { Skeleton } from '@/components/ui/skeleton';
import type { Caso } from '@/hooks/useCasos';
import { useAbrirCaso } from '@/hooks/useTurno';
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

const haceDias = (dias: number) => new Date(Date.now() - dias * 86_400_000).toLocaleDateString('sv-SE', { timeZone: 'America/Lima' });
const RANGOS = [
  { label: 'Hoy', desde: () => haceDias(0) },
  { label: 'Últimos 7 días', desde: () => haceDias(6) },
  { label: 'Este mes', desde: () => `${haceDias(0).slice(0, 7)}-01` },
];
const ddmm = (f: string) => f.split('-').reverse().join('/');
const infoTipo = (subtipo: string) => (subtipo === SUBTIPO_SOS ? { label: 'Botón SOS', icono: Siren } : infoSubtipo(subtipo));

function Seccion({ titulo, icono: Icono, className, children }: {
  titulo: string; icono: typeof Tag; className?: string; children: React.ReactNode;
}) {
  return (
    <section className={cn('min-w-0 space-y-3', className)}>
      <h3 className="flex items-center gap-1.5 text-sm font-semibold text-gray-700 dark:text-gray-200">
        <Icono className="h-4 w-4 text-green-600" /> {titulo}
      </h3>
      {children}
    </section>
  );
}

/** Opción de un filtro con cuántos casos tiene; las que están en cero se ven apagadas. */
function Opcion({ activa, total, onClick, children }: { activa: boolean; total?: number; onClick: () => void; children: React.ReactNode }) {
  return (
    <button
      onClick={onClick}
      aria-pressed={activa}
      className={cn(
        'inline-flex h-8 items-center gap-1.5 rounded-full border px-3 text-xs font-medium transition-colors',
        activa
          ? 'border-green-600 bg-green-600 text-white'
          : 'border-gray-300 text-gray-700 hover:bg-gray-50 dark:border-gray-600 dark:text-gray-200 dark:hover:bg-gray-800',
        !activa && total === 0 && 'opacity-45',
      )}
    >
      {children}
      {total !== undefined && <span className={cn('tabular-nums', activa ? 'text-white/80' : 'text-gray-500 dark:text-gray-400')}>{total}</span>}
    </button>
  );
}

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
  const origenPedido = parametros.get('origen');
  const registroPedido = parametros.get('registro');
  const desdePedido = parametros.get('desde') ?? '';
  const hastaPedido = parametros.get('hasta') ?? '';
  const zona = parametros.get('zona') ?? undefined;
  const derivados = parametros.has('derivados');
  const casoPedido = parametros.get('abrir');
  const [page, setPage] = useState(1);
  const [periodo, setPeriodo] = useState({ desde: desdePedido, hasta: hastaPedido });
  const [registro, setRegistro] = useState<Registro>();
  const [origen, setOrigen] = useState<string>();
  const [categoria, setCategoria] = useState<CategoriaReporte>();
  const [subtipo, setSubtipo] = useState<string>();
  const [verFiltros, setVerFiltros] = useState(false);

  const elegir = (c?: CategoriaReporte, s?: string) => { setCategoria(c); setSubtipo(s); setPage(1); };
  // Los avisos y el dashboard abren esta pantalla ya filtrada
  useEffect(() => {
    if (pedida === 'sos') elegir('emergencia', SUBTIPO_SOS);
    else elegir(ORDEN_CATEGORIAS.find((c) => c === pedida));
  }, [pedida]);
  useEffect(() => {
    setOrigen(origenPedido ?? undefined);
    setRegistro(REGISTROS.find((r) => r === registroPedido));
    setPeriodo({ desde: desdePedido, hasta: hastaPedido });
    setPage(1);
  }, [origenPedido, registroPedido, desdePedido, hastaPedido]);
  useEffect(() => setPage(1), [zona, derivados]);

  const { data, isLoading, isError, refetch } = useHistorialApp({ page, registro, origen, categoria, subtipo,
    desde: periodo.desde || undefined, hasta: periodo.hasta || undefined, zona, derivados: derivados ? '1' : undefined,
  });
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

  const conteos = data?.conteos ?? [];
  const totalDe = (c?: CategoriaReporte) => conteos.filter((x) => !c || x.categoria === c).reduce((n, x) => n + x.total, 0);
  const totalRegistro = data ? Object.values(data.porRegistro).reduce((a, b) => a + b, 0) : 0;
  const tipos = conteos
    .filter((x) => x.categoria === categoria)
    .sort((a, b) => Number(b.subtipo === SUBTIPO_SOS) - Number(a.subtipo === SUBTIPO_SOS) || b.total - a.total);
  const cambiar = <T,>(poner: (v: T) => void) => (v: T) => { poner(v); setPage(1); };
  const elegirRegistro = cambiar(setRegistro), elegirOrigen = cambiar(setOrigen), elegirPeriodo = cambiar(setPeriodo);
  const quitarDeUrl = (clave: string) => {
    const quedan = new URLSearchParams(parametros);
    quedan.delete(clave);
    router.replace(`/validacion?${quedan}`);
  };
  const { desde, hasta } = periodo;
  const textoPeriodo = desde && desde === hasta ? ddmm(desde)
    : [desde && `Desde ${ddmm(desde)}`, hasta && `Hasta ${ddmm(hasta)}`].filter(Boolean).join(' · ');
  // Con los filtros ocultos, lo elegido sigue a la vista y se quita desde aquí
  const aplicados: { texto: string; quitar: () => void }[] = [
    ...(textoPeriodo ? [{ texto: textoPeriodo, quitar: () => elegirPeriodo({ desde: '', hasta: '' }) }] : []),
    ...(zona ? [{ texto: zona, quitar: () => quitarDeUrl('zona') }] : []),
    ...(derivados ? [{ texto: 'Llegaron derivados', quitar: () => quitarDeUrl('derivados') }] : []),
    ...(registro ? [{ texto: REGISTRO[registro].filtro, quitar: () => elegirRegistro(undefined) }] : []),
    ...(origen ? [{ texto: origen, quitar: () => elegirOrigen(undefined) }] : []),
    ...(categoria && subtipo ? [{ texto: infoTipo(subtipo).label, quitar: () => elegir(categoria) }] : []),
  ];
  const limpiar = () => {
    setRegistro(undefined);
    setOrigen(undefined);
    setPeriodo({ desde: '', hasta: '' });
    elegir(categoria);
    router.replace('/validacion');
  };
  const campoFecha = 'mt-1 h-9 w-full rounded-md border border-gray-300 bg-white px-2.5 text-sm focus:outline-none focus:ring-2 focus:ring-green-500 dark:border-gray-600 dark:bg-gray-800 dark:text-gray-200';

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

      <div className="flex flex-wrap items-center gap-2">
        {aplicados.map((f) => (
          <button key={f.texto} onClick={f.quitar} title="Quitar este filtro"
            className="flex items-center gap-1 rounded-full bg-green-100 px-2.5 py-1 text-xs font-semibold text-green-800 hover:bg-green-200 dark:bg-green-900/40 dark:text-green-300">
            {f.texto} <X className="h-3 w-3" />
          </button>
        ))}
        <button
          onClick={() => setVerFiltros((v) => !v)}
          aria-expanded={verFiltros}
          className={cn(
            'ml-auto flex h-9 items-center gap-1.5 rounded-md border px-3 text-sm font-medium transition-colors',
            verFiltros || aplicados.length
              ? 'border-green-300 bg-green-50 text-green-700 dark:border-green-700 dark:bg-green-900/25 dark:text-green-400'
              : 'border-gray-300 text-gray-600 hover:bg-gray-50 dark:border-gray-600 dark:text-gray-400 dark:hover:bg-gray-800',
          )}
        >
          <Filter className="h-4 w-4" /> Filtros
          <ChevronDown className={cn('h-4 w-4 transition-transform duration-200', verFiltros && 'rotate-180')} />
        </button>
      </div>

      {verFiltros && (
        <div className="rounded-xl border border-gray-200 bg-white shadow-sm dark:border-gray-700 dark:bg-gray-900">
          <div className="grid grid-cols-1 gap-5 p-4 lg:grid-cols-3 lg:gap-0 lg:divide-x lg:divide-gray-100 lg:dark:divide-gray-800">
            <Seccion titulo="Periodo" icono={CalendarDays} className="lg:pr-4">
              <div className="grid grid-cols-2 gap-2 text-xs text-gray-500 dark:text-gray-400">
                <label>Desde
                  <input type="date" value={desde} max={hasta || haceDias(0)} onChange={(e) => elegirPeriodo({ desde: e.target.value, hasta })} className={campoFecha} />
                </label>
                <label>Hasta
                  <input type="date" value={hasta} min={desde} max={haceDias(0)} onChange={(e) => elegirPeriodo({ desde, hasta: e.target.value })} className={campoFecha} />
                </label>
              </div>
              <div className="flex flex-wrap gap-1.5">
                {RANGOS.map((x) => {
                  const rango = { desde: x.desde(), hasta: haceDias(0) };
                  const activa = desde === rango.desde && hasta === rango.hasta;
                  return <Opcion key={x.label} activa={activa} onClick={() => elegirPeriodo(activa ? { desde: '', hasta: '' } : rango)}>{x.label}</Opcion>;
                })}
              </div>
            </Seccion>

            <Seccion titulo="Código" icono={ListChecks} className="lg:px-4">
              <div className="flex flex-wrap gap-1.5">
                <Opcion activa={!registro} total={data && totalRegistro} onClick={() => elegirRegistro(undefined)}>Todos</Opcion>
                {REGISTROS.map((id) => (
                  <Opcion key={id} activa={registro === id} total={data?.porRegistro[id]} onClick={() => elegirRegistro(registro === id ? undefined : id)}>
                    <span className={cn('h-2 w-2 rounded-full', REGISTRO[id].punto)} /> {REGISTRO[id].filtro}
                  </Opcion>
                ))}
              </div>
            </Seccion>

            <Seccion titulo="De quién es" icono={Users} className="lg:pl-4">
              <div className="flex flex-wrap gap-1.5">
                <Opcion activa={!origen} onClick={() => elegirOrigen(undefined)}>Todos</Opcion>
                {data?.porOrigen.map((x) => (
                  <Opcion key={x.origen} activa={origen === x.origen} total={x.total} onClick={() => elegirOrigen(origen === x.origen ? undefined : x.origen)}>{x.origen}</Opcion>
                ))}
              </div>
            </Seccion>
          </div>

          {categoria && tipos.length > 0 && (
            <Seccion titulo={`Tipo de ${CATEGORIAS[categoria].label.toLowerCase()}`} icono={Tag} className="border-t border-gray-100 p-4 dark:border-gray-800">
              <div className="flex flex-wrap gap-1.5">
                <Opcion activa={!subtipo} onClick={() => elegir(categoria)}>Todos</Opcion>
                {tipos.map((x) => {
                  const { label, icono: Icono } = infoTipo(x.subtipo);
                  return (
                    <Opcion key={x.subtipo} activa={subtipo === x.subtipo} total={x.total} onClick={() => elegir(categoria, subtipo === x.subtipo ? undefined : x.subtipo)}>
                      <Icono className="h-3.5 w-3.5" /> {label}
                    </Opcion>
                  );
                })}
              </div>
            </Seccion>
          )}

          {aplicados.length > 0 && (
            <div className="flex justify-end border-t border-gray-100 px-4 py-2.5 dark:border-gray-800">
              <button onClick={limpiar} className="flex items-center gap-1.5 text-sm font-medium text-gray-600 hover:text-red-600 dark:text-gray-300 dark:hover:text-red-400">
                <RotateCcw className="h-3.5 w-3.5" /> Limpiar filtros
              </button>
            </div>
          )}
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
                const cuenta = f.clase === 'sos' ? f.dato.estadoReportante : f.dato.user.estado;
                const bloqueo = cuenta && cuenta !== 'ACTIVO' ? cuenta : undefined;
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
                      <span className="flex flex-wrap items-center gap-x-2 gap-y-1">
                        {f.clase === 'sos' ? f.dato.nombreReportante ?? '—' : `${f.dato.user.nombres} ${f.dato.user.apellidos}`}
                        <OrigenBadge area={f.clase === 'reporte' && f.dato.esPersonal ? f.dato.area ?? 'Personal municipal' : undefined} />
                        {bloqueo && (
                          <span className="ml-2 inline-flex items-center gap-1 text-xs font-semibold text-red-600 dark:text-red-400">
                            <Lock className="h-3 w-3" /> {bloqueo === 'BLOQUEADO' ? 'Bloqueado' : 'Suspendido'}
                          </span>
                        )}
                      </span>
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
