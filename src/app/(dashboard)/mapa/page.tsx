'use client';

import { useMemo, useState } from 'react';
import dynamic from 'next/dynamic';
import { useIncidenciasMapa } from '@/hooks/useIncidencias';
import { refrescarPronto } from '@/lib/refrescar';
import { useSocket } from '@/hooks/useSocket';
import { useQueryClient } from '@tanstack/react-query';
import { Layers, MapPin, LocateFixed, ChevronLeft, ChevronRight, CalendarDays, Search, Clock, Smartphone } from 'lucide-react';
import { usePorValidar } from '@/hooks/usePorValidar';
import { useAbrirCaso } from '@/hooks/useTurno';
import { useAuthStore } from '@/store/authStore';
import { infoReporte } from '@/components/alertas/categoriasReporte';
import CasoAbierto from '@/components/alertas/CasoAbierto';
import { formatFecha } from '@/components/alertas/MarcoCaso';
import type { PuntoPorValidar } from '@/components/mapa/MapaEnVivo';
import type { Incidencia } from '@/types';
import type { MapaFilters } from '@/hooks/useIncidencias';

const MapaEnVivo = dynamic(() => import('@/components/mapa/MapaEnVivo'), { ssr: false });

const LAYERS = [
  { id: 'pendiente', label: 'Pendiente',   description: 'Sin atender',       color: '#ef4444' },
  { id: 'atencion',  label: 'En Atención', description: 'Siendo atendidas',  color: '#f59e0b' },
  { id: 'atendida',  label: 'Atendida',    description: 'Ya resueltas',      color: '#22c55e' },
];

/** Llegaron de la app y aún no tienen código. */
const CAPAS_POR_VALIDAR = [
  { id: 'sos',        label: 'Botón SOS',      color: '#dc2626' },
  { id: 'emergencia', label: 'Emergencias',    color: '#db2777' },
  { id: 'incidente',  label: 'Urgencias',      color: '#7c3aed' },
  { id: 'otros',      label: 'Otros reportes', color: '#0284c7' },
];
const colorDe = (capa: string) => CAPAS_POR_VALIDAR.find((c) => c.id === capa)!.color;

/** Mismos rangos que usa el servidor para las incidencias: el turno noche es del día en que empieza. */
function enRango(iso: string, desde: string, hasta: string, turno: MapaFilters['turno']) {
  const [fecha, hora] = new Date(iso).toLocaleString('sv-SE', { timeZone: 'America/Lima' }).split(' ');
  const h = Number(hora.slice(0, 2));
  const turnoDe = h >= 6 && h < 14 ? 'mañana' : h >= 14 && h < 22 ? 'tarde' : 'noche';
  let dia = fecha;
  if (turno === 'noche' && h < 6) {
    dia = new Date(Date.parse(`${fecha}T12:00:00Z`) - 86_400_000).toISOString().slice(0, 10);
  }
  return dia >= desde && dia <= hasta && (!turno || turno === turnoDe);
}

function todayStr() {
  return new Date().toLocaleDateString('sv-SE', { timeZone: 'America/Lima' });
}

function weekStartStr() {
  const today = todayStr();
  const d = new Date(today + 'T12:00:00Z');
  d.setDate(d.getDate() - 6);
  return d.toISOString().split('T')[0];
}

function matchLayer(id: string, estado?: string): boolean {
  const l = (estado || '').toLowerCase();
  if (id === 'pendiente') return !l || l.includes('pendiente');
  if (id === 'atencion')  return l.includes('atencion') || l.includes('atención');
  if (id === 'atendida')  return l.includes('atendida');
  return false;
}

function LayerSwitch({ checked, onChange }: { checked: boolean; onChange: () => void }) {
  return (
    <button
      role="switch"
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

  const filters: MapaFilters = { fechaInicio: appliedInicio, fechaFin: appliedFin, turno };
  const { data: mapaData, isLoading } = useIncidenciasMapa(filters);
  const [panelOpen, setPanelOpen] = useState(true);

  const [visible, setVisible] = useState<Record<string, boolean>>({
    pendiente: true, atencion: true, atendida: true,
    sos: true, emergencia: true, incidente: true, otros: true,
  });

  const withCoords: Incidencia[] = mapaData || [];
  // Solo cambia con los datos o las capas: si no, el mapa rehace todos sus puntos cada vez que se pinta la pantalla
  const visibleIncidencias = useMemo(() => (mapaData ?? []).filter((inc: Incidencia) =>
    LAYERS.some((l) => visible[l.id] && matchLayer(l.id, inc.situacion?.descripcion))
  ), [mapaData, visible]);

  function countLayer(id: string) {
    return withCoords.filter((i) => matchLayer(id, i.situacion?.descripcion)).length;
  }

  const puedeValidar = useAuthStore((st) => st.modulosPermitidos.includes('alertas'));
  const { data: pendientes } = usePorValidar(puedeValidar);
  const { abierto, abrir, cerrar } = useAbrirCaso();

  const porValidar: (PuntoPorValidar & { capa: string })[] = [
    ...(pendientes?.alertas ?? []).filter((a) => a.latitud && a.longitud && a.registradoEn
      && enRango(a.registradoEn, appliedInicio, appliedFin, turno)).map((a) => ({
      capa: 'sos', clave: `sos-${a.id}`, lat: Number(a.latitud), lng: Number(a.longitud), color: colorDe('sos'),
      titulo: 'Botón SOS', quien: a.nombreReportante ?? 'Sin nombre', detalle: a.direccion ?? 'Ubicación GPS',
      fecha: formatFecha(a.registradoEn), abrir: () => abrir({ clase: 'sos', id: a.id }),
    })),
    ...(pendientes?.reportes ?? []).filter((r) => enRango(r.createdAt, appliedInicio, appliedFin, turno)).map((r) => ({
      capa: r.categoria, clave: `reporte-${r.id}`, lat: r.lat, lng: r.lng, color: colorDe(r.categoria),
      titulo: infoReporte(r).label, quien: `${r.user.nombres} ${r.user.apellidos}${r.esPersonal ? ` (${r.area ?? 'personal'})` : ''}`,
      detalle: r.descripcion.slice(0, 140), fecha: formatFecha(r.createdAt), abrir: () => abrir({ clase: 'reporte', id: r.id }),
    })),
  ];
  const porValidarVisibles = porValidar.filter((p) => visible[p.capa]);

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

          {/* Botón Aplicar */}
          <button
            onClick={aplicarFiltro}
            disabled={!pendingChanges}
            className={`mt-2.5 w-full flex items-center justify-center gap-1.5 text-xs py-1.5 rounded font-medium transition-colors
              ${pendingChanges
                ? 'bg-green-600 text-white hover:bg-green-700'
                : 'bg-gray-100 dark:bg-gray-700/60 text-gray-400 dark:text-gray-500 cursor-not-allowed'}`}
          >
            <Search className="h-3 w-3" />
            {pendingChanges ? 'Aplicar filtro' : 'Filtro aplicado'}
          </button>

          <p className="text-xs text-gray-400 dark:text-gray-500 mt-2">
            {isLoading ? 'Cargando...' : `${withCoords.length} con código${puedeValidar ? ` · ${porValidar.length} por validar` : ''}`}
          </p>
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

        <div className="flex-1 min-h-0 overflow-y-auto">
          {puedeValidar && (
            <>
              <p className="px-4 pt-3 pb-1 text-xs font-bold uppercase tracking-wide text-gray-500 dark:text-gray-400">Por validar</p>
              {CAPAS_POR_VALIDAR.map((capa) => (
                <div key={capa.id} className="flex items-center gap-2 px-4 py-2 hover:bg-gray-50 dark:hover:bg-gray-800/60">
                  <Smartphone style={{ color: capa.color }} className="h-4 w-4 shrink-0" />
                  <div className="flex-1 min-w-0">
                    <p className="text-sm font-medium text-gray-700 dark:text-gray-200 whitespace-nowrap">{capa.label}</p>
                    <p className="text-xs text-gray-400 dark:text-gray-500">{porValidar.filter((p) => p.capa === capa.id).length}</p>
                  </div>
                  <LayerSwitch
                    checked={visible[capa.id]}
                    onChange={() => setVisible((v) => ({ ...v, [capa.id]: !v[capa.id] }))}
                  />
                </div>
              ))}
            </>
          )}
          <p className="px-4 pt-3 pb-1 text-xs font-bold uppercase tracking-wide text-gray-500 dark:text-gray-400">Con código</p>
          {LAYERS.map((layer) => (
            <div key={layer.id}
              className="flex items-center gap-2 px-4 py-2 hover:bg-gray-50 dark:hover:bg-gray-800/60"
            >
              <div className="flex-shrink-0">
                {layer.id === 'pendiente'
                  ? <MapPin style={{ color: layer.color }} className="h-4 w-4" />
                  : <LocateFixed style={{ color: layer.color }} className="h-4 w-4" />
                }
              </div>
              <div className="flex-1 min-w-0">
                <p className="text-sm font-medium text-gray-700 dark:text-gray-200 whitespace-nowrap">{layer.label}</p>
                <p className="text-xs text-gray-400 dark:text-gray-500">{countLayer(layer.id)} incidencias</p>
              </div>
              <LayerSwitch
                checked={visible[layer.id]}
                onChange={() => setVisible((v) => ({ ...v, [layer.id]: !v[layer.id] }))}
              />
            </div>
          ))}
        </div>

        <div className="border-t border-gray-200 dark:border-gray-700/60 px-4 py-3 flex-shrink-0">
          <div className="flex items-center gap-1.5">
            <span className="w-2 h-2 rounded-full bg-green-500 animate-pulse inline-block" />
            <span className="text-xs text-gray-400 dark:text-gray-500">
              {visibleIncidencias.length + porValidarVisibles.length} marcadores visibles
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
        {isLoading ? (
          <div className="h-full flex items-center justify-center bg-gray-100 dark:bg-gray-800">
            <div className="flex flex-col items-center gap-3">
              <div className="animate-spin h-8 w-8 border-4 border-green-600 border-t-transparent rounded-full" />
              <span className="text-sm text-gray-500 dark:text-gray-400">Cargando mapa...</span>
            </div>
          </div>
        ) : (
          <MapaEnVivo incidencias={visibleIncidencias} porValidar={porValidarVisibles} />
        )}
      </div>

      {abierto && <CasoAbierto abierto={abierto} abrir={abrir} cerrar={cerrar} />}
    </div>
  );
}
