import { useEffect, useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import api from '@/lib/api';

/** Descarga un archivo con la sesión del operador y lo expone como URL local. */
export function useArchivo(ruta: string) {
  const { data: blob, isError } = useQuery({
    queryKey: ['archivo', ruta],
    queryFn: async () => (await api.get(ruta, { responseType: 'blob' })).data as Blob,
    staleTime: Infinity,
    gcTime: 60_000,
    retry: 1,
  });
  const [url, setUrl] = useState<string | null>(null);
  useEffect(() => {
    if (!blob) return;
    const u = URL.createObjectURL(blob);
    setUrl(u);
    return () => URL.revokeObjectURL(u);
  }, [blob]);
  return { url, error: isError };
}
