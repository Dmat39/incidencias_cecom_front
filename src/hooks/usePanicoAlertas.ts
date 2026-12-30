import { keepPreviousData, useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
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
  /** Cómo está su cuenta en la app */
  estadoReportante?: VecinoApp['estado'] | null;
  situacion: { id: number; descripcion: string } | null;
  jurisdiccion: { id: number; nombre: string } | null;
  incidenciaCecom: { id: number; codigoIncidencia: string } | null;
}

export interface ValidacionStats {
  total: number;
  /** De cualquier fecha */
  porValidar: number;
  sos: number;
  /** El botón SOS cuenta dentro de emergencia */
  categorias: Record<'emergencia' | 'incidente' | 'otros', number>;
  /** Vecinos y cada área que atiende; lo derivado cuenta en la que lo recibió */
  grupos: { nombre: string; total: number; derivados: number; por_validar: number; con_codigo: number; sin_codigo: number; descartado: number }[];
  zonas: { nombre: string; total: number }[];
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
    onSuccess: () => qc.invalidateQueries({ queryKey: ['panico'] }), // sus casos también muestran el bloqueo
  });
}

export function useValidacionStats(desde: string, hasta: string) {
  return useQuery({
    queryKey: [...KEYS.stats(), desde, hasta],
    queryFn: async () => {
      const { data } = await api.get('/panico-app/stats', { params: { desde, hasta } });
      return data.data as ValidacionStats;
    },
    placeholderData: keepPreviousData,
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

interface PaginaVecinos {
  data: VecinoApp[];
  total: number;
  page: number;
  totalPages: number;
  /** De todas las cuentas, sin los filtros */
  resumen: Record<VecinoApp['estado'] | 'conFalsas', number>;
}

export function useVecinosApp(filtros: { page: number; buscar?: string; estado?: VecinoApp['estado'] }) {
  return useQuery({
    queryKey: ['panico', 'vecinos', filtros],
    queryFn: async () => {
      const { data } = await api.get('/panico-app/usuarios', { params: { ...filtros, limit: 20 } });
      return data.data as PaginaVecinos;
    },
    placeholderData: keepPreviousData,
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
    onSuccess: () => qc.invalidateQueries({ queryKey: ['panico'] }), // sus casos también muestran el bloqueo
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
