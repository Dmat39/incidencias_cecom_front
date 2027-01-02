import { useQuery, useMutation, useQueryClient, keepPreviousData } from '@tanstack/react-query';
import api from '@/lib/api';
import type {
  Incidencia,
  CreateIncidenciaDto,
  UpdateAtencionDto,
  FilterIncidenciaDto,
  PaginatedResponse,
  ApiResponse,
} from '@/types';

const KEYS = {
  all: ['incidencias'] as const,
  list: (filters: FilterIncidenciaDto) => ['incidencias', 'list', filters] as const,
  detail: (id: number) => ['incidencias', id] as const,
  stats: () => ['incidencias', 'stats'] as const,
};

export function useIncidencias(filters: FilterIncidenciaDto = {}) {
  return useQuery({
    queryKey: KEYS.list(filters),
    queryFn: async () => {
      const params = Object.fromEntries(
        Object.entries(filters).filter(([, v]) => v !== undefined && v !== '')
      );
      const { data } = await api.get<ApiResponse<PaginatedResponse<Incidencia>>>('/incidencias', { params });
      return data.data;
    },
    placeholderData: keepPreviousData,
  });
}

export function useIncidencia(id: number) {
  return useQuery({
    queryKey: KEYS.detail(id),
    queryFn: async () => {
      const { data } = await api.get<ApiResponse<Incidencia>>(`/incidencias/${id}`);
      return data.data;
    },
    enabled: !!id,
  });
}

/** Lo que se elige con un clic en el panel general */
export interface FiltrosPanel {
  areaId?: number;
  situacionId?: number;
  severidadId?: number;
  turno?: 'mañana' | 'tarde' | 'noche';
}

export function useIncidenciasStats(
  fechaInicio?: string,
  fechaFin?: string,
  tipoCasoIds?: number[],
  subTipoCasoIds?: number[],
  panel: FiltrosPanel = {},
) {
  return useQuery({
    queryKey: [...KEYS.stats(), fechaInicio, fechaFin, tipoCasoIds, subTipoCasoIds, panel],
    queryFn: async () => {
      const params: Record<string, string> = {};
      if (fechaInicio)              params.fechaInicio   = fechaInicio;
      if (fechaFin)                 params.fechaFin      = fechaFin;
      if (tipoCasoIds?.length)      params.tipoCasoIds   = tipoCasoIds.join(',');
      if (subTipoCasoIds?.length)   params.subTipoCasoIds = subTipoCasoIds.join(',');
      for (const [k, v] of Object.entries(panel)) if (v) params[k] = String(v);
      const { data } = await api.get<ApiResponse<any>>('/incidencias/stats', { params });
      return data.data;
    },
    // Al cambiar filtros se siguen mostrando los datos anteriores hasta que
    // llegan los nuevos: el panel transiciona en vez de mostrar esqueletos.
    placeholderData: keepPreviousData,
  });
}

/** Con una alerta SOS, el servidor guarda la incidencia y recién entonces cierra la alerta. */
export function useCreateIncidencia(alertaSosId?: number) {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async (dto: CreateIncidenciaDto) => {
      const ruta = alertaSosId ? `/panico-app/alertas/${alertaSosId}/incidencia` : '/incidencias';
      const { data } = await api.post<ApiResponse<Incidencia>>(ruta, dto);
      return data.data;
    },
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: KEYS.all });
      if (alertaSosId) qc.invalidateQueries({ queryKey: ['panico'] });
    },
  });
}

export function useUpdateIncidencia(id: number) {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async (dto: Partial<CreateIncidenciaDto>) => {
      const { data } = await api.patch<ApiResponse<Incidencia>>(`/incidencias/${id}`, dto);
      return data.data;
    },
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: KEYS.all });
      qc.invalidateQueries({ queryKey: KEYS.detail(id) });
    },
  });
}

export function useUpdateAtencion(id: number) {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async (dto: UpdateAtencionDto) => {
      const { data } = await api.patch<ApiResponse<Incidencia>>(`/incidencias/${id}/atencion`, dto);
      return data.data;
    },
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: KEYS.all });
      qc.invalidateQueries({ queryKey: KEYS.detail(id) });
    },
  });
}

export function useAssignSerenos(id: number) {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async (serenoIds: number[]) => {
      const { data } = await api.patch<ApiResponse<Incidencia>>(`/incidencias/${id}/serenos`, { serenosIds: serenoIds });
      return data.data;
    },
    onSuccess: () => qc.invalidateQueries({ queryKey: KEYS.detail(id) }),
  });
}

export interface MapaFilters {
  fechaInicio?: string;
  fechaFin?: string;
  turno?: 'mañana' | 'tarde' | 'noche';
}

export function useIncidenciasMapa(filters: MapaFilters = {}, enabled = true) {
  return useQuery({
    enabled,
    queryKey: ['incidencias', 'mapa', filters],
    queryFn: async () => {
      const params = Object.fromEntries(
        Object.entries(filters).filter(([, v]) => v !== undefined && v !== '')
      );
      const { data } = await api.get('/incidencias/mapa', { params });
      const { puntos, situaciones, tipos } = data.data as Record<'puntos' | 'situaciones' | 'tipos', any[]>;
      const porId = (filas: any[]) => new Map(filas.map((f) => [f.id, f]));
      const [s, t] = [porId(situaciones), porId(tipos)];
      return puntos.map((p) => ({ ...p, situacion: s.get(p.situacionId), tipoCaso: t.get(p.tipoCasoId) })) as Incidencia[];
    },
    // Al cambiar de fecha, los puntos anteriores siguen hasta que llegan los nuevos
    placeholderData: keepPreviousData,
    refetchInterval: (q) => (q.state.status === 'error' ? 10_000 : false),
    staleTime: 30 * 1000,
  });
}

export function useEvidencias(id: number) {
  return useQuery({
    queryKey: ['incidencias', id, 'evidencias'],
    queryFn: async () => {
      const { data } = await api.get<ApiResponse<any[]>>(`/evidencias/incidencia/${id}`);
      return data.data ?? [];
    },
    enabled: !!id,
  });
}

export function useUploadEvidencia(id: number) {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async (formData: FormData) => {
      const { data } = await api.post(`/incidencias/${id}/evidencias`, formData, {
        headers: { 'Content-Type': 'multipart/form-data' },
      });
      return data.data;
    },
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: KEYS.detail(id) });
      qc.invalidateQueries({ queryKey: ['incidencias', id, 'evidencias'] });
    },
  });
}
