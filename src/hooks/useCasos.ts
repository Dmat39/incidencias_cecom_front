import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import api from '@/lib/api';
import type { Area } from '@/types';
import type { FilaHistorial } from './useReportesApp';

/** Un SOS o un reporte: sos-12, reporte-34 */
export interface Caso { clase: 'sos' | 'reporte'; id: number }

export interface Derivacion {
  id: number;
  medio: 'AREA' | 'CORREO' | 'WHATSAPP';
  destino: string;
  motivo: string;
  derivadoPor: string;
  /** Solo cambia en los correos: salen en segundo plano */
  estado: 'ENVIANDO' | 'ENVIADO' | 'FALLIDO';
  createdAt: string;
}
/** Un área y los roles que atienden sus casos */
export interface Destino {
  id: number;
  nombre: string;
  roles: { id: number; nombre: string; personas: number; actual: boolean }[];
}
export interface DatosDerivar {
  /** SUBGERENCIA sale por correo: en el historial queda como CORREO */
  medio: Derivacion['medio'] | 'SUBGERENCIA';
  subgerenciaId?: number;
  correos?: string[];
  areaId?: number;
  rolId?: number;
  correo?: string;
  celular?: string;
  motivo: string;
  incluirContacto?: boolean;
}

const ruta = ({ clase, id }: Caso) => `/panico-app/casos/${clase}/${id}`;
const RAIZ = ['panico', 'caso'] as const;

export function useAreas() {
  return useQuery<Area[]>({
    queryKey: ['areas'],
    queryFn: async () => (await api.get('/areas')).data.data,
    staleTime: 5 * 60_000,
  });
}

export const traerCaso = async (caso: Caso) => (await api.get(ruta(caso))).data.data as FilaHistorial;

export function useDerivaciones(caso: Caso) {
  return useQuery({
    queryKey: [...RAIZ, caso.clase, caso.id, 'derivaciones'],
    queryFn: async () => (await api.get(`${ruta(caso)}/derivaciones`)).data.data as Derivacion[],
    // Respaldo del aviso en vivo
    refetchInterval: (q) => (q.state.data?.some((d) => d.estado === 'ENVIANDO') ? 5_000 : false),
  });
}

export function useDestinos(caso: Caso) {
  return useQuery({
    queryKey: [...RAIZ, caso.clase, caso.id, 'destinos'],
    queryFn: async () => (await api.get(`${ruta(caso)}/destinos`)).data.data as Destino[],
  });
}

export function useDerivar(caso: Caso) {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async (dto: DatosDerivar) =>
      (await api.post(`${ruta(caso)}/derivar`, dto)).data.data as { area?: string; rol?: string; url?: string; enviadoA?: string },
    onSuccess: () => {
      for (const k of ['caso', 'historial', 'por-validar']) qc.invalidateQueries({ queryKey: ['panico', k] });
    },
  });
}
