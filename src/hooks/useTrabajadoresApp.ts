import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import api from '@/lib/api';

export interface TrabajadorApp {
  dni: string;
  nombres: string;
  apellidos: string;
  telefono: string;
  correo?: string | null;
  /** Lo cambió desde la app: puede ser distinto del de Gestionate */
  correoActualizado?: boolean;
  cargo: string | null;
  area: string | null;
  estado: 'ACTIVO' | 'BLOQUEADO' | 'SUSPENDIDO';
  activoEnGestionate: boolean;
  /** Puede entrar: ya vinculó un celular y no se le quitó el acceso */
  acceso: boolean;
  sesionAbierta: boolean;
  conectado: boolean;
  ultimoAcceso: string | null;
  dispositivo: string | null;
  activadoEn: string | null;
  codigo: { expiraEn: string; vigente: boolean } | null;
  /** Alguien usó su contraseña correcta desde un celular que no es el suyo */
  intentoOtroCelular: string | null;
}

export interface MovimientoApp { id: number; tipo: string; detalle: string | null; createdAt: string }

const CLAVE = ['trabajadores-app'] as const;

export function useTrabajadoresApp() {
  return useQuery({
    queryKey: CLAVE,
    queryFn: async () => (await api.get('/panico-app/personal')).data.data as TrabajadorApp[],
    refetchInterval: 15_000,
  });
}

export function useMovimientosApp(dni: string) {
  return useQuery({
    queryKey: [...CLAVE, dni, 'movimientos'],
    queryFn: async () => (await api.get(`/panico-app/personal/${dni}/movimientos`)).data.data as MovimientoApp[],
  });
}

export function useCambiarAccesoApp() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async ({ dni, accion, motivo }: { dni: string; accion: 'cerrar-sesion' | 'quitar-acceso'; motivo?: string }) =>
      (await api.patch(`/panico-app/personal/${dni}/${accion}`, { motivo })).data.data,
    onSettled: () => qc.invalidateQueries({ queryKey: CLAVE }),
  });
}
