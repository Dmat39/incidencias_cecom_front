'use client';

import { useEffect, useRef } from 'react';
import { useRouter } from 'next/navigation';
import { useIncidenciasStats } from '@/hooks/useIncidencias';
import { refrescarPronto } from '@/lib/refrescar';
import { useSocket } from '@/hooks/useSocket';
import EstadoBadge from '@/components/incidencias/EstadoBadge';
import { Skeleton } from '@/components/ui/skeleton';
import NumeroAnimado from '@/components/ui/numero-animado';
import {
  PieChart, Pie, Cell, Tooltip, Legend, ResponsiveContainer, Label,
  BarChart, Bar, XAxis, YAxis, CartesianGrid,
  LineChart, Line, Area, AreaChart,
} from 'recharts';
import toast from 'react-hot-toast';
import { useQueryClient } from '@tanstack/react-query';
import { useTheme } from 'next-themes';
import { formatDate } from '@/lib/date';
import {
  AlertTriangle, Clock, CheckCircle, XCircle, TrendingUp,
  Sun, Sunset, Moon, ShieldAlert, Filter, X, CalendarDays, RefreshCw,
} from 'lucide-react';
import ResumenValidacion from '@/components/dashboard/ResumenValidacion';
import { useEstadoIncidencias, useTipoCasos, useSubTipoCasos } from '@/hooks/useCatalogos';
import { MultiSelectFilter } from '@/components/ui/multi-select-filter';
import { useAuthStore } from '@/store/authStore';
import { useDashboardStore } from '@/store/dashboardStore';
import { useIncidenciasStore } from '@/store/incidenciasStore';
import type { FilterIncidenciaDto, Incidencia } from '@/types';


// ── Zona horaria Lima ────────────────────────────────────────────────────────
function todayLima() {
  return new Date().toLocaleDateString('sv-SE', { timeZone: 'America/Lima' });
}
function getLast30DaysStart() {
  const today = todayLima();
  const ref = new Date(today + 'T12:00:00Z');
  ref.setDate(ref.getDate() - 29);
  return ref.toISOString().split('T')[0];
}
const TODAY = todayLima();

// ── Colores por estado ───────────────────────────────────────────────────────
function getEstadoColor(name: string): string {
  const n = name.toLowerCase();
  if (n.includes('pendiente')) return '#ef4444';
  if (n.includes('atendida'))  return '#22c55e';
  if (n.includes('atenci'))    return '#f59e0b';
  if (n.includes('cancelada')) return '#374151';
  return '#d1d5db';
}

// ── Helpers UI ───────────────────────────────────────────────────────────────
function KpiCard({ label, value, icon: Icon, color, bg, sub, destacado, activa, onClick }: {
  label: string; value: number | string; icon: any; color: string; bg: string; sub?: string;
  /** Clases de borde/fondo para los indicadores que requieren acción (pendientes, en atención). */
  destacado?: string;
  activa: boolean;
  onClick: () => void;
}) {
  return (
    <button type="button" onClick={onClick} aria-pressed={activa} className={`rounded-xl border p-5 flex items-center gap-4 text-left shadow-sm transition-shadow hover:shadow-md ${activa ? 'ring-2 ring-green-500' : ''} ${
      destacado ?? 'border-gray-200 dark:border-gray-700 bg-white dark:bg-gray-900'
    }`}>
      <div className={`p-3 rounded-xl ${bg} flex-shrink-0`}>
        <Icon className={`h-6 w-6 ${color}`} />
      </div>
      <div className="min-w-0">
        <p className={`font-bold leading-none ${destacado ? `text-3xl ${color}` : 'text-2xl text-gray-800 dark:text-gray-100'}`}><NumeroAnimado valor={value} /></p>
        <p className={`text-sm mt-0.5 ${destacado ? 'font-semibold text-gray-700 dark:text-gray-200' : 'text-gray-500 dark:text-gray-400'}`}>{label}</p>
        {sub && <p className="text-xs text-gray-400 dark:text-gray-500 mt-0.5">{sub}</p>}
      </div>
    </button>
  );
}

function SectionCard({ title, children, className = '' }: { title: string; children: React.ReactNode; className?: string }) {
  return (
    <div className={`overflow-x-clip rounded-xl border border-gray-200 dark:border-gray-700 bg-white dark:bg-gray-900 shadow-sm ${className}`}>
      <div className="px-5 py-3.5 border-b border-gray-100 dark:border-gray-800">
        <h3 className="text-sm font-semibold text-gray-700 dark:text-gray-200">{title}</h3>
      </div>
      <div className="p-5">{children}</div>
    </div>
  );
}

/** Fila con barra que filtra el panel (severidad y turno). */
function BarraFiltro({ nombre, valor, total, color, icono: Icono, activa, apagada, onClick }: {
  nombre: string; valor: number; total: number; color: string; icono: any; activa: boolean; apagada: boolean; onClick: () => void;
}) {
  const pct = total > 0 ? Math.round((valor / total) * 100) : 0;
  return (
    <button type="button" onClick={onClick} aria-pressed={activa}
      className={`-mx-2 block w-[calc(100%+1rem)] rounded-lg px-2 py-1.5 text-left transition-all hover:bg-gray-50 dark:hover:bg-gray-800 ${activa ? 'bg-gray-100 dark:bg-gray-800' : ''} ${apagada ? 'opacity-40' : ''}`}>
      <span className="mb-1 flex items-center justify-between">
        <span className="flex items-center gap-2">
          <Icono className="h-4 w-4" style={{ color }} />
          <span className="text-sm font-medium text-gray-700 dark:text-gray-300">{nombre}</span>
        </span>
        <span className="flex items-center gap-2">
          <span className="text-lg font-bold text-gray-800 dark:text-gray-100"><NumeroAnimado valor={valor} /></span>
          <span className="text-xs text-gray-400">{pct}%</span>
        </span>
      </span>
      <span className="block h-2 overflow-hidden rounded-full bg-gray-100 dark:bg-gray-700">
        <span className="block h-full rounded-full transition-all duration-500" style={{ width: `${pct}%`, backgroundColor: color }} />
      </span>
    </button>
  );
}

const TURNO_COLORS = { mañana: '#f59e0b', tarde: '#3b82f6', noche: '#8b5cf6' };
const SEV_COLORS: Record<string, string> = { alta: '#ef4444', media: '#f59e0b', baja: '#22c55e' };

function getSevColor(name: string) {
  const n = name.toLowerCase();
  if (n.includes('alt')) return SEV_COLORS.alta;
  if (n.includes('med')) return SEV_COLORS.media;
  if (n.includes('baj')) return SEV_COLORS.baja;
  return '#9ca3af';
}

// ── Componente principal ─────────────────────────────────────────────────────
export default function DashboardPage() {
  const router = useRouter();
  const qc = useQueryClient();
  const { resolvedTheme } = useTheme();
  const dark = resolvedTheme === 'dark';

  // Colores adaptativos para recharts
  const chartColors = {
    grid:    dark ? '#374151' : '#e5e7eb',
    tick:    dark ? '#9ca3af' : '#6b7280',
    tooltip: dark ? '#1f2937' : '#ffffff',
    tooltipBorder: dark ? '#374151' : '#e5e7eb',
    tooltipText: dark ? '#f3f4f6' : '#111827',
    legend:  dark ? '#f3f4f6' : '#111827',
  };

  const modulosPermitidos = useAuthStore((s) => s.modulosPermitidos);
  const puedeValidar = modulosPermitidos.includes('alertas');

  const {
    fechaInicio, fechaFin,
    pendingInicio, pendingFin, hasDateChanges,
    tipoCasoIds, subTipoCasoIds, panel, rangoAnterior,
    setPendingInicio, setPendingFin, setHasDateChanges,
    setTipoCasoIds, setSubTipoCasoIds, alternar, verDia, volverAlRango,
    applyDates, applyQuickRange, clearFilters,
  } = useDashboardStore();

  const { data: todosTipos }    = useTipoCasos();
  const { data: todosSubtipos } = useSubTipoCasos();
  const { data: estados }       = useEstadoIncidencias();

  // Subtipos agrupados: primero los del tipo seleccionado, luego el resto
  const subtipoGroups = (() => {
    const all = todosSubtipos ?? [];
    if (tipoCasoIds.length === 0) return undefined; // sin tipos → lista plana
    const delTipo  = all.filter((s) => s.tipoCasoId && tipoCasoIds.includes(s.tipoCasoId));
    const otros    = all.filter((s) => !s.tipoCasoId || !tipoCasoIds.includes(s.tipoCasoId));
    const grupos = [];
    if (delTipo.length > 0) grupos.push({ label: 'De los tipos seleccionados', options: delTipo.map((s) => ({ id: s.id, label: s.descripcion ?? '' })) });
    if (otros.length   > 0) grupos.push({ label: 'Otros subtipos',             options: otros.map((s)    => ({ id: s.id, label: s.descripcion ?? '' })) });
    return grupos;
  })();

  // ── En todo el panel: un clic filtra, doble clic abre esas incidencias en Registro general ──
  type Ranking = 'tipo' | 'subtipo';
  const clicPendiente = useRef<ReturnType<typeof setTimeout> | null>(null);
  useEffect(() => () => { if (clicPendiente.current) clearTimeout(clicPendiente.current); }, []);

  function idDeBarra(ranking: Ranking, barra: { id?: number; name?: string }) {
    if (barra?.id) return barra.id;
    // Respaldo si el backend aún no envía el id: se busca por nombre
    const lista = ranking === 'tipo' ? todosTipos : todosSubtipos;
    return lista?.find((x) => x.descripcion === barra?.name)?.id;
  }

  function filtrarPanel(ranking: Ranking, id: number) {
    if (ranking === 'tipo') {
      const yaSolo = tipoCasoIds.length === 1 && tipoCasoIds[0] === id;
      setTipoCasoIds(yaSolo ? [] : [id]);
      setSubTipoCasoIds([]);
    } else {
      const yaSolo = subTipoCasoIds.length === 1 && subTipoCasoIds[0] === id;
      setSubTipoCasoIds(yaSolo ? [] : [id]);
    }
  }

  /** Abre Registro general con lo que ya está filtrado en el panel más lo que se tocó. */
  function abrirEnIncidencias(tocado: Partial<FilterIncidenciaDto>) {
    const { turno, ...delPanel } = panel;
    const filtro = {
      ...delPanel,
      ...(tipoCasoIds.length === 1 && { tipoCasoId: tipoCasoIds[0] }),
      ...(subTipoCasoIds.length === 1 && { subTipoCasoId: subTipoCasoIds[0] }),
      fechaInicio, fechaFin, ...tocado,
    };
    const inc = useIncidenciasStore.getState();
    inc.setPending(filtro);
    inc.setHasChanges(false);
    inc.setSearchText('');
    inc.setShowFilters(true);
    inc.setFilters((prev) => ({ page: 1, limit: prev.limit ?? 20, ...filtro }));
    if (turno) toast('Registro general no separa por turno: verás los tres turnos', { icon: 'ℹ️' });
    router.push('/incidencias');
  }

  function alClic(filtrar: () => void, abrir?: () => void) {
    if (!abrir) return filtrar();
    if (clicPendiente.current) {
      // Segundo clic a tiempo: es doble clic
      clearTimeout(clicPendiente.current);
      clicPendiente.current = null;
      abrir();
      return;
    }
    clicPendiente.current = setTimeout(() => {
      clicPendiente.current = null;
      filtrar();
    }, 250);
  }

  function onClicBarra(ranking: Ranking, datos: any) {
    const id = idDeBarra(ranking, datos?.payload ?? datos);
    if (id) alClic(() => filtrarPanel(ranking, id), () => abrirEnIncidencias(ranking === 'tipo' ? { tipoCasoId: id } : { subTipoCasoId: id }));
  }

  const clicEstado = (id?: number | null) => {
    if (id) alClic(() => alternar('situacionId', id), () => abrirEnIncidencias({ situacionId: id }));
  };
  const idEstado = (nombre: string) => estados?.find((e) => e.descripcion === nombre)?.id;

  const { data: stats, isLoading, isFetching, isPlaceholderData, dataUpdatedAt } = useIncidenciasStats(fechaInicio, fechaFin, tipoCasoIds, subTipoCasoIds, panel);
  // Cambió un filtro y los datos nuevos aún no llegan
  const actualizando = isPlaceholderData && isFetching;

  useSocket({
    'nueva-incidencia': (inc: Incidencia) => {
      toast.success(`Nueva incidencia: ${inc.codigoIncidencia || 'Sin código'}`, { duration: 5000 });
      refrescarPronto(qc, ['incidencias']);
    },
  });

  const suma = (lista: { value: number }[] = []) => lista.reduce((n, x) => n + x.value, 0);
  // Las tarjetas cuentan todos los estados aunque se haya elegido uno
  const totalEstados = suma(stats?.byEstado);
  const tasaRespuesta = totalEstados > 0 ? Math.round(((stats.atendidas ?? 0) / totalEstados) * 100) : 0;

  // El panel no muestra la severidad "Crítica" (se pidió quitarla de la tarjeta)
  const bySeveridadPanel = (stats?.bySeveridad ?? []).filter(
    (s: { name: string }) => !/cr[ií]tic/i.test(s.name),
  );

  const byArea: { id: number; nombre: string; value: number }[] = stats?.byArea ?? [];
  const totalAreas = suma(byArea);

  const byEstadoFiltered = (stats?.byEstado || []).filter(
    (e: { name: string }) => e.name.toLowerCase() !== 'sin estado',
  );

  const porTurno = stats?.porTurno
    ? [
        { id: 'mañana' as const, name: 'Mañana', value: stats.porTurno.mañana,  color: TURNO_COLORS.mañana,  icon: Sun },
        { id: 'tarde' as const, name: 'Tarde',  value: stats.porTurno.tarde,   color: TURNO_COLORS.tarde,   icon: Sunset },
        { id: 'noche' as const, name: 'Noche',  value: stats.porTurno.noche,   color: TURNO_COLORS.noche,   icon: Moon },
      ]
    : [];

  const quickBtn = 'px-3 py-1.5 rounded-lg text-xs font-semibold transition-colors border';
  const quickBtnActive = 'bg-green-600 text-white border-green-600';
  const quickBtnIdle   = 'bg-white dark:bg-gray-800 text-gray-600 dark:text-gray-300 border-gray-300 dark:border-gray-600 hover:border-green-500 hover:text-green-600';

  // Todo lo elegido, cada cosa con su forma de quitarla
  const elegidos: { texto?: string; quitar: () => void }[] = [
    ...(rangoAnterior ? [{ texto: `Solo ${fechaInicio.split('-').reverse().join('/')}`, quitar: volverAlRango }] : []),
    ...(panel.areaId ? [{ texto: byArea.find((a) => a.id === panel.areaId)?.nombre, quitar: () => alternar('areaId', undefined) }] : []),
    ...(panel.situacionId ? [{ texto: estados?.find((e) => e.id === panel.situacionId)?.descripcion, quitar: () => alternar('situacionId', undefined) }] : []),
    ...(panel.severidadId ? [{ texto: `Severidad ${stats?.bySeveridad?.find((x: { id: number }) => x.id === panel.severidadId)?.name ?? ''}`, quitar: () => alternar('severidadId', undefined) }] : []),
    ...(panel.turno ? [{ texto: `Turno ${panel.turno}`, quitar: () => alternar('turno', undefined) }] : []),
    ...(tipoCasoIds.length ? [{ texto: `${tipoCasoIds.length} ${tipoCasoIds.length === 1 ? 'tipo' : 'tipos'}`, quitar: () => { setTipoCasoIds([]); setSubTipoCasoIds([]); } }] : []),
    ...(subTipoCasoIds.length ? [{ texto: `${subTipoCasoIds.length} ${subTipoCasoIds.length === 1 ? 'subtipo' : 'subtipos'}`, quitar: () => setSubTipoCasoIds([]) }] : []),
  ];

  const rangeLabel = fechaInicio === fechaFin ? fechaInicio : `${fechaInicio} → ${fechaFin}`;
  const horaActualizacion = dataUpdatedAt
    ? new Date(dataUpdatedAt).toLocaleTimeString('es-PE', { hour: '2-digit', minute: '2-digit', timeZone: 'America/Lima' })
    : null;

  return (
    <div className="space-y-5">

      {/* ── Barra de filtros ───────────────────────────────────────────── */}
      <div className="rounded-xl border border-gray-200 dark:border-gray-700 bg-white dark:bg-gray-900 shadow-sm px-4 py-3 flex flex-wrap items-center gap-x-4 gap-y-3">
        {/* Fechas */}
        <div className="flex flex-wrap items-center gap-2">
          <CalendarDays className="h-4 w-4 text-gray-400 shrink-0" />
          <div className="flex items-center gap-1.5">
            <label className="text-xs text-gray-500 dark:text-gray-400 font-medium">Desde</label>
            <input type="date" value={pendingInicio} max={pendingFin}
              onChange={(e) => { setPendingInicio(e.target.value); setHasDateChanges(true); }}
              className="border border-gray-300 dark:border-gray-600 rounded-lg px-2.5 py-1.5 text-xs bg-white dark:bg-gray-800 dark:text-gray-200 focus:outline-none focus:ring-2 focus:ring-green-500"
            />
          </div>
          <div className="flex items-center gap-1.5">
            <label className="text-xs text-gray-500 dark:text-gray-400 font-medium">Hasta</label>
            <input type="date" value={pendingFin} min={pendingInicio} max={TODAY}
              onChange={(e) => { setPendingFin(e.target.value); setHasDateChanges(true); }}
              className="border border-gray-300 dark:border-gray-600 rounded-lg px-2.5 py-1.5 text-xs bg-white dark:bg-gray-800 dark:text-gray-200 focus:outline-none focus:ring-2 focus:ring-green-500"
            />
          </div>
          <button
            onClick={applyDates}
            disabled={!hasDateChanges}
            className={`px-3 py-1.5 rounded-lg text-xs font-semibold transition-colors border ${
              hasDateChanges
                ? 'bg-green-600 text-white border-green-600 hover:bg-green-700'
                : 'bg-gray-100 dark:bg-gray-700 text-gray-400 dark:text-gray-500 border-gray-200 dark:border-gray-600 cursor-not-allowed'
            }`}
          >
            Aplicar
          </button>
          <div className="flex gap-1.5">
            {[
              { label: 'Hoy',     fn: () => applyQuickRange(TODAY, TODAY) },
              { label: '30 días', fn: () => applyQuickRange(getLast30DaysStart(), TODAY) },
            ].map(({ label, fn }) => (
              <button key={label} onClick={fn} className={`${quickBtn} ${quickBtnIdle}`}>{label}</button>
            ))}
          </div>
        </div>

        <span className="hidden lg:block h-6 w-px bg-gray-200 dark:bg-gray-700" aria-hidden />

        {/* Tipo y subtipo */}
        <div className="flex items-center gap-1.5 flex-wrap">
            <Filter className="h-3.5 w-3.5 text-gray-400 shrink-0" />
            <MultiSelectFilter
              options={(todosTipos ?? []).map((t) => ({ id: t.id, label: t.codigo ? `${t.codigo} - ${t.descripcion ?? ''}` : (t.descripcion ?? '') }))}
              selected={tipoCasoIds}
              onChange={(ids) => { setTipoCasoIds(ids); setSubTipoCasoIds([]); }}
              placeholder="Tipo de caso"
              singularLabel="tipo"
              pluralLabel="tipos"
            />
            <MultiSelectFilter
              options={subtipoGroups ? undefined : (todosSubtipos ?? []).map((s) => ({ id: s.id, label: s.codigo ? `${s.codigo} - ${s.descripcion ?? ''}` : (s.descripcion ?? '') }))}
              groups={subtipoGroups}
              selected={subTipoCasoIds}
              onChange={setSubTipoCasoIds}
              placeholder="Subtipo"
              singularLabel="subtipo"
              pluralLabel="subtipos"
            />
        </div>

        {/* Periodo y última actualización */}
        <div className="ml-auto flex items-center gap-3 text-xs text-gray-500 dark:text-gray-400">
          <span className="font-medium text-gray-600 dark:text-gray-300">{rangeLabel}</span>
          {horaActualizacion && (
            <span className="flex items-center gap-1.5" title="Se actualiza sola al llegar una incidencia nueva">
              <RefreshCw className={`h-3.5 w-3.5 ${isFetching ? 'animate-spin text-green-600' : ''}`} />
              Actualizado {horaActualizacion}
            </span>
          )}
        </div>
      </div>

      {/* Banner filtro activo */}
      {elegidos.length > 0 && (
        <div className="flex flex-wrap items-center gap-2 px-4 py-2 rounded-lg bg-green-50 dark:bg-green-900/20 border border-green-200 dark:border-green-800 text-xs text-green-700 dark:text-green-400">
          <Filter className="h-3.5 w-3.5 shrink-0" />
          <span>Filtrado por:</span>
          {elegidos.map((e) => (
            <button key={e.texto} onClick={e.quitar} title="Quitar este filtro"
              className="flex items-center gap-1 rounded-full bg-green-100 px-2.5 py-0.5 font-semibold hover:bg-green-200 dark:bg-green-900/40 dark:hover:bg-green-900/70">
              {e.texto} <X className="h-3 w-3" />
            </button>
          ))}
          <button
            onClick={clearFilters}
            className="ml-auto flex items-center gap-1 text-xs text-red-500 hover:text-red-600 dark:text-red-400 dark:hover:text-red-300 font-semibold transition-colors"
          >
            <X className="h-3 w-3" />
            Limpiar filtros
          </button>
        </div>
      )}

      {/* Mientras llegan los datos del nuevo filtro, el contenido se atenúa
          un instante en lugar de reemplazarse por esqueletos */}
      <div className={`space-y-5 transition-opacity duration-300 ${actualizando ? 'opacity-60' : 'opacity-100'}`}>
      {/* ── KPIs principales ───────────────────────────────────────────── */}
      {isLoading ? (
        <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-5 gap-4">
          {[...Array(5)].map((_, i) => <Skeleton key={i} className="h-24 rounded-xl" />)}
        </div>
      ) : (
        <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-5 gap-4">
          <KpiCard activa={!!panel.situacionId && panel.situacionId === idEstado('PENDIENTE')} onClick={() => clicEstado(idEstado('PENDIENTE'))}
            label="Pendientes"          value={stats?.pendientes ?? 0} icon={Clock}         color="text-red-600 dark:text-red-400"     bg="bg-red-100 dark:bg-red-900/40"
            destacado="border-red-300 dark:border-red-800 border-l-4 border-l-red-500 bg-red-50/60 dark:bg-red-950/30" sub="Requieren atención" />
          <KpiCard activa={!!panel.situacionId && panel.situacionId === idEstado('EN ATENCIÓN')} onClick={() => clicEstado(idEstado('EN ATENCIÓN'))}
            label="En atención"         value={stats?.enAtencion ?? 0} icon={XCircle}       color="text-amber-600 dark:text-amber-400" bg="bg-amber-100 dark:bg-amber-900/40"
            destacado="border-amber-300 dark:border-amber-800 border-l-4 border-l-amber-500 bg-amber-50/60 dark:bg-amber-950/30" sub="En curso" />
          <KpiCard activa={false} onClick={() => alClic(() => alternar('situacionId', undefined), () => abrirEnIncidencias({ situacionId: undefined }))}
            label="Total incidencias"  value={totalEstados}      icon={AlertTriangle} color="text-blue-600 dark:text-blue-400"   bg="bg-blue-50 dark:bg-blue-900/20" />
          <KpiCard activa={!!panel.situacionId && panel.situacionId === idEstado('ATENDIDA')} onClick={() => clicEstado(idEstado('ATENDIDA'))}
            label="Atendidas"           value={stats?.atendidas ?? 0}  icon={CheckCircle}   color="text-green-600 dark:text-green-400"  bg="bg-green-50 dark:bg-green-900/20" />
          <KpiCard activa={!!panel.situacionId && panel.situacionId === idEstado('ATENDIDA')} onClick={() => clicEstado(idEstado('ATENDIDA'))}
            label="Tasa de respuesta"   value={`${tasaRespuesta}%`}   icon={TrendingUp}    color="text-purple-600 dark:text-purple-400" bg="bg-purple-50 dark:bg-purple-900/20" sub="Incidencias atendidas" />
        </div>
      )}


      {/* ── Por área: salen de la base, una subgerencia nueva aparece sola ── */}
      {byArea.length > 1 && (
        <SectionCard title="Incidencias por área">
          <div className="grid gap-3" style={{ gridTemplateColumns: 'repeat(auto-fit, minmax(200px, 1fr))' }}>
            {byArea.map((a) => {
              const activa = a.id === panel.areaId;
              const pct = totalAreas > 0 ? (a.value / totalAreas) * 100 : 0;
              return (
                <button key={a.id} onClick={() => alClic(() => alternar('areaId', a.id), () => abrirEnIncidencias({ areaId: a.id }))} aria-pressed={activa}
                  className={`rounded-lg border p-3 text-left transition-colors ${activa
                    ? 'border-green-500 bg-green-50 ring-1 ring-green-500 dark:bg-green-900/20'
                    : 'border-gray-200 hover:border-green-400 dark:border-gray-700'}`}>
                  <span className="flex items-baseline justify-between gap-2">
                    <span className="text-sm font-medium text-gray-700 dark:text-gray-200">{a.nombre}</span>
                    <span className="text-xs text-gray-500 dark:text-gray-400">{pct > 0 && pct < 1 ? '<1' : Math.round(pct)}%</span>
                  </span>
                  <span className="mt-1 block text-2xl font-bold text-gray-800 dark:text-gray-100"><NumeroAnimado valor={a.value} /></span>
                  <span className="mt-2 block h-1.5 overflow-hidden rounded-full bg-gray-100 dark:bg-gray-800">
                    <span className="block h-full rounded-full bg-green-500 transition-all duration-500" style={{ width: `${pct}%` }} />
                  </span>
                </button>
              );
            })}
          </div>
        </SectionCard>
      )}

      {/* ── Fila: Severidad + Turno + Estado ───────────────────────────── */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-5">

        {/* Severidad */}
        <SectionCard title="Incidencias por severidad">
          {isLoading ? <Skeleton className="h-32" /> : (
            <div className="space-y-4">
              {bySeveridadPanel.length === 0 && (
                <p className="text-center text-gray-400 text-sm py-4">Sin datos</p>
              )}
              {bySeveridadPanel.map((x: { id: number; name: string; value: number }) => (
                <BarraFiltro key={x.id} nombre={x.name} valor={x.value} total={suma(stats.bySeveridad)} color={getSevColor(x.name)} icono={ShieldAlert}
                  activa={panel.severidadId === x.id} apagada={!!panel.severidadId && panel.severidadId !== x.id}
                  onClick={() => alClic(() => alternar('severidadId', x.id), () => abrirEnIncidencias({ severidadId: x.id }))} />
              ))}
            </div>
          )}
        </SectionCard>

        {/* Por Turno */}
        <SectionCard title="Incidencias por turno">
          {isLoading ? <Skeleton className="h-32" /> : (
            <div className="space-y-4">
              {porTurno.map((x) => (
                <BarraFiltro key={x.id} nombre={x.name} valor={x.value} total={suma(porTurno)} color={x.color} icono={x.icon}
                  activa={panel.turno === x.id} apagada={!!panel.turno && panel.turno !== x.id} onClick={() => alClic(() => alternar('turno', x.id))} />
              ))}
            </div>
          )}
        </SectionCard>

        {/* Distribución por estado */}
        <SectionCard title="Distribución por estado">
          {isLoading ? <Skeleton className="h-48" /> : (
            <ResponsiveContainer width="100%" height={210}>
              <PieChart>
                <Pie data={byEstadoFiltered} cx="50%" cy="50%" innerRadius={52} outerRadius={78} paddingAngle={3} dataKey="value" cursor="pointer" onClick={(d) => clicEstado(d?.payload?.id ?? d?.id)}
                  animationDuration={450} animationEasing="ease-out">
                  {byEstadoFiltered.map((e: { id: number; name: string }) => (
                    <Cell key={e.id} fill={getEstadoColor(e.name)} fillOpacity={panel.situacionId && panel.situacionId !== e.id ? 0.25 : 1} />
                  ))}
                  {/* Porcentaje atendido en el centro del anillo */}
                  <Label
                    position="center"
                    content={({ viewBox }) => {
                      const { cx, cy } = (viewBox ?? {}) as { cx?: number; cy?: number };
                      if (cx == null || cy == null) return null;
                      return (
                        <g>
                          <text x={cx} y={cy - 4} textAnchor="middle" dominantBaseline="central"
                            style={{ fontSize: 22, fontWeight: 700, fill: chartColors.tooltipText }}>
                            <NumeroAnimado valor={`${tasaRespuesta}%`} />
                          </text>
                          <text x={cx} y={cy + 16} textAnchor="middle" dominantBaseline="central"
                            style={{ fontSize: 10, fill: chartColors.tick }}>
                            atendidas
                          </text>
                        </g>
                      );
                    }}
                  />
                </Pie>
                <Tooltip
                  formatter={(v: number) => [v, 'Incidencias']}
                  contentStyle={{ backgroundColor: chartColors.tooltip, border: `1px solid ${chartColors.tooltipBorder}`, borderRadius: 8 }}
                  labelStyle={{ color: chartColors.tooltipText }}
                  itemStyle={{ color: chartColors.tooltipText }}
                />
                <Legend iconSize={10} verticalAlign="bottom" onClick={(d: any) => clicEstado(d?.payload?.id)} formatter={(v) => <span style={{ color: chartColors.legend }}>{v}</span>} wrapperStyle={{ fontSize: 12, fontWeight: 500, cursor: 'pointer' }} />
              </PieChart>
            </ResponsiveContainer>
          )}
        </SectionCard>
      </div>

      {/* ── Tendencia diaria ────────────────────────────────────────────── */}
      {(stats?.tendencia ?? []).length > 1 && (
        <SectionCard title="Tendencia diaria de incidencias">
          {isLoading ? <Skeleton className="h-48" /> : (
            <ResponsiveContainer width="100%" height={180}>
              <AreaChart data={stats.tendencia} style={{ cursor: 'pointer' }}
                onClick={(e) => { const dia = e?.activeLabel; if (dia) alClic(() => verDia(dia), () => abrirEnIncidencias({ fechaInicio: dia, fechaFin: dia })); }} margin={{ top: 5, right: 10, left: -20, bottom: 0 }}>
                <defs>
                  <linearGradient id="gradGreen" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="5%"  stopColor="#22c55e" stopOpacity={dark ? 0.4 : 0.3} />
                    <stop offset="95%" stopColor="#22c55e" stopOpacity={0} />
                  </linearGradient>
                </defs>
                <CartesianGrid strokeDasharray="3 3" stroke={chartColors.grid} />
                <XAxis dataKey="fecha" tick={{ fontSize: 11, fill: chartColors.tick }} tickFormatter={(v) => v.slice(5)} />
                <YAxis tick={{ fontSize: 11, fill: chartColors.tick }} allowDecimals={false} />
                <Tooltip
                  labelFormatter={(v) => `Fecha: ${v}`}
                  formatter={(v: number) => [v, 'Incidencias']}
                  contentStyle={{ backgroundColor: chartColors.tooltip, border: `1px solid ${chartColors.tooltipBorder}`, borderRadius: 8 }}
                  labelStyle={{ color: chartColors.tooltipText }}
                  itemStyle={{ color: chartColors.tooltipText }}
                />
                <Area type="monotone" dataKey="total" stroke="#16a34a" strokeWidth={2} fill="url(#gradGreen)" dot={{ r: 3, fill: '#16a34a' }}
                  animationDuration={450} animationEasing="ease-out" />
              </AreaChart>
            </ResponsiveContainer>
          )}
        </SectionCard>
      )}

      {/* ── Top Tipos y Subtipos ────────────────────────────────────────── */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">

        {/* Top tipos de caso */}
        <SectionCard title="Top tipos de incidencia">
          {isLoading ? <Skeleton className="h-56" /> : (stats?.byTipoCaso ?? []).length === 0 ? (
            <p className="text-center text-gray-400 dark:text-gray-500 text-sm py-8">Sin datos</p>
          ) : (
            <>
            <ResponsiveContainer width="100%" height={220}>
              <BarChart data={stats.byTipoCaso} layout="vertical" margin={{ top: 0, right: 20, left: 10, bottom: 0 }}>
                <CartesianGrid strokeDasharray="3 3" horizontal={false} stroke={chartColors.grid} />
                <XAxis type="number" tick={{ fontSize: 11, fill: chartColors.tick }} allowDecimals={false} />
                <YAxis type="category" dataKey="name" width={130} tick={{ fontSize: 10, fill: chartColors.tick }} tickFormatter={(v) => v.length > 18 ? v.slice(0, 18) + '…' : v} />
                <Tooltip
                  formatter={(v: number) => [v, 'Incidencias']}
                  contentStyle={{ backgroundColor: chartColors.tooltip, border: `1px solid ${chartColors.tooltipBorder}`, borderRadius: 8 }}
                  labelStyle={{ color: chartColors.tooltipText }}
                  itemStyle={{ color: chartColors.tooltipText }}
                />
                <Bar dataKey="value" fill="#16a34a" radius={[0, 4, 4, 0]} cursor="pointer" onClick={(d) => onClicBarra('tipo', d)}
                  animationDuration={450} animationEasing="ease-out">
                  {stats.byTipoCaso.map((b: { id?: number; name: string }) => {
                    const id = idDeBarra('tipo', b);
                    const apagada = tipoCasoIds.length > 0 && !(id && tipoCasoIds.includes(id));
                    return <Cell key={b.name} fill="#16a34a" fillOpacity={apagada ? 0.25 : 1} style={{ transition: 'fill-opacity 200ms' }} />;
                  })}
                </Bar>
              </BarChart>
            </ResponsiveContainer>
            </>
          )}
        </SectionCard>

        {/* Top subtipos */}
        <SectionCard title="Top subtipos de incidencia">
          {isLoading ? <Skeleton className="h-56" /> : (stats?.bySubTipoCaso ?? []).length === 0 ? (
            <p className="text-center text-gray-400 dark:text-gray-500 text-sm py-8">Sin datos</p>
          ) : (
            <>
            <ResponsiveContainer width="100%" height={220}>
              <BarChart data={stats.bySubTipoCaso} layout="vertical" margin={{ top: 0, right: 20, left: 10, bottom: 0 }}>
                <CartesianGrid strokeDasharray="3 3" horizontal={false} stroke={chartColors.grid} />
                <XAxis type="number" tick={{ fontSize: 11, fill: chartColors.tick }} allowDecimals={false} />
                <YAxis type="category" dataKey="name" width={130} tick={{ fontSize: 10, fill: chartColors.tick }} tickFormatter={(v) => v.length > 18 ? v.slice(0, 18) + '…' : v} />
                <Tooltip
                  formatter={(v: number) => [v, 'Incidencias']}
                  contentStyle={{ backgroundColor: chartColors.tooltip, border: `1px solid ${chartColors.tooltipBorder}`, borderRadius: 8 }}
                  labelStyle={{ color: chartColors.tooltipText }}
                  itemStyle={{ color: chartColors.tooltipText }}
                />
                <Bar dataKey="value" fill="#2563eb" radius={[0, 4, 4, 0]} cursor="pointer" onClick={(d) => onClicBarra('subtipo', d)}
                  animationDuration={450} animationEasing="ease-out">
                  {stats.bySubTipoCaso.map((b: { id?: number; name: string }) => {
                    const id = idDeBarra('subtipo', b);
                    const apagada = subTipoCasoIds.length > 0 && !(id && subTipoCasoIds.includes(id));
                    return <Cell key={b.name} fill="#2563eb" fillOpacity={apagada ? 0.25 : 1} style={{ transition: 'fill-opacity 200ms' }} />;
                  })}
                </Bar>
              </BarChart>
            </ResponsiveContainer>
            </>
          )}
        </SectionCard>
      </div>

      {/* ── Últimas incidencias ─────────────────────────────────────────── */}
      <SectionCard title="Últimas incidencias registradas">
        <div className="flex items-center justify-between mb-3 -mt-1">
          <span className="text-xs text-gray-400">Mostrando las 8 más recientes</span>
          <button onClick={() => router.push('/incidencias')}
            className="text-xs text-green-600 dark:text-green-400 font-semibold hover:underline">
            Ver todas →
          </button>
        </div>
        {isLoading ? (
          <div className="space-y-2">{[...Array(4)].map((_, i) => <Skeleton key={i} className="h-12" />)}</div>
        ) : (stats?.recientes ?? []).length === 0 ? (
          <p className="text-center text-gray-400 text-sm py-6">No hay incidencias en el período</p>
        ) : (
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
            {(stats.recientes ?? []).map((inc: any) => {
              const tipoLabel = inc.tipoCaso?.codigo
                ? `${inc.tipoCaso.codigo} - ${inc.tipoCaso.descripcion ?? ''}`
                : (inc.tipoCaso?.descripcion || 'Sin tipo');
              const subtipoLabel = inc.subTipoCaso?.descripcion ?? '';
              const cardTooltip = [
                inc.codigoIncidencia,
                `Tipo: ${tipoLabel}`,
                subtipoLabel && `Subtipo: ${subtipoLabel}`,
                inc.direccion && `Dirección: ${inc.direccion}`,
                inc.situacion?.descripcion && `Estado: ${inc.situacion.descripcion}`,
              ].filter(Boolean).join('\n');

              return (
              <div key={inc.id} title={cardTooltip} onClick={() => router.push(`/incidencias/${inc.id}`)}
                className="flex items-center justify-between px-3 py-2.5 rounded-lg border border-gray-100 dark:border-gray-800 bg-gray-50 dark:bg-gray-800/50 hover:border-green-300 dark:hover:border-green-700 cursor-pointer transition-colors group">
                <div className="flex-1 min-w-0">
                  <p className="text-sm font-semibold text-gray-800 dark:text-gray-100 font-mono group-hover:text-green-700 dark:group-hover:text-green-400">
                    {inc.codigoIncidencia || `#${inc.id}`}
                  </p>
                  <p className="text-xs text-gray-400 truncate">
                    {tipoLabel}{subtipoLabel ? ` · ${subtipoLabel}` : ''}{inc.direccion ? ` · ${inc.direccion}` : ''}
                  </p>
                </div>
                <div className="ml-3 flex-shrink-0 flex flex-col items-end gap-1">
                  <EstadoBadge estado={inc.situacion?.descripcion} />
                  <span className="text-xs text-gray-400">{inc.registradoEn ? formatDate(inc.registradoEn, 'dd/MM HH:mm') : ''}</span>
                </div>
              </div>
              );
            })}
          </div>
        )}
      </SectionCard>
      </div>

      {puedeValidar && <ResumenValidacion desde={fechaInicio} hasta={fechaFin} />}

    </div>
  );
}
