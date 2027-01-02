import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import api from '@/lib/api';
import { useAuthStore } from '@/store/authStore';

export interface CuentaPorVincular {
  id: number;
  username: string;
  nombres: string;
  apellidos: string | null;
  dni: string;
  createdAt: string;
  /** Ya figura activa en Gestionate */
  persona: { nombres: string; apellidos: string; cargo: string; subgerencia: string } | null;
}

/** Bajo `usuarios` para que se actualice al guardar cualquier cuenta. */
const CLAVE = ['usuarios', 'por-vincular'] as const;

/** Personas nuevas que entran sin estar en Gestionate. Solo el administrador las termina de vincular. */
export function usePorVincular() {
  const esAdmin = useAuthStore((s) => !!s.user?.roles?.includes('admin'));
  return useQuery({
    queryKey: CLAVE,
    queryFn: async () => (await api.get('/usuarios/por-vincular')).data.data as CuentaPorVincular[],
    enabled: esAdmin,
    refetchInterval: 60_000,
  });
}

export function useVincular() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: ({ id, dni }: { id: number; dni: string }) => api.patch(`/usuarios/${id}`, { dni }),
    onSettled: () => qc.invalidateQueries({ queryKey: ['usuarios'] }),
  });
}
