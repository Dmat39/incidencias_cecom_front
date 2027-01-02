'use client';

import { useEffect, useMemo, useState } from 'react';
import dynamic from 'next/dynamic';
import { useIncidenciasMapa } from '@/hooks/useIncidencias';
import { refrescarPronto } from '@/lib/refrescar';
import { useSocket } from '@/hooks/useSocket';
import { useQueryClient } from '@tanstack/react-query';
import { Building2, CalendarDays, ChevronDown, ChevronLeft, ChevronRight, Clock, Layers, LocateFixed, MapPin, Search, Smartphone, type LucideIcon } from 'lucide-react';
import { useAreasDerivacion, useEnSubgerencias } from '@/hooks/useAreasDerivacion';
import { useCapasMapa } from '@/hooks/useCapasMapa';
import { useAreas } from '@/hooks/useCasos';
import { usePorValidar } from '@/hooks/usePorValidar';
import { useAbrirCaso } from '@/hooks/useTurno';
import { useAuthStore } from '@/store/authStore';
import { infoReporte } from '@/components/alertas/categoriasReporte';
import CasoAbierto from '@/components/alertas/CasoAbierto';
import { formatFecha } from '@/components/alertas/MarcoCaso';
import type { PuntoCaso } from '@/components/mapa/MapaEnVivo';
import { cn } from '@/lib/utils';
import type { Incidencia } from '@/types';
import type { MapaFilters } from '@/hooks/useIncidencias';

const MapaEnVivo = dynamic(() => import('@/components/mapa/MapaEnVivo'), { ssr: false });

const LAYERS = [
  { id: 'pendiente', label: 'Pendiente',   color: '#ef4444', icono: MapPin },
  { id: 'atencion',  label: 'En Atención', color: '#f59e0b', icono: LocateFixed },
  { id: 'atendida',  label: 'Atendida',    color: '#22c55e', icono: LocateFixed },
  { id: 'cancelada', label: 'Cancelada',   color: '#6b7280', icono: LocateFixed },
];

/** Llegaron de la app y aún no tienen código. */
const CAPAS_POR_VALIDAR = [
  { id: 'sos',        label: 'Botón SOS',      color: '#dc2626', icono: Smartphone },
  { id: 'emergencia', label: 'Emergencias',    color: '#db2777', icono: Smartphone },
  { id: 'incidente',  label: 'Urgencias',      color: '#7c3aed', icono: Smartphone },
  { id: 'otros',      label: 'Otros reportes', color: '#0284c7', icono: Smartphone },
];
const COLOR_SUBGERENCIA = '#0d9488';
/** Lo que no es de ningún área con sistema: los vecinos y el personal de otras áreas */
const OTROS = 'otros';
const ESTADO = { por_validar: 'por validar', con_codigo: 'con código', sin_codigo: 'atendido', descartado: 'descartado' } as const;
const colorDe = (capa: string) => CAPAS_POR_VALIDAR.find((c) => c.id === capa)!.color;

const DIA_MS = 86_400_000;
/** El mismo tope que pone el servidor */
const MAX_DIAS = 92;

/** Mismos rangos que usa el servidor para las incidencias: el turno noche es del día en que empieza. */
function enRango(iso: string, desde: string, hasta: string, turno: MapaFilters['turno']) {
  const [fecha, hora] = new Date(iso).toLocaleString('sv-SE', { timeZone: 'America/Lima' }).split(' ');
  const h = Number(hora.slice(0, 2));
  const turnoDe = h >= 6 && h < 14 ? 'mañana' : h >= 14 && h < 22 ? 'tarde' : 'noche';
  let dia = fecha;
  if (turno === 'noche' && h < 6) {
    dia = new Date(Date.parse(`${fecha}T12:00:00Z`) - DIA_MS).toISOString().slice(0, 10);
  }
  return dia >= desde && dia <= hasta && (!turno || turno === turnoDe);
}

function todayStr() {
  return new Date().toLocaleDateString('sv-SE', { timeZone: 'America/Lima' });
}

function weekStartStr(today = todayStr()) {
  const d = new Date(today + 'T12:00:00Z');
  d.setDate(d.getDate() - 6);
  return d.toISOString().split('T')[0];
}

function matchLayer(id: string, estado?: string): boolean {
  const l = (estado || '').toLowerCase();
  if (id === 'pendiente') return !l || l.includes('pendiente');
  if (id === 'atencion')  return l.includes('atencion') || l.includes('atención');
  if (id === 'atendida')  return l.includes('atendida');
  if (id === 'cancelada') return l.includes('cancelada');
  return false;
}

interface Capa { id: string; label: string; color: string; icono: LucideIcon; total: number }

function LayerSwitch({ label, checked, onChange }: { label: string; checked: boolean; onChange: () => void }) {
  return (
    <button
      role="switch"
      aria-label={label}
      aria-checked={checked}
      onClick={onChange}
      className={`relative inline-flex h-5 w-9 flex-shrink-0 cursor-pointer rounded-full border-2 border-transparent transition-colors duration-200 focus:outline-none
        ${checked ? 'bg-green-500' : 'bg-gray-300 dark:bg-gray-600'}`}
    >
      <span className={`inline-block h-4 w-4 transform rounded-full bg-white shadow transition duration-200
        ${checked ? 'translate-x-4' : 'translate-x-0'}`}
      />
    </button>
  );
}

export default function MapaPage() {
  const qc = useQueryClient();

  const [draftInicio, setDraftInicio] = useState(todayStr());
  const [draftFin,    setDraftFin]    = useState(todayStr());
  const [appliedInicio, setAppliedInicio] = useState(todayStr());
  const [appliedFin,    setAppliedFin]    = useState(todayStr());
  const [turno, setTurno] = useState<MapaFilters['turno']>(undefined);

  const pendingChanges = draftInicio !== appliedInicio || draftFin !== appliedFin;
  const demasiado = Date.parse(draftFin) - Date.parse(draftInicio) > MAX_DIAS * DIA_MS;

  // La central lo deja abierto toda la noche: a las 12 el mapa pasa solo al nuevo día
  const [hoy, setHoyActual] = useState(todayStr);
  useEffect(() => {
    const reloj = setInterval(() => setHoyActual(todayStr()), 20_000);
    return () => clearInterval(reloj);
  }, []);
  const [diaVisto, setDiaVisto] = useState(hoy);
  if (hoy !== diaVisto) {
    setDiaVisto(hoy);
    if (appliedFin === diaVisto) {
      const inicio = appliedInicio === diaVisto ? hoy : appliedInicio === weekStartStr(diaVisto) ? weekStartStr(hoy) : appliedInicio;
      setAppliedInicio(inicio); setAppliedFin(hoy);
      if (!pendingChanges) { setDraftInicio(inicio); setDraftFin(hoy); }
    }
  }

  const filters: MapaFilters = { fechaInicio: appliedInicio, fechaFin: appliedFin, turno };
  const [panelOpen, setPanelOpen] = useState(true);

  const puedeValidar = useAuthStore((st) => st.modulosPermitidos.includes('alertas'));
  const { elegidas, abiertos, poner, desplegar } = useCapasMapa();
  // Al entrar se ve lo que espera atención; lo demás, cuando se pida. Quien no valida solo tiene lo que ya lleva código
  const verCapa = (capa: string) => elegidas[capa] ?? (capa === 'subgerencias' ? false : capa === 'con-codigo' ? !puedeValidar : true);
  const verPorValidar = puedeValidar && verCapa('por-validar');
  const verConCodigo = verCapa('con-codigo');
  const verSubgerencias = puedeValidar && verCapa('subgerencias');

  // Cada capa pide sus datos solo si está encendida
  const { data: mapaData, isLoading: l1, isPlaceholderData: p1, isError: e1 } = useIncidenciasMapa(filters, verConCodigo);
  const { data: pendientes } = usePorValidar(puedeValidar);
  const { data: enviados, isLoading: l2, isPlaceholderData: p2, isError: e2 } = useEnSubgerencias(appliedInicio, verSubgerencias);
  const fallo = (verConCodigo && e1) || (verSubgerencias && e2);
  const cargando = l1 || p1 || l2 || p2;
  const { data: subgerencias = [] } = useAreasDerivacion(puedeValidar);
  const { data: areas = [] } = useAreas();
  const { abierto, abrir, cerrar } = useAbrirCaso();

  const areaDe = (nombre?: string | null) => String(areas.find((a) => a.nombre === nombre)?.id ?? OTROS);
  const verArea = (area: string) => verCapa(`area-${area}`);

  const enviadosEnRango = (verSubgerencias ? enviados ?? [] : []).filter((c) => enRango(c.fecha, appliedInicio, appliedFin, turno));
  const enviadosVisibles = enviadosEnRango.filter((c) => c.subgerencias.some((s) => verCapa(`sub-${s}`)));
  // Con su marca de subgerencia basta: no se dibuja dos veces en el mismo sitio
  const yaMarcados = new Set(enviadosVisibles.map((c) => `${c.clase}-${c.id}`));
  const codigosMarcados = enviadosVisibles.flatMap((c) => (c.incidencia ? [c.incidencia.id] : [])).join();

  const apagadas = (ids: string[]) => ids.filter((id) => elegidas[id] === false).join();
  const areasFuera = apagadas(areas.map((a) => `area-${a.id}`));
  const estadosFuera = apagadas(LAYERS.map((l) => l.id));
  // Solo cambia con los datos o sus propias capas: si no, el mapa rehace todos sus puntos cada vez que se pinta la pantalla
  const conCodigo = useMemo(() => {
    const fuera = new Set(areasFuera.split(','));
    const marcados = new Set(codigosMarcados.split(',').map(Number));
    return (verConCodigo ? mapaData ?? [] : []).filter((i: Incidencia) => !fuera.has(`area-${i.areaId}`) && !marcados.has(i.id));
  }, [mapaData, verConCodigo, areasFuera, codigosMarcados]);
  const visibleIncidencias = useMemo(() => conCodigo.filter((i) =>
    LAYERS.some((l) => !estadosFuera.split(',').includes(l.id) && matchLayer(l.id, i.situacion?.descripcion))
  ), [conCodigo, estadosFuera]);
  const porEstado = useMemo(() => LAYERS.map((l) => ({ ...l, total: conCodigo.filter((i) => matchLayer(l.id, i.situacion?.descripcion)).length })), [conCodigo]);

  /** Lo que sigue sin validar no desaparece a medianoche: con el día de hoy también salen las últimas 24 horas */
  const espera = (iso: string) => enRango(iso, appliedInicio, appliedFin, turno)
    || (appliedFin === hoy && Date.now() - Date.parse(iso) < DIA_MS && enRango(iso, weekStartStr(hoy), hoy, turno));

  const porValidar: (PuntoCaso & { capa: string })[] = !verPorValidar ? [] : [
    ...(pendientes?.alertas ?? []).filter((a) => a.latitud && a.longitud && a.registradoEn && espera(a.registradoEn)).map((a) => ({
      capa: 'sos', clave: `sos-${a.id}`, lat: Number(a.latitud), lng: Number(a.longitud), color: colorDe('sos'),
      titulo: 'Botón SOS', estado: ESTADO.por_validar, quien: a.nombreReportante ?? 'Sin nombre', area: a.derivadaA ?? undefined,
      detalle: a.direccion ?? 'Ubicación GPS', fecha: formatFecha(a.registradoEn), abrir: () => abrir({ clase: 'sos', id: a.id }),
    })),
    ...(pendientes?.reportes ?? []).filter((r) => espera(r.createdAt)).map((r) => ({
      capa: r.categoria, clave: `reporte-${r.id}`, lat: r.lat, lng: r.lng, color: colorDe(r.categoria),
      titulo: infoReporte(r).label, estado: ESTADO.por_validar, quien: `${r.user.nombres} ${r.user.apellidos}`,
      area: r.derivadaA ?? (r.esPersonal ? r.area ?? undefined : undefined),
      detalle: r.descripcion.slice(0, 140), fecha: formatFecha(r.createdAt), abrir: () => abrir({ clase: 'reporte', id: r.id }),
    })),
  ].filter((p) => verArea(areaDe(p.area)) && !yaMarcados.has(p.clave));
  const porValidarVisibles = porValidar.filter((p) => verCapa(p.capa));

  const puntosSubgerencias: PuntoCaso[] = enviadosVisibles.map((c) => ({
    clave: `sub-${c.clase}-${c.id}`, lat: c.lat, lng: c.lng, color: COLOR_SUBGERENCIA,
    titulo: c.clase === 'sos' ? 'Botón SOS' : c.subtipo, estado: ESTADO[c.registro],
    quien: subgerencias.filter((s) => c.subgerencias.includes(s.id)).map((s) => s.nombre).join(', '),
    detalle: c.incidencia?.codigoIncidencia, fecha: formatFecha(c.fecha), abrir: () => abrir({ clase: c.clase, id: c.id }),
  }));

  const grupos: { id: string; label: string; ver: boolean; total: number; capas: Capa[] }[] = [
    ...(puedeValidar ? [{
      id: 'por-validar', label: 'Por validar', ver: verPorValidar, total: porValidar.length,
      capas: CAPAS_POR_VALIDAR.map((c) => ({ ...c, total: porValidar.filter((p) => p.capa === c.id).length })),
    }] : []),
    {
      id: 'con-codigo', label: 'Con código', ver: verConCodigo, total: conCodigo.length,
      capas: porEstado,
    },
    ...(puedeValidar ? [{
      id: 'subgerencias', label: 'Subgerencias', ver: verSubgerencias, total: enviadosEnRango.length,
      capas: subgerencias.map((s) => ({
        id: `sub-${s.id}`, label: s.nombre.replace(/^Subgerencia de /i, ''), color: COLOR_SUBGERENCIA, icono: Building2,
        total: enviadosEnRango.filter((c) => c.subgerencias.includes(s.id)).length,
      })),
    }] : []),
  ];

  function setHoy() {
    const t = todayStr();
    setDraftInicio(t); setDraftFin(t);
    setAppliedInicio(t); setAppliedFin(t);
  }

  function setUltimos7() {
    const inicio = weekStartStr(); const fin = todayStr();
    setDraftInicio(inicio); setDraftFin(fin);
    setAppliedInicio(inicio); setAppliedFin(fin);
  }

  function handleDraftInicio(val: string) {
    setDraftInicio(val);
    if (draftFin < val) setDraftFin(val);
  }

  function aplicarFiltro() {
    setAppliedInicio(draftInicio);
    setAppliedFin(draftFin);
  }

  useSocket({
    'nueva-incidencia':       () => refrescarPronto(qc, ['incidencias', 'mapa']),
    'incidencia-actualizada': () => refrescarPronto(qc, ['incidencias', 'mapa']),
    'incidencia-atendida':    () => refrescarPronto(qc, ['incidencias', 'mapa']),
  });

  return (
    <div className="flex h-full overflow-hidden">
      {/* ── Panel izquierdo colapsable ── */}
      <div
        className={`flex-shrink-0 bg-white dark:bg-gray-900 border-r border-gray-200 dark:border-gray-700/60 flex flex-col transition-all duration-300 overflow-hidden
          ${panelOpen ? 'w-60' : 'w-0'}`}
      >
        <div className="min-h-0 flex-1 overflow-y-auto">
        {/* ── Filtro de Fecha ── */}
        <div className="px-4 py-3 border-b border-gray-200 dark:border-gray-700/60 flex-shrink-0">
          <p className="font-bold text-gray-700 dark:text-gray-200 flex items-center gap-1.5 text-sm mb-2.5">
            <CalendarDays className="h-4 w-4 text-gray-500 dark:text-gray-400" />
            Filtro de Fecha
          </p>

          {/* Atajos rápidos */}
          <div className="flex gap-1.5 mb-2.5">
            <button
              onClick={setHoy}
              className={`flex-1 text-xs py-1 rounded border font-medium transition-colors
                ${appliedInicio === todayStr() && appliedFin === todayStr()
                  ? 'bg-green-600 text-white border-green-600'
                  : 'border-gray-300 dark:border-gray-600 text-gray-600 dark:text-gray-400 hover:bg-gray-50 dark:hover:bg-gray-800'}`}
            >
              Hoy
            </button>
            <button
              onClick={setUltimos7}
              className={`flex-1 text-xs py-1 rounded border font-medium transition-colors
                ${appliedInicio === weekStartStr() && appliedFin === todayStr()
                  ? 'bg-green-600 text-white border-green-600'
                  : 'border-gray-300 dark:border-gray-600 text-gray-600 dark:text-gray-400 hover:bg-gray-50 dark:hover:bg-gray-800'}`}
            >
              7 días
            </button>
          </div>

          {/* Inputs de fecha */}
          <div className="space-y-1.5">
            <div>
              <label className="text-xs text-gray-500 dark:text-gray-400 font-medium block mb-0.5">Desde</label>
              <input
                type="date"
                value={draftInicio}
                max={draftFin}
                onChange={(e) => handleDraftInicio(e.target.value)}
                className="w-full h-7 text-xs border border-gray-300 dark:border-gray-600 rounded px-2 bg-white dark:bg-gray-800 dark:text-gray-200 focus:outline-none focus:border-green-500"
              />
            </div>
            <div>
              <label className="text-xs text-gray-500 dark:text-gray-400 font-medium block mb-0.5">Hasta</label>
              <input
                type="date"
                value={draftFin}
                min={draftInicio}
                max={todayStr()}
                onChange={(e) => setDraftFin(e.target.value)}
                className="w-full h-7 text-xs border border-gray-300 dark:border-gray-600 rounded px-2 bg-white dark:bg-gray-800 dark:text-gray-200 focus:outline-none focus:border-green-500"
              />
            </div>
          </div>

          {pendingChanges && (
            <button onClick={aplicarFiltro} disabled={demasiado} className="disabled:opacity-60 disabled:hover:bg-green-600 mt-2.5 flex w-full items-center justify-center gap-1.5 rounded bg-green-600 py-1.5 text-xs font-medium text-white transition-colors hover:bg-green-700">
              <Search className="h-3 w-3" /> {demasiado ? 'Máximo 3 meses' : 'Aplicar filtro'}
            </button>
          )}
        </div>

        {/* ── Filtro de Turno ── */}
        <div className="px-4 py-3 border-b border-gray-200 dark:border-gray-700/60 flex-shrink-0">
          <p className="font-bold text-gray-700 dark:text-gray-200 flex items-center gap-1.5 text-sm mb-2.5">
            <Clock className="h-4 w-4 text-gray-500 dark:text-gray-400" />
            Turno
          </p>
          <div className="grid grid-cols-2 gap-1.5">
            {([
              { key: undefined,  label: 'Todos',   sub: 'Sin filtro' },
              { key: 'mañana',   label: 'Mañana',  sub: '6am – 2pm'  },
              { key: 'tarde',    label: 'Tarde',   sub: '2pm – 10pm' },
              { key: 'noche',    label: 'Noche',   sub: '10pm – 6am' },
            ] as const).map(({ key, label, sub }) => (
              <button
                key={label}
                onClick={() => setTurno(key)}
                className={`flex flex-col items-center py-1.5 px-1 rounded border text-xs font-medium transition-colors
                  ${turno === key
                    ? 'bg-green-600 text-white border-green-600'
                    : 'border-gray-300 dark:border-gray-600 text-gray-600 dark:text-gray-400 hover:bg-gray-50 dark:hover:bg-gray-800'}`}
              >
                <span>{label}</span>
                <span className={`text-[10px] font-normal ${turno === key ? 'text-green-100' : 'text-gray-400 dark:text-gray-500'}`}>{sub}</span>
              </button>
            ))}
          </div>
        </div>

        {/* ── Control de Capas ── */}
        <div className="px-4 py-2.5 border-b border-gray-100 dark:border-gray-700/40 flex-shrink-0">
          <p className="font-bold text-gray-700 dark:text-gray-200 flex items-center gap-1.5 text-sm">
            <Layers className="h-4 w-4 text-gray-500 dark:text-gray-400" />
            Control de Capas
          </p>
        </div>

        <div className="pb-2">
          <div className="px-4 pt-3 pb-2">
            <p className="mb-2 text-xs font-bold uppercase tracking-wide text-gray-500 dark:text-gray-400">Áreas</p>
            <div className="flex flex-wrap gap-1.5">
              {[...areas.map((a) => ({ id: String(a.id), nombre: a.nombre })), { id: OTROS, nombre: 'Vecinos' }].map((a) => (
                <button key={a.id} aria-pressed={verArea(a.id)} onClick={() => poner(`area-${a.id}`, !verArea(a.id))}
                  className={cn('rounded-full border px-2.5 py-1 text-xs font-medium transition-colors', verArea(a.id)
                    ? 'border-green-600 bg-green-600 text-white'
                    : 'border-gray-300 text-gray-500 hover:bg-gray-50 dark:border-gray-600 dark:text-gray-400 dark:hover:bg-gray-800')}
                >
                  {a.nombre}
                </button>
              ))}
            </div>
          </div>
          {grupos.map(({ id, label, ver, total, capas }) => {
            const desplegado = ver && (abiertos[id] ?? false);
            return (
              <div key={id} className="border-t border-gray-100 dark:border-gray-700/40">
                <div className="flex items-center gap-2 px-4 py-2.5">
                  <button onClick={() => desplegar(id, !desplegado)} disabled={!ver} aria-expanded={desplegado} className="flex min-w-0 flex-1 items-center gap-1.5 text-left">
                    <ChevronDown className={cn('h-4 w-4 shrink-0 text-gray-400 transition-transform', !desplegado && '-rotate-90', !ver && 'opacity-30')} />
                    <span className={cn('text-sm font-semibold', ver ? 'text-gray-700 dark:text-gray-200' : 'text-gray-400 dark:text-gray-500')}>{label}</span>
                    {ver && <span className="text-xs tabular-nums text-gray-400 dark:text-gray-500">{total}</span>}
                  </button>
                  <LayerSwitch label={label} checked={ver} onChange={() => { poner(id, !ver); desplegar(id, !ver); }} />
                </div>
                {desplegado && capas.map(({ icono: Icono, ...capa }) => (
                  <div key={capa.id} className="flex items-center gap-2 py-1.5 pl-5 pr-4 hover:bg-gray-50 dark:hover:bg-gray-800/60">
                    <Icono style={{ color: capa.color }} className="h-4 w-4 shrink-0" />
                    <p className="min-w-0 flex-1 text-[13px] leading-tight text-gray-700 dark:text-gray-200">
                      {capa.label} <span className="text-xs tabular-nums text-gray-400 dark:text-gray-500">{capa.total}</span>
                    </p>
                    <LayerSwitch label={capa.label} checked={verCapa(capa.id)} onChange={() => poner(capa.id, !verCapa(capa.id))} />
                  </div>
                ))}
              </div>
            );
          })}
        </div>
        </div>

        <div className="border-t border-gray-200 dark:border-gray-700/60 px-4 py-3 flex-shrink-0">
          <div className="flex items-center gap-1.5">
            <span className="w-2 h-2 rounded-full bg-green-500 animate-pulse inline-block" />
            <span className="text-xs text-gray-400 dark:text-gray-500">
              {((n) => `${n} ${n === 1 ? 'marcador visible' : 'marcadores visibles'}`)(visibleIncidencias.length + porValidarVisibles.length + puntosSubgerencias.length)}
            </span>
          </div>
        </div>
      </div>

      {/* ── Botón toggle del panel (sobre el mapa) ── */}
      <div className="relative isolate flex-1">
        <button
          onClick={() => setPanelOpen((v) => !v)}
          title={panelOpen ? 'Ocultar panel' : 'Mostrar panel'}
          className="absolute top-3 left-3 z-[1000] bg-white dark:bg-gray-800 border border-gray-300 dark:border-gray-600 rounded shadow-md w-8 h-8 flex items-center justify-center hover:bg-gray-50 dark:hover:bg-gray-700 transition-colors"
        >
          {panelOpen
            ? <ChevronLeft className="h-4 w-4 text-gray-600 dark:text-gray-300" />
            : <ChevronRight className="h-4 w-4 text-gray-600 dark:text-gray-300" />
          }
        </button>

        {/* Mapa */}
        {fallo && (
          <p className="absolute left-1/2 top-3 z-[1000] -translate-x-1/2 rounded-full bg-red-600 px-3 py-1.5 text-xs font-medium text-white shadow-md">No se pudo cargar el mapa. Reintentando…</p>
        )}
        {cargando && !fallo && (
          <div className="absolute left-1/2 top-3 z-[1000] -translate-x-1/2 rounded-full bg-white p-1.5 shadow-md dark:bg-gray-800">
            <div className="h-4 w-4 animate-spin rounded-full border-2 border-green-600 border-t-transparent" />
          </div>
        )}
        <MapaEnVivo incidencias={visibleIncidencias} porValidar={porValidarVisibles} enSubgerencias={puntosSubgerencias} />
      </div>

      {abierto && <CasoAbierto abierto={abierto} abrir={abrir} cerrar={cerrar} />}
    </div>
  );
}
