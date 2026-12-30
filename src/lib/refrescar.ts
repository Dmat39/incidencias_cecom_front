import type { QueryClient, QueryKey } from '@tanstack/react-query';

const ESPERA_MS = 400;
const pendientes = new Map<string, QueryKey>();
let reloj: ReturnType<typeof setTimeout> | undefined;

/**
 * Vuelve a pedir esas listas por un aviso en vivo. Si llegan varios avisos juntos se piden una sola
 * vez: con muchas pantallas abiertas, el servidor queda libre para lo urgente.
 */
export function refrescarPronto(qc: QueryClient, ...claves: QueryKey[]) {
  for (const c of claves) pendientes.set(JSON.stringify(c), c);
  reloj ??= setTimeout(() => {
    reloj = undefined;
    const juntas = Array.from(pendientes.values());
    pendientes.clear();
    for (const queryKey of juntas) void qc.invalidateQueries({ queryKey });
  }, ESPERA_MS);
}
