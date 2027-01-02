import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import api from '@/lib/api';
import { useAuthStore } from '@/store/authStore';

export interface CorreoPorAprobar {
  id: number;
  dni: string;
  nombres: string;
  apellidos: string;
  celular: string | null;
  cargo: string;
  area: string;
  correoAnterior: string | null;
  correoNuevo: string;
  createdAt: string;
  /** Más de uno: pidió correos distintos el mismo día */
  pedidosHoy: number;
}

export const CLAVE_CORREOS = ['correos-por-aprobar'] as const;

/** Trabajadores que pidieron usar otro correo. Los avisos en vivo lo actualizan al instante. */
export function useCorreosPorAprobar() {
  const gestiona = useAuthStore((s) => s.modulosPermitidos.includes('usuarios'));
  return useQuery({
    queryKey: CLAVE_CORREOS,
    queryFn: async () => (await api.get('/panico-app/correos')).data.data as CorreoPorAprobar[],
    enabled: gestiona,
    refetchInterval: 60_000,
  });
}

export function useResolverCorreo() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async ({ id, accion }: { id: number; accion: 'aprobar' | 'rechazar' }) =>
      (await api.patch(`/panico-app/correos/${id}/${accion}`)).data.data as { nombre: string; correo?: string; enviado?: boolean },
    onSettled: () => {
      qc.invalidateQueries({ queryKey: CLAVE_CORREOS });
      qc.invalidateQueries({ queryKey: ['trabajadores-app'] });
    },
  });
}
