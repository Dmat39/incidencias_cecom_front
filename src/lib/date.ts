import { format } from 'date-fns';
import { es } from 'date-fns/locale';

export function formatDate(
  isoString: string | null | undefined,
  pattern: string,
): string {
  if (!isoString) return '-';
  return format(new Date(isoString), pattern, { locale: es });
}

export const fecha = (iso: string) =>
  new Date(iso).toLocaleString('es-PE', { timeZone: 'America/Lima', dateStyle: 'short', timeStyle: 'short' });

/** Tiempo transcurrido en palabras. */
export function hace(iso: string) {
  const min = Math.floor((Date.now() - new Date(iso).getTime()) / 60_000);
  if (min < 1) return 'hace un momento';
  if (min < 60) return `hace ${min} min`;
  if (min < 24 * 60) return `hace ${Math.floor(min / 60)} h`;
  return fecha(iso);
}
