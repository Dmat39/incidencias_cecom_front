import { useState, useCallback, useRef } from 'react';
import api from '@/lib/api';

export interface PersonalGestionate {
  id: number;
  dni: string;
  nombres: string;
  apellidos: string;
  cargo: string;
  subgerencia: string;
  areaId: number | null;
}

export type FuenteReportante = 'GESTIONATE' | 'MANUAL';

/** Busca personal activo de Gestionate, por DNI o por nombre. */
export function useGestionate() {
  const [personal,      setPersonal]      = useState<PersonalGestionate | null>(null);
  const [loading,       setLoading]       = useState(false);
  const [error,         setError]         = useState('');
  /** El DNI no existe allí: puede ser una persona nueva */
  const [noExiste,      setNoExiste]      = useState(false);
  const [nombreResults, setNombreResults] = useState<PersonalGestionate[]>([]);
  const [nombreLoading, setNombreLoading] = useState(false);
  // Descarta respuestas que llegan tarde, de una búsqueda anterior
  const turno = useRef(0);

  const limpiar = useCallback(() => {
    turno.current++;
    setPersonal(null);
    setError('');
    setNoExiste(false);
    setLoading(false);
    setNombreResults([]);
    setNombreLoading(false);
  }, []);

  const buscarPorDni = useCallback(async (dni: string) => {
    limpiar();
    const mio = turno.current;
    setLoading(true);
    try {
      const { data } = await api.get<{ data: PersonalGestionate }>(`/gestionate/personal/${dni}`);
      if (mio === turno.current) setPersonal(data.data);
    } catch (e: any) {
      const msg = e?.response?.data?.message;
      if (mio !== turno.current) return;
      setError(typeof msg === 'string' ? msg : 'No se pudo consultar Gestionate');
      setNoExiste(e?.response?.status === 404);
    } finally {
      if (mio === turno.current) setLoading(false);
    }
  }, [limpiar]);

  const buscarPorNombre = useCallback(async (q: string) => {
    limpiar();
    if (q.trim().length < 2) return;
    const mio = turno.current;
    setNombreLoading(true);
    try {
      const { data } = await api.get<{ data: PersonalGestionate[] }>('/gestionate/personal/buscar-nombre', { params: { q } });
      if (mio === turno.current) setNombreResults(data.data ?? []);
    } catch {
      if (mio === turno.current) setNombreResults([]);
    } finally {
      if (mio === turno.current) setNombreLoading(false);
    }
  }, [limpiar]);

  const seleccionar = useCallback((p: PersonalGestionate) => {
    limpiar();
    setPersonal(p);
  }, [limpiar]);

  return { personal, loading, error, noExiste, nombreResults, nombreLoading, buscarPorDni, buscarPorNombre, seleccionar, limpiar };
}
