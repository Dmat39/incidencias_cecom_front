import { useQuery } from '@tanstack/react-query';
import api from '@/lib/api';
import type { FilaHistorial } from './useReportesApp';

const LIMITE = 500;

/** Lo que llegó de la app, le toca a este usuario y todavía no tiene código: alertas SOS y reportes abiertos. */
export function usePorValidar(enabled = true) {
  return useQuery({
    queryKey: ['panico', 'por-validar'],
    enabled,
    refetchInterval: 30_000,
    refetchIntervalInBackground: true, // la alarma debe sonar aunque se esté en otra pestaña
    queryFn: async () => {
      const { data } = await api.get('/panico-app/historial', { params: { page: 1, limit: LIMITE, registro: 'por_validar' } });
      const filas = data.data.data as FilaHistorial[];
      return {
        alertas: filas.flatMap((f) => (f.clase === 'sos' ? [f.dato] : [])),
        reportes: filas.flatMap((f) => (f.clase === 'reporte' ? [f.dato] : [])),
      };
    },
  });
}
