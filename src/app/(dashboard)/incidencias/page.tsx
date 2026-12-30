'use client';

import { useState, useEffect } from 'react';
import { useRouter } from 'next/navigation';
import { useIncidencias } from '@/hooks/useIncidencias';
import { useAuthStore } from '@/store/authStore';
import { refrescarPronto } from '@/lib/refrescar';
import { useSocket } from '@/hooks/useSocket';
import { useEstadoIncidencias, useUnidades, useJurisdicciones, useSeveridades, useMedios, useTipoCasos, useTipoCasosByUnidad, useSubTipoCasos, useSubTipoCasosByTipo } from '@/hooks/useCatalogos';
import { useAreas } from '@/hooks/useCasos';
import EstadoBadge, { getEstadoDotColor } from '@/components/incidencias/EstadoBadge';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { ComboboxSearch } from '@/components/ui/combobox-search';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table';
import {
  Plus, ChevronLeft, ChevronRight,
  ChevronsLeft, ChevronsRight, Search, Filter, ChevronDown, X,
  CalendarDays, Tags, MapPinned, RotateCcw, Check,
} from 'lucide-react';
import { useQueryClient } from '@tanstack/react-query';
import toast from 'react-hot-toast';
import { formatDate } from '@/lib/date';
import type { FilterIncidenciaDto, Incidencia } from '@/types';

const PAGE_SIZES = [10, 20, 50, 100];

function SeveridadBadge({ descripcion }: { descripcion?: string }) {
  if (!descripcion) return <span className="text-gray-400 text-xs">-</span>;
  const d = descripcion.toLowerCase();
  let cls = 'text-xs font-semibold px-2 py-0.5 rounded-full ';
  if (d.includes('alt'))      cls += 'bg-red-100 text-red-700 dark:bg-red-900/30 dark:text-red-400';
  else if (d.includes('med')) cls += 'bg-yellow-100 text-yellow-700 dark:bg-yellow-900/30 dark:text-yellow-400';
  else if (d.includes('baj')) cls += 'bg-green-100 text-green-700 dark:bg-green-900/30 dark:text-green-400';
  else                        cls += 'bg-gray-100 text-gray-600 dark:bg-gray-700 dark:text-gray-400';
  return <span className={cls}>{descripcion}</span>;
}

type DropdownFilters = Pick<FilterIncidenciaDto, 'situacionId' | 'areaId' | 'unidadId' | 'jurisdiccionId' | 'severidadId' | 'medioId' | 'tipoCasoId' | 'subTipoCasoId' | 'fechaInicio' | 'fechaFin'>;

import { useIncidenciasStore } from '@/store/incidenciasStore';
import BarraHerramientas from '@/components/layout/BarraHerramientas';

const EMPTY_PENDING: DropdownFilters = {};

// Fechas en hora de Lima (YYYY-MM-DD)
function hoyLima() {
  return new Date().toLocaleDateString('sv-SE', { timeZone: 'America/Lima' });
}
function haceDias(n: number) {
  const d = new Date(hoyLima() + 'T12:00:00Z');
  d.setUTCDate(d.getUTCDate() - n);
  return d.toISOString().slice(0, 10);
}
function inicioDeMes() {
  return hoyLima().slice(0, 8) + '01';
}
const ddmm = (f?: string) => (f ? `${f.slice(8, 10)}/${f.slice(5, 7)}/${f.slice(0, 4)}` : '');

const CLAVES_FILTRO: (keyof DropdownFilters)[] = [
  'fechaInicio', 'fechaFin', 'areaId', 'unidadId', 'tipoCasoId', 'subTipoCasoId', 'situacionId', 'severidadId', 'medioId', 'jurisdiccionId',
];

/** Etiqueta y campo de un filtro, con el borde verde cuando tiene valor. */
function CampoFiltro({ label, activo, children, className = '' }: {
  label: string; activo?: boolean; children: React.ReactNode; className?: string;
}) {
  return (
    <div className={`min-w-0 ${className}`}>
      <label className={`text-xs block mb-1 font-medium ${activo ? 'text-green-700 dark:text-green-400' : 'text-gray-500 dark:text-gray-400'}`}>
        {label}
      </label>
      {children}
    </div>
  );
}
const campoActivo = 'border-green-500 dark:border-green-600 bg-green-50/50 dark:bg-green-900/10';

export default function IncidenciasPage() {
  const puedeRegistrar = useAuthStore((s) => s.acciones.includes('editar'));
  const router = useRouter();
  const qc = useQueryClient();

  const {
    filters, setFilters,
    pending, setPending,
    searchText, setSearchText,
    showFilters, setShowFilters,
    hasChanges, setHasChanges
  } = useIncidenciasStore();

  // Debounce solo para el buscador de texto
  useEffect(() => {
    const timer = setTimeout(() => {
      setFilters((f) => ({ ...f, search: searchText.trim() || undefined, page: 1 }));
    }, 400);
    return () => clearTimeout(timer);
  }, [searchText]);

  const { data, isLoading, isFetching } = useIncidencias(filters);
  const { data: estados }        = useEstadoIncidencias();
  const { data: areas }          = useAreas();
  const { data: unidades }       = useUnidades();
  const { data: jurisdicciones } = useJurisdicciones();
  const { data: severidades }    = useSeveridades();
  const { data: medios }         = useMedios();
  const { data: todosTipos }     = useTipoCasos();
  const { data: tiposPorUnidad } = useTipoCasosByUnidad(pending.unidadId);
  const tiposCaso = pending.unidadId ? tiposPorUnidad : todosTipos;
  const { data: todosSubtipos }   = useSubTipoCasos();
  const { data: subtiposPorTipo } = useSubTipoCasosByTipo(pending.tipoCasoId);
  const subtipos = pending.tipoCasoId ? subtiposPorTipo : todosSubtipos;

  useSocket({
    'nueva-incidencia': (inc: Incidencia) => {
      toast.success(`🚨 Nueva incidencia: ${inc.codigoIncidencia}`, { duration: 6000 });
      refrescarPronto(qc, ['incidencias']);
    },
    'incidencia-actualizada': () => {
      refrescarPronto(qc, ['incidencias']);
    },
  });

  function setPendingFilter(key: keyof DropdownFilters, value: string | number | undefined) {
    setPending((p) => ({ ...p, [key]: value }));
    setHasChanges(true);
  }

  function applyFilters() {
    setFilters((f) => ({ ...f, ...pending, page: 1 }));
    setHasChanges(false);
  }

  function clearFilters() {
    setPending(EMPTY_PENDING);
    setHasChanges(false);
    setSearchText('');
    setFilters({ page: 1, limit: filters.limit ?? 20 });
  }

  const incidencias = data?.data || [];
  const total       = data?.meta?.total      || 0;
  const totalPages  = data?.meta?.totalPages || 1;
  // Filtros ya aplicados, con nombre legible, para mostrarlos como etiquetas
  const filtrosAplicados = (() => {
    const lista: { clave: keyof DropdownFilters; texto: string }[] = [];
    const nombre = <T extends { id: number }>(arr: T[] | undefined, id: number | undefined, f: (x: T) => string | undefined) =>
      f(arr?.find((x) => x.id === id) ?? ({} as T)) ?? `#${id}`;
    if (filters.fechaInicio && filters.fechaFin) {
      lista.push({ clave: 'fechaInicio', texto: `Del ${ddmm(filters.fechaInicio)} al ${ddmm(filters.fechaFin)}` });
    } else if (filters.fechaInicio) {
      lista.push({ clave: 'fechaInicio', texto: `Desde ${ddmm(filters.fechaInicio)}` });
    } else if (filters.fechaFin) {
      lista.push({ clave: 'fechaFin', texto: `Hasta ${ddmm(filters.fechaFin)}` });
    }
    if (filters.areaId)         lista.push({ clave: 'areaId',         texto: `Área: ${nombre(areas, filters.areaId, (x) => x.nombre)}` });
    if (filters.unidadId)       lista.push({ clave: 'unidadId',       texto: `Unidad: ${nombre(unidades, filters.unidadId, (x) => x.descripcion)}` });
    if (filters.tipoCasoId)     lista.push({ clave: 'tipoCasoId',     texto: `Tipo: ${nombre(todosTipos, filters.tipoCasoId, (x) => x.descripcion)}` });
    if (filters.subTipoCasoId)  lista.push({ clave: 'subTipoCasoId',  texto: `Subtipo: ${nombre(todosSubtipos, filters.subTipoCasoId, (x) => x.descripcion)}` });
    if (filters.situacionId)    lista.push({ clave: 'situacionId',    texto: `Estado: ${nombre(estados, filters.situacionId, (x) => x.descripcion)}` });
    if (filters.severidadId)    lista.push({ clave: 'severidadId',    texto: `Severidad: ${nombre(severidades, filters.severidadId, (x) => x.descripcion)}` });
    if (filters.medioId)        lista.push({ clave: 'medioId',        texto: `Medio: ${nombre(medios, filters.medioId, (x: any) => x.codigo ? `${x.codigo} - ${x.descripcion ?? ''}` : x.descripcion)}` });
    if (filters.jurisdiccionId) lista.push({ clave: 'jurisdiccionId', texto: `Jurisdicción: ${nombre(jurisdicciones, filters.jurisdiccionId, (x) => x.nombre ?? x.descripcion)}` });
    return lista;
  })();

  function quitarFiltro(clave: keyof DropdownFilters) {
    // Las fechas se quitan juntas: es un solo rango
    const claves: (keyof DropdownFilters)[] = clave === 'fechaInicio' || clave === 'fechaFin' ? ['fechaInicio', 'fechaFin'] : [clave];
    const limpio = Object.fromEntries(claves.map((k) => [k, undefined]));
    setPending((p) => ({ ...p, ...limpio }));
    setFilters((f) => ({ ...f, ...limpio, page: 1 }));
  }

  function rangoRapido(desde: string, hasta: string) {
    setPending((p) => ({ ...p, fechaInicio: desde, fechaFin: hasta }));
    setHasChanges(true);
  }

  const porAplicar = CLAVES_FILTRO.filter((k) => (pending[k] ?? undefined) !== (filters[k] ?? undefined)).length;

  const currentPage = filters.page || 1;
  const limit       = filters.limit || 20;
  const startRow    = total === 0 ? 0 : (currentPage - 1) * limit + 1;
  const endRow      = Math.min(currentPage * limit, total);

  const rows = incidencias;

  return (
    <div className="h-full flex flex-col gap-3">

      {/* ── Barra: búsqueda + filtros + nueva ── */}
      <BarraHerramientas
        // Filtros aplicados: se quitan uno por uno (fila propia, no mueve el botón)
        debajo={filtrosAplicados.length > 0 && (
          <div className="flex flex-wrap items-center gap-1.5">
            {filtrosAplicados.map((f) => (
              <span key={f.clave}
                className="inline-flex items-center gap-1 pl-2.5 pr-1 py-0.5 rounded-full text-xs font-medium bg-green-50 dark:bg-green-900/25 text-green-800 dark:text-green-300 border border-green-200 dark:border-green-800">
                {f.texto}
                <button onClick={() => quitarFiltro(f.clave)} title="Quitar filtro"
                  className="p-0.5 rounded-full hover:bg-green-200/70 dark:hover:bg-green-800/60 transition-colors">
                  <X className="h-3 w-3" />
                </button>
              </span>
            ))}
            <button onClick={clearFilters}
              className="text-xs font-semibold text-gray-500 hover:text-red-600 dark:text-gray-400 dark:hover:text-red-400 px-1.5 transition-colors">
              Quitar todos
            </button>
          </div>
        )}
        acciones={puedeRegistrar &&
          <Button onClick={() => router.push('/incidencias/nueva')} className="bg-green-600 hover:bg-green-700">
            <Plus className="h-4 w-4 mr-1.5" /> Nueva incidencia
          </Button>
        }
      >
        <div className="relative flex-1 max-w-sm">
          <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-gray-400" />
          <Input
            placeholder="Buscar por código, tipo, dirección..."
            className="pl-9 h-9 text-sm"
            value={searchText}
            onChange={(e) => setSearchText(e.target.value)}
          />
        </div>
        <button
          onClick={() => setShowFilters((v) => !v)}
          aria-expanded={showFilters}
          className={`flex items-center gap-1.5 px-3 h-9 rounded-md border text-sm font-medium transition-colors
            ${showFilters || filtrosAplicados.length > 0
              ? 'bg-green-50 dark:bg-green-900/25 border-green-300 dark:border-green-700 text-green-700 dark:text-green-400'
              : 'border-gray-300 dark:border-gray-600 text-gray-600 dark:text-gray-400 hover:bg-gray-50 dark:hover:bg-gray-800'}`}
        >
          <Filter className="h-4 w-4" /> Filtros
          {filtrosAplicados.length > 0 && (
            <span className="ml-0.5 min-w-[20px] h-5 px-1.5 rounded-full bg-green-600 text-white text-[11px] font-bold flex items-center justify-center">
              {filtrosAplicados.length}
            </span>
          )}
          <ChevronDown className={`h-4 w-4 transition-transform duration-200 ${showFilters ? 'rotate-180' : ''}`} />
        </button>

      </BarraHerramientas>

      {/* ── Filtros expandibles (se abren con una transición de altura) ── */}
      <div className={`grid shrink-0 transition-[grid-template-rows,opacity] duration-300 ease-out ${showFilters ? 'grid-rows-[1fr] opacity-100' : 'grid-rows-[0fr] opacity-0 -mt-3'}`}>
        <div className="overflow-hidden min-h-0">
          <div className="rounded-xl border border-gray-200 dark:border-gray-700 bg-white dark:bg-gray-900 shadow-sm">
            <div className="p-4 grid grid-cols-1 lg:grid-cols-[minmax(0,1fr)_minmax(0,1.6fr)_minmax(0,1.6fr)] gap-4 lg:divide-x divide-gray-100 dark:divide-gray-800">

              {/* Periodo */}
              <section className="space-y-3 min-w-0">
                <h3 className="flex items-center gap-1.5 text-sm font-semibold text-gray-700 dark:text-gray-200">
                  <CalendarDays className="h-4 w-4 text-green-600" /> Periodo
                </h3>
                <div className="grid grid-cols-2 gap-2">
                  <CampoFiltro label="Desde" activo={!!pending.fechaInicio}>
                    <Input type="date" className={`h-9 text-sm ${pending.fechaInicio ? campoActivo : ''}`}
                      value={pending.fechaInicio ?? ''} max={pending.fechaFin || hoyLima()}
                      onChange={(e) => setPendingFilter('fechaInicio', e.target.value || undefined)} />
                  </CampoFiltro>
                  <CampoFiltro label="Hasta" activo={!!pending.fechaFin}>
                    <Input type="date" className={`h-9 text-sm ${pending.fechaFin ? campoActivo : ''}`}
                      value={pending.fechaFin ?? ''} min={pending.fechaInicio || undefined} max={hoyLima()}
                      onChange={(e) => setPendingFilter('fechaFin', e.target.value || undefined)} />
                  </CampoFiltro>
                </div>
                <div className="flex flex-wrap gap-1.5">
                  {[
                    { label: 'Hoy',          desde: hoyLima(),    hasta: hoyLima() },
                    { label: 'Últimos 7 días', desde: haceDias(6),  hasta: hoyLima() },
                    { label: 'Este mes',     desde: inicioDeMes(), hasta: hoyLima() },
                  ].map((r) => {
                    const activo = pending.fechaInicio === r.desde && pending.fechaFin === r.hasta;
                    return (
                      <button key={r.label} onClick={() => rangoRapido(r.desde, r.hasta)}
                        className={`px-2.5 py-1 rounded-full text-xs font-medium border transition-colors ${
                          activo
                            ? 'bg-green-600 border-green-600 text-white'
                            : 'border-gray-300 dark:border-gray-600 text-gray-600 dark:text-gray-300 hover:border-green-500 hover:text-green-700 dark:hover:text-green-400'
                        }`}>
                        {r.label}
                      </button>
                    );
                  })}
                </div>
              </section>

              {/* Clasificación */}
              <section className="space-y-3 min-w-0 lg:pl-4">
                <h3 className="flex items-center gap-1.5 text-sm font-semibold text-gray-700 dark:text-gray-200">
                  <Tags className="h-4 w-4 text-green-600" /> Clasificación
                </h3>
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
                  <CampoFiltro label="Unidad" activo={!!pending.unidadId}>
                    <ComboboxSearch
                      className={pending.unidadId ? campoActivo : ''}
                      options={[{ value: 0, label: 'Todas' }, ...(unidades?.map((u) => ({ value: u.id, label: u.descripcion ?? '' })) ?? [])]}
                      value={pending.unidadId ?? 0}
                      onChange={(v) => { setPendingFilter('unidadId', v === 0 ? undefined : v); setPendingFilter('tipoCasoId', undefined); setPendingFilter('subTipoCasoId', undefined); }}
                      placeholder="Todas"
                      searchPlaceholder="Buscar unidad..."
                    />
                  </CampoFiltro>
                  <CampoFiltro label="Tipo de caso" activo={!!pending.tipoCasoId}>
                    <ComboboxSearch
                      className={pending.tipoCasoId ? campoActivo : ''}
                      options={[{ value: 0, label: 'Todos' }, ...(tiposCaso?.map((t) => ({ value: t.id, label: t.codigo ? `${t.codigo} - ${t.descripcion ?? ''}` : (t.descripcion ?? '') })) ?? [])]}
                      value={pending.tipoCasoId ?? 0}
                      onChange={(v) => { setPendingFilter('tipoCasoId', v === 0 ? undefined : v); setPendingFilter('subTipoCasoId', undefined); }}
                      placeholder="Todos"
                      searchPlaceholder="Buscar tipo..."
                    />
                  </CampoFiltro>
                  <CampoFiltro label="Subtipo" activo={!!pending.subTipoCasoId}>
                    <ComboboxSearch
                      className={pending.subTipoCasoId ? campoActivo : ''}
                      options={[{ value: 0, label: 'Todos' }, ...(subtipos?.map((s) => ({ value: s.id, label: s.codigo ? `${s.codigo} - ${s.descripcion ?? ''}` : (s.descripcion ?? '') })) ?? [])]}
                      value={pending.subTipoCasoId ?? 0}
                      onChange={(v) => setPendingFilter('subTipoCasoId', v === 0 ? undefined : v)}
                      placeholder="Todos"
                      searchPlaceholder="Buscar subtipo..."
                    />
                  </CampoFiltro>
                </div>
              </section>

              {/* Estado y ubicación */}
              <section className="space-y-3 min-w-0 lg:pl-4">
                <h3 className="flex items-center gap-1.5 text-sm font-semibold text-gray-700 dark:text-gray-200">
                  <MapPinned className="h-4 w-4 text-green-600" /> Estado, área y ubicación
                </h3>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                  <CampoFiltro label="Estado" activo={!!pending.situacionId}>
                    <ComboboxSearch
                      className={pending.situacionId ? campoActivo : ''}
                      options={[{ value: 0, label: 'Todos' }, ...(estados?.map((e) => ({ value: e.id, label: e.descripcion ?? '' })) ?? [])]}
                      value={pending.situacionId ?? 0}
                      onChange={(v) => setPendingFilter('situacionId', v === 0 ? undefined : v)}
                      placeholder="Todos"
                      searchPlaceholder="Buscar estado..."
                    />
                  </CampoFiltro>
                  <CampoFiltro label="Área" activo={!!pending.areaId}>
                    <ComboboxSearch
                      className={pending.areaId ? campoActivo : ''}
                      options={[{ value: 0, label: 'Todas' }, ...(areas?.map((a) => ({ value: a.id, label: a.nombre })) ?? [])]}
                      value={pending.areaId ?? 0}
                      onChange={(v) => setPendingFilter('areaId', v === 0 ? undefined : v)}
                      placeholder="Todas"
                      searchPlaceholder="Buscar área..."
                    />
                  </CampoFiltro>
                  <CampoFiltro label="Severidad" activo={!!pending.severidadId}>
                    <ComboboxSearch
                      className={pending.severidadId ? campoActivo : ''}
                      options={[{ value: 0, label: 'Todas' }, ...(severidades?.map((s) => ({ value: s.id, label: s.descripcion ?? '' })) ?? [])]}
                      value={pending.severidadId ?? 0}
                      onChange={(v) => setPendingFilter('severidadId', v === 0 ? undefined : v)}
                      placeholder="Todas"
                      searchPlaceholder="Buscar severidad..."
                    />
                  </CampoFiltro>
                  <CampoFiltro label="Medio de reporte" activo={!!pending.medioId}>
                    <ComboboxSearch
                      className={pending.medioId ? campoActivo : ''}
                      options={[{ value: 0, label: 'Todos' }, ...(medios?.map((m: any) => ({ value: m.id, label: m.codigo ? `${m.codigo} - ${m.descripcion ?? ''}` : (m.descripcion ?? '') })) ?? [])]}
                      value={pending.medioId ?? 0}
                      onChange={(v) => setPendingFilter('medioId', v === 0 ? undefined : v)}
                      placeholder="Todos"
                      searchPlaceholder="Buscar medio..."
                    />
                  </CampoFiltro>
                  <CampoFiltro label="Jurisdicción" activo={!!pending.jurisdiccionId}>
                    <ComboboxSearch
                      className={pending.jurisdiccionId ? campoActivo : ''}
                      options={[{ value: 0, label: 'Todas' }, ...(jurisdicciones?.map((j) => ({ value: j.id, label: (j.nombre ?? j.descripcion) ?? '' })) ?? [])]}
                      value={pending.jurisdiccionId ?? 0}
                      onChange={(v) => setPendingFilter('jurisdiccionId', v === 0 ? undefined : v)}
                      placeholder="Todas"
                      searchPlaceholder="Buscar jurisdicción..."
                    />
                  </CampoFiltro>
                </div>
              </section>
            </div>

            {/* Pie: estado de los cambios y acciones */}
            <div className="flex flex-wrap items-center gap-3 px-4 py-3 border-t border-gray-100 dark:border-gray-800 bg-gray-50/60 dark:bg-gray-800/30 rounded-b-xl">
              <p className="text-xs text-gray-500 dark:text-gray-400">
                {hasChanges && porAplicar > 0
                  ? `${porAplicar} ${porAplicar === 1 ? 'cambio' : 'cambios'} sin aplicar`
                  : filtrosAplicados.length > 0
                    ? `${filtrosAplicados.length} ${filtrosAplicados.length === 1 ? 'filtro aplicado' : 'filtros aplicados'}`
                    : 'Sin filtros: se muestran todas las incidencias'}
              </p>
              <div className="ml-auto flex items-center gap-2">
                <button onClick={clearFilters}
                  className="h-9 px-3 text-sm inline-flex items-center gap-1.5 rounded-md text-gray-600 dark:text-gray-300 hover:bg-gray-100 dark:hover:bg-gray-800 transition-colors">
                  <RotateCcw className="h-3.5 w-3.5" /> Limpiar
                </button>
                <button onClick={applyFilters} disabled={!hasChanges}
                  className={`h-9 px-4 text-sm inline-flex items-center gap-1.5 rounded-md font-semibold transition-colors ${
                    hasChanges
                      ? 'bg-green-600 hover:bg-green-700 text-white shadow-sm'
                      : 'bg-gray-200 dark:bg-gray-700 text-gray-400 dark:text-gray-500 cursor-not-allowed'
                  }`}>
                  <Check className="h-4 w-4" /> Aplicar filtros
                </button>
              </div>
            </div>
          </div>
        </div>
      </div>

      {/* ── Tabla ── */}
      <div className="flex-1 min-h-0 border border-gray-200 dark:border-gray-700 rounded-lg shadow-sm flex flex-col dark:bg-gray-900">
        <div className="flex-1 min-h-0 overflow-y-auto rounded-t-lg">
          <Table className="w-full table-fixed">

            <colgroup>
              <col style={{ width: '110px' }} />
              <col style={{ width: '100px' }} />
              <col style={{ width: '100px' }} />
              <col style={{ width: '370px' }} />
              <col style={{ width: '280px' }} />
              <col style={{ width: '95px' }} />
              <col style={{ width: '85px' }} />
            </colgroup>

            <TableHeader className="sticky top-0 z-10">
              <TableRow className="bg-green-600 hover:bg-green-600">
                {['Código', 'Fecha/Hora', 'Unidad', 'Tipo de Caso', 'Dirección', 'Severidad', 'Estado'].map((label) => (
                  <TableHead key={label} className="text-white font-semibold text-sm whitespace-nowrap bg-green-600">
                    {label}
                  </TableHead>
                ))}
              </TableRow>
            </TableHeader>

            <TableBody>
              {isLoading ? (
                Array.from({ length: 8 }).map((_, i) => (
                  <TableRow key={i} className={i % 2 === 0 ? 'bg-white dark:bg-gray-900' : 'bg-gray-50 dark:bg-gray-800/40'}>
                    {[1,2,3,4,5,6,7].map((j) => (
                      <TableCell key={j}><div className="h-4 bg-gray-200 dark:bg-gray-700 rounded animate-pulse" /></TableCell>
                    ))}
                  </TableRow>
                ))
              ) : rows.length === 0 ? (
                <TableRow>
                  <TableCell colSpan={7} className="text-center py-12 text-gray-400 text-sm">
                    {searchText ? 'No hay resultados para la búsqueda.' : 'No hay datos disponibles.'}
                  </TableCell>
                </TableRow>
              ) : (
                rows.map((inc: Incidencia, idx: number) => {
                  const tipoCasoLabel = inc.tipoCaso
                    ? (inc.tipoCaso.codigo ? `${inc.tipoCaso.codigo} - ${inc.tipoCaso.descripcion ?? ''}` : inc.tipoCaso.descripcion ?? '')
                    : '';
                  const subtipoLabel = inc.subTipoCaso
                    ? (inc.subTipoCaso.codigo ? `${inc.subTipoCaso.codigo} - ${inc.subTipoCaso.descripcion ?? ''}` : inc.subTipoCaso.descripcion ?? '')
                    : '';
                  const tooltip = [
                    inc.codigoIncidencia,
                    tipoCasoLabel && `Tipo: ${tipoCasoLabel}`,
                    subtipoLabel  && `Subtipo: ${subtipoLabel}`,
                    inc.direccion && `Dirección: ${inc.direccion}`,
                    inc.situacion?.descripcion && `Estado: ${inc.situacion.descripcion}`,
                  ].filter(Boolean).join('\n');

                  return (
                  <TableRow
                    key={inc.id}
                    title={tooltip}
                    className={`cursor-pointer transition-colors hover:bg-green-50 dark:hover:bg-green-900/15 ${idx % 2 === 0 ? 'bg-white dark:bg-gray-900' : 'bg-gray-50/60 dark:bg-gray-800/40'}`}
                    onClick={() => router.push(`/incidencias/${inc.id}`)}
                  >
                    <TableCell className="py-2.5">
                      <div className="flex items-center gap-2">
                        <span
                          className="inline-block w-2 h-2 rounded-full flex-shrink-0"
                          style={{ backgroundColor: getEstadoDotColor(inc.situacion?.descripcion) }}
                        />
                        <span className="font-mono text-sm font-semibold text-gray-800 dark:text-gray-100 whitespace-nowrap">
                          {inc.codigoIncidencia || `#${inc.id}`}
                        </span>
                      </div>
                    </TableCell>

                    <TableCell className="text-sm text-gray-600 dark:text-gray-400 whitespace-nowrap py-2.5">
                      {formatDate(inc.registradoEn, 'dd/MM/yy HH:mm')}
                    </TableCell>

                    <TableCell className="text-sm text-gray-600 dark:text-gray-400 whitespace-nowrap py-2.5">
                      {inc.unidad?.descripcion || '-'}
                    </TableCell>

                    <TableCell className="text-sm text-gray-700 dark:text-gray-300 py-2.5 max-w-0">
                      <p className="truncate">
                        {tipoCasoLabel || '-'}
                        {subtipoLabel && <span className="text-gray-400 dark:text-gray-500"> · {subtipoLabel}</span>}
                      </p>
                    </TableCell>

                    <TableCell className="text-sm text-gray-600 py-2.5 max-w-0">
                      <p className="truncate">
                        {inc.direccion || '-'}
                      </p>
                    </TableCell>

                    <TableCell className="py-2.5 whitespace-nowrap">
                      <SeveridadBadge descripcion={inc.severidad?.descripcion} />
                    </TableCell>

                    <TableCell className="py-2.5 whitespace-nowrap">
                      <EstadoBadge estado={inc.situacion?.descripcion} />
                    </TableCell>
                  </TableRow>
                  );
                })
              )}
            </TableBody>
          </Table>
        </div>

        {/* Paginación */}
        {!isLoading && total > 0 && (
          <div className="flex items-center justify-end gap-4 px-4 py-2 border-t border-gray-200 dark:border-gray-700 bg-white dark:bg-gray-900 relative">
            {isFetching && (
              <span className="absolute left-4 text-xs text-gray-400 dark:text-gray-500 flex items-center gap-1.5">
                <span className="inline-block w-3 h-3 border-2 border-gray-300 dark:border-gray-600 border-t-green-500 rounded-full animate-spin" />
                Cargando...
              </span>
            )}
            <div className="flex items-center gap-2">
              <span className="text-sm text-gray-500 dark:text-gray-400 whitespace-nowrap">Filas por página:</span>
              <select
                value={limit}
                onChange={(e) => setFilters((f) => ({ ...f, limit: Number(e.target.value), page: 1 }))}
                className="h-7 text-sm border border-gray-300 dark:border-gray-600 rounded px-1 bg-white dark:bg-gray-800 dark:text-gray-300 focus:outline-none"
              >
                {PAGE_SIZES.map((s) => <option key={s} value={s}>{s}</option>)}
              </select>
            </div>
            <span className="text-sm text-gray-500 dark:text-gray-400 whitespace-nowrap">{startRow}–{endRow} de {total}</span>
            <div className="flex items-center gap-0.5">
              <button disabled={currentPage <= 1} onClick={() => setFilters((f) => ({ ...f, page: 1 }))}
                className="w-7 h-7 flex items-center justify-center rounded hover:bg-gray-100 dark:hover:bg-gray-800 disabled:opacity-30 disabled:cursor-not-allowed dark:text-gray-400">
                <ChevronsLeft className="h-4 w-4" />
              </button>
              <button disabled={currentPage <= 1} onClick={() => setFilters((f) => ({ ...f, page: (f.page||1) - 1 }))}
                className="w-7 h-7 flex items-center justify-center rounded hover:bg-gray-100 dark:hover:bg-gray-800 disabled:opacity-30 disabled:cursor-not-allowed dark:text-gray-400">
                <ChevronLeft className="h-4 w-4" />
              </button>
              <button disabled={currentPage >= totalPages} onClick={() => setFilters((f) => ({ ...f, page: (f.page||1) + 1 }))}
                className="w-7 h-7 flex items-center justify-center rounded hover:bg-gray-100 dark:hover:bg-gray-800 disabled:opacity-30 disabled:cursor-not-allowed dark:text-gray-400">
                <ChevronRight className="h-4 w-4" />
              </button>
              <button disabled={currentPage >= totalPages} onClick={() => setFilters((f) => ({ ...f, page: totalPages }))}
                className="w-7 h-7 flex items-center justify-center rounded hover:bg-gray-100 dark:hover:bg-gray-800 disabled:opacity-30 disabled:cursor-not-allowed dark:text-gray-400">
                <ChevronsRight className="h-4 w-4" />
              </button>
            </div>
          </div>
        )}
      </div></div>)}
