import { keepPreviousData, useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import api from '@/lib/api';
import type { Caso } from './useCasos';
import type { Registro } from './useReportesApp';

/** Subgerencia que no usa el sistema y los correos donde recibe los casos derivados */
export interface AreaDerivacion { id: number; nombre: string; correos: string[] }

const CLAVE = ['catalogos', 'areas-derivacion'];
const RUTA = '/catalogos/areas-derivacion';

export function useAreasDerivacion(enabled = true) {
  return useQuery({
    enabled,
    queryKey: CLAVE,
    queryFn: async () => (await api.get(RUTA)).data.data as AreaDerivacion[],
  });
}

export interface CasoEnSubgerencia extends Caso {
  lat: number;
  lng: number;
  fecha: string;
  subtipo: string;
  registro: Registro;
  incidencia: { id: number; codigoIncidencia: string } | null;
  subgerencias: number[];
}

/** Para el mapa: lo que se envió a las subgerencias desde ese día. */
export function useEnSubgerencias(desde: string, enabled: boolean) {
  return useQuery({
    queryKey: ['panico', 'subgerencias', desde],
    enabled,
    queryFn: async () => (await api.get('/panico-app/mapa/subgerencias', { params: { desde } })).data.data as CasoEnSubgerencia[],
    placeholderData: keepPreviousData,
    refetchInterval: 60_000,
  });
}

export function useGuardarArea() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: ({ id, ...dto }: { id?: number; nombre?: string; correos?: string[] }) =>
      id ? api.patch(`${RUTA}/${id}`, dto) : api.post(RUTA, dto),
    onSettled: () => qc.invalidateQueries({ queryKey: CLAVE }),
  });
}

export function useEliminarArea() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (id: number) => api.delete(`${RUTA}/${id}`),
    onSettled: () => qc.invalidateQueries({ queryKey: CLAVE }),
  });
}
