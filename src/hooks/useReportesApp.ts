import { keepPreviousData, useMutation, useQuery, useQueryClient, type QueryClient } from '@tanstack/react-query';
import api from '@/lib/api';
import { useArchivo } from './useArchivo';
import type { PanicoAlerta, VecinoApp } from './usePanicoAlertas';

export type EstadoReporte = 'RECIBIDO' | 'EN_ATENCION' | 'ATENDIDO' | 'CERRADO';
export type CategoriaReporte = 'emergencia' | 'incidente' | 'otros';

export interface ArchivoReporte {
  id: number;
  tipo: 'FOTO' | 'VIDEO' | 'AUDIO';
  mime: string;
  tamano: number;
}

export interface ReporteApp {
  id: number;
  categoria: CategoriaReporte;
  tipo: string;
  subtipo: string;
  descripcion: string;
  lat: number;
  lng: number;
  direccionAprox: string | null;
  estado: EstadoReporte;
  operadorRef: string | null;
  createdAt: string;
  /** Solo personal: cuándo pasó, si no fue al enviarlo */
  ocurridoEn?: string | null;
  /** Llegó desde la app del trabajador municipal */
  esPersonal: boolean;
  /** Área del trabajador al reportar */
  area?: string | null;
  /** Por qué se cerró sin incidencia */
  motivoCierre?: string | null;
  /** Área a la que se derivó */
  derivadaA?: string | null;
  user: { id: number; nombres: string; apellidos: string; dni: string; telefono: string; estado?: VecinoApp['estado'] };
  archivos: ArchivoReporte[];
  jurisdiccion: { id: number; nombre: string } | null;
  incidenciaCecom: { id: number; codigoIncidencia: string } | null;
}

export interface FiltrosHistorial {
  page: number;
  registro?: Registro;
  /** Vecinos o el área municipal que reporta */
  origen?: string;
  categoria?: CategoriaReporte;
  subtipo?: string;
  /** Con lo que se llega desde el panel general */
  desde?: string;
  hasta?: string;
  zona?: string;
  derivados?: '1';
}

/** Qué pasó con lo que llegó: sigue abierto, está en Registro general, se atendió sin código o se descartó. */
export type Registro = 'por_validar' | 'con_codigo' | 'sin_codigo' | 'descartado';

/** Subtipo con el que el historial cuenta las alertas del botón SOS, dentro de Emergencias. */
export const SUBTIPO_SOS = 'SOS';

export type FilaHistorial = { fecha: string; registro: Registro; origen: string } & (
  | { clase: 'sos'; dato: PanicoAlerta }
  | { clase: 'reporte'; dato: ReporteApp }
);

interface Historial {
  data: FilaHistorial[];
  total: number;
  page: number;
  limit: number;
  totalPages: number;
  /** Totales por tipo, sin aplicar el filtro de categoría */
  conteos: { categoria: CategoriaReporte; subtipo: string; total: number }[];
  /** Totales por registro, sin aplicar ese filtro */
  porRegistro: Record<Registro, number>;
  /** Totales por origen, sin aplicar ese filtro */
  porOrigen: { origen: string; total: number }[];
}

const RAIZ = ['panico', 'historial'] as const;

function refrescar(qc: QueryClient) {
  qc.invalidateQueries({ queryKey: RAIZ });
  qc.invalidateQueries({ queryKey: ['panico', 'por-validar'] });
}

/** SOS y reportes de la app en una sola lista, lo más reciente primero. */
export function useHistorialApp(filtros: FiltrosHistorial) {
  return useQuery({
    queryKey: [...RAIZ, filtros],
    queryFn: async () => {
      const { data } = await api.get('/panico-app/historial', { params: { ...filtros, limit: 20 } });
      return data.data as Historial;
    },
    placeholderData: keepPreviousData,
    refetchInterval: 30_000,
  });
}

export function useCambiarEstadoReporte() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async ({ id, estado, motivo }: { id: number; estado: EstadoReporte; motivo?: string }) => {
      const { data } = await api.patch(`/panico-app/reportes/${id}/estado`, { estado, motivo });
      return data.data as ReporteApp;
    },
    onSuccess: () => refrescar(qc),
  });
}

export interface Validacion {
  /** Tipo y subtipo: solo si el área que lo atiende los usa */
  tipoCasoId?: number;
  subTipoCasoId?: number;
  severidadId: number;
  areaId?: number;
  unidadId?: number;
  direccion: string;
  /** Solo si el validador corrigió el texto que llegó */
  descripcion?: string;
}

/** Valida el reporte: genera el código y lo pasa a Registro general. */
export function useValidarReporte() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async ({ id, ...dto }: { id: number } & Validacion) => {
      const { data } = await api.post(`/panico-app/reportes/${id}/incidencia`, dto);
      return data.data as { incidenciaId: number; codigoIncidencia: string; evidenciasFallidas: number };
    },
    onSuccess: () => refrescar(qc),
  });
}

export const useArchivoReporte = (reporteId: number, archivoId: number) => useArchivo(`/panico-app/reportes/${reporteId}/archivos/${archivoId}`);
