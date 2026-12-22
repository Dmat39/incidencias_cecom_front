import { useEffect, useState } from 'react';
import { keepPreviousData, useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import api from '@/lib/api';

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
  user: { id: number; nombres: string; apellidos: string; dni: string; telefono: string };
  archivos: ArchivoReporte[];
  jurisdiccion: { id: number; nombre: string } | null;
  incidenciaCecom: { id: number; codigoIncidencia: string } | null;
}

export interface FiltrosReportes {
  page: number;
  fecha?: string;
  estado?: EstadoReporte;
  categoria?: CategoriaReporte;
  subtipo?: string;
}

interface ListaReportes {
  data: ReporteApp[];
  total: number;
  page: number;
  limit: number;
  totalPages: number;
  /** Totales por tipo, sin aplicar el filtro de categoría */
  conteos: { categoria: CategoriaReporte; subtipo: string; total: number }[];
}

const RAIZ = ['panico', 'reportes'] as const;

export function useReportesApp(filtros: FiltrosReportes) {
  return useQuery({
    queryKey: [...RAIZ, filtros],
    queryFn: async () => {
      const { data } = await api.get('/panico-app/reportes', { params: { ...filtros, limit: 20 } });
      return data.data as ListaReportes;
    },
    placeholderData: keepPreviousData,
    refetchInterval: 30_000,
  });
}

export function useCambiarEstadoReporte() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async ({ id, estado }: { id: number; estado: EstadoReporte }) => {
      const { data } = await api.patch(`/panico-app/reportes/${id}/estado`, { estado });
      return data.data as ReporteApp;
    },
    onSuccess: () => qc.invalidateQueries({ queryKey: RAIZ }),
  });
}

export function useCrearIncidenciaDeReporte() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async (id: number) => {
      const { data } = await api.post(`/panico-app/reportes/${id}/incidencia`);
      return data.data as { incidenciaId: number; codigoIncidencia: string; evidenciasFallidas: number };
    },
    onSuccess: () => qc.invalidateQueries({ queryKey: RAIZ }),
  });
}

/** Descarga la evidencia con la sesión del operador y la expone como URL local. */
export function useArchivoReporte(reporteId: number, archivoId: number) {
  const { data: blob, isError } = useQuery({
    queryKey: ['panico', 'archivo-reporte', reporteId, archivoId],
    queryFn: async () => {
      const { data } = await api.get(`/panico-app/reportes/${reporteId}/archivos/${archivoId}`, { responseType: 'blob' });
      return data as Blob;
    },
    staleTime: Infinity,
    gcTime: 60_000,
  });
  const [url, setUrl] = useState<string | null>(null);
  useEffect(() => {
    if (!blob) return;
    const u = URL.createObjectURL(blob);
    setUrl(u);
    return () => URL.revokeObjectURL(u);
  }, [blob]);
  return { url, error: isError };
}
