import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import api from '@/lib/api';

export type EstadoApp = 'RECIBIDA' | 'ATENDIENDO' | 'FINALIZADA' | 'FALSA';

export interface PanicoAlerta {
  id: number;
  nombreReportante: string | null;
  telefonoReportante: string | null;
  dniReportante: string | null;
  latitud: number | null;
  longitud: number | null;
  direccion: string | null;
  registradoEn: string | null;
  estadoApp: EstadoApp | null;
  operadorRef: string | null;
  /** Por qué se cerró sin incidencia */
  motivoCierre?: string | null;
  /** Área a la que se derivó */
  derivadaA?: string | null;
  situacion: { id: number; descripcion: string } | null;
  jurisdiccion: { id: number; nombre: string } | null;
  incidenciaCecom: { id: number; codigoIncidencia: string } | null;
}

export interface PanicoStats {
  hoy: number;
  semana: number;
  porJurisdiccion: { nombre: string; count: number }[];
  ultimas: PanicoAlerta[];
}

const KEYS = {
  stats: () => ['panico', 'stats'] as const,
};

export interface CambiarEstadoVars {
  panicAlertId: number;
  estado: 'RECIBIDA' | 'ATENDIENDO' | 'FINALIZADA' | 'FALSA';
  /** Obligatorio al cerrarla sin incidencia */
  motivo?: string;
}

export interface BloquearUsuarioVars {
  dni: string;
  motivo: string;
  operadorRef: string;
  tipo?: 'BLOQUEADO' | 'SUSPENDIDO';
}

export function useCambiarEstadoAlerta() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async (vars: CambiarEstadoVars) => {
      const { data } = await api.patch(`/panico-app/alertas/${vars.panicAlertId}/estado`, {
        estado: vars.estado,
        motivo: vars.motivo,
      });
      return data.data as { alerta: any; sugerenciaBloqueo: any; datosPrellenados: any };
    },
    onSuccess: () => qc.invalidateQueries({ queryKey: ['panico'] }),
  });
}

export function useBloquearUsuarioPanico() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async (vars: BloquearUsuarioVars) => {
      const { data } = await api.patch('/panico-app/usuarios/bloquear', vars);
      return data.data;
    },
    onSuccess: () => qc.invalidateQueries({ queryKey: ['panico', 'vecinos'] }),
  });
}

export function usePanicoStats() {
  return useQuery({
    queryKey: KEYS.stats(),
    queryFn: async () => {
      const { data } = await api.get('/panico-app/stats');
      return data.data as PanicoStats;
    },
    refetchInterval: 30_000,
  });
}

// ── Vecinos App ───────────────────────────────────────────────────────────────

export interface VecinoApp {
  id: number;
  nombres: string;
  apellidos: string;
  dni: string;
  telefono: string;
  estado: 'ACTIVO' | 'BLOQUEADO' | 'SUSPENDIDO';
  contadorFalsas: number;
  ultimaAlerta: string | null;
  createdAt: string;
  esPersonal: boolean;
  cargo: string | null;
  area: string | null;
}

export interface BloqueHistorial {
  id: number;
  userId: number;
  motivo: string;
  tipo: string;
  operadorRef: string;
  createdAt: string;
}

export interface DesbloquearVars {
  usuarioId: number;
  operadorRef?: string;
}

export function useVecinosApp() {
  return useQuery({
    queryKey: ['panico', 'vecinos'],
    queryFn: async () => {
      const { data } = await api.get('/panico-app/usuarios');
      return data.data as VecinoApp[];
    },
  });
}

export function useBloqueoHistorial(usuarioId: number | null) {
  return useQuery({
    queryKey: ['panico', 'vecinos', usuarioId, 'bloqueos'],
    queryFn: async () => {
      const { data } = await api.get(`/panico-app/usuarios/${usuarioId}/bloqueos`);
      return data.data as BloqueHistorial[];
    },
    enabled: usuarioId !== null,
  });
}

export function useDesbloquearUsuario() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async (vars: DesbloquearVars) => {
      const { data } = await api.patch(`/panico-app/usuarios/${vars.usuarioId}/desbloquear`, {
        operadorRef: vars.operadorRef ?? 'cecom-operador',
      });
      return data.data;
    },
    onSuccess: () => qc.invalidateQueries({ queryKey: ['panico', 'vecinos'] }),
  });
}

/** Devuelve la contraseña temporal: solo se muestra esta vez. */
export function useRestablecerPasswordVecino() {
  return useMutation({
    mutationFn: async (usuarioId: number) => {
      const { data } = await api.patch(`/panico-app/usuarios/${usuarioId}/restablecer-password`);
      return data.data as { passwordTemporal: string };
    },
  });
}
