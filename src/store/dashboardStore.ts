import { create } from 'zustand';
import type { FiltrosPanel } from '@/hooks/useIncidencias';

function todayLima() {
  return new Date().toLocaleDateString('sv-SE', { timeZone: 'America/Lima' });
}
function getLast30DaysStart() {
  const today = todayLima();
  const ref = new Date(today + 'T12:00:00Z');
  ref.setDate(ref.getDate() - 29);
  return ref.toISOString().split('T')[0];
}

interface DashboardFilters {
  fechaInicio: string;
  fechaFin: string;
  pendingInicio: string;
  pendingFin: string;
  hasDateChanges: boolean;
  tipoCasoIds: number[];
  subTipoCasoIds: number[];
  panel: FiltrosPanel;
  /** Rango que se veía antes de elegir un solo día en la tendencia */
  rangoAnterior?: [inicio: string, fin: string];
  setFechaInicio: (v: string) => void;
  setFechaFin: (v: string) => void;
  setPendingInicio: (v: string) => void;
  setPendingFin: (v: string) => void;
  setHasDateChanges: (v: boolean) => void;
  setTipoCasoIds: (ids: number[]) => void;
  setSubTipoCasoIds: (ids: number[]) => void;
  /** Elegir lo ya elegido lo quita */
  alternar: <K extends keyof FiltrosPanel>(clave: K, valor: FiltrosPanel[K]) => void;
  verDia: (dia: string) => void;
  volverAlRango: () => void;
  applyDates: () => void;
  applyQuickRange: (inicio: string, fin: string) => void;
  clearFilters: () => void;
}

const TODAY = todayLima();
const LAST_30 = getLast30DaysStart();

export const useDashboardStore = create<DashboardFilters>((set, get) => ({
  fechaInicio:    LAST_30,
  fechaFin:       TODAY,
  pendingInicio:  LAST_30,
  pendingFin:     TODAY,
  hasDateChanges: false,
  tipoCasoIds:    [],
  subTipoCasoIds: [],
  panel:          {},

  setFechaInicio:    (v) => set({ fechaInicio: v }),
  setFechaFin:       (v) => set({ fechaFin: v }),
  setPendingInicio:  (v) => set({ pendingInicio: v }),
  setPendingFin:     (v) => set({ pendingFin: v }),
  setHasDateChanges: (v) => set({ hasDateChanges: v }),
  setTipoCasoIds:    (ids) => set({ tipoCasoIds: ids }),
  setSubTipoCasoIds: (ids) => set({ subTipoCasoIds: ids }),
  alternar: (clave, valor) => set(({ panel }) => ({ panel: { ...panel, [clave]: panel[clave] === valor ? undefined : valor } })),
  verDia: (dia) => {
    const { fechaInicio, fechaFin, applyQuickRange } = get();
    applyQuickRange(dia, dia);
    set({ rangoAnterior: [fechaInicio, fechaFin] });
  },
  volverAlRango: () => {
    const { rangoAnterior, applyQuickRange } = get();
    if (rangoAnterior) applyQuickRange(...rangoAnterior);
  },

  applyDates: () => {
    const { pendingInicio, pendingFin } = get();
    set({ fechaInicio: pendingInicio, fechaFin: pendingFin, hasDateChanges: false, rangoAnterior: undefined });
  },

  applyQuickRange: (inicio, fin) => {
    set({ pendingInicio: inicio, pendingFin: fin, fechaInicio: inicio, fechaFin: fin, hasDateChanges: false, rangoAnterior: undefined });
  },

  clearFilters: () => {
    get().volverAlRango();
    set({ tipoCasoIds: [], subTipoCasoIds: [], panel: {} });
  },
}));
