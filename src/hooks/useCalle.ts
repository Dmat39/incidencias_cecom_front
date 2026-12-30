import { useQuery } from '@tanstack/react-query';
import { direccionDe } from '@/lib/direccion';

/** Calle de un punto del mapa, para los casos que llegaron solo con GPS. */
export function useCalle(punto: { lat: number; lng: number } | null, buscar: boolean) {
  return useQuery({
    queryKey: ['direccion', punto?.lat, punto?.lng],
    queryFn: () => direccionDe(punto!.lat, punto!.lng),
    enabled: buscar && !!punto,
    staleTime: Infinity,
  });
}
