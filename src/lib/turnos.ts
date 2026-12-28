import { create } from 'zustand';
import api from './api';
import { getSocket } from './socket';
import type { Caso } from '@/hooks/useCasos';
import type { FilaHistorial } from '@/hooks/useReportesApp';

/** Tiempo para pasar del detalle al formulario sin perder el caso */
const SOLTAR_MS = 2000;
const CONECTAR_MS = 3000;
/** Así reserva el servidor una pestaña que no logró la conexión en vivo */
const SIN_VIVO = 'sin-vivo';

export const claveCaso = ({ clase, id }: Caso) => `${clase}-${id}`;

interface Estado {
  /** Quién tiene abierto cada caso, según el servidor */
  turnos: Record<string, string>;
  /** Los que esta pestaña puede trabajar */
  mios: Record<string, boolean>;
  cargado: boolean;
}
export const useTurnos = create<Estado>()(() => ({ turnos: {}, mios: {}, cargado: false }));

const quitarDe = <T,>(mapa: Record<string, T>, clave: string) => {
  const { [clave]: _, ...resto } = mapa;
  return resto;
};

/** Otra persona lo tiene abierto: su nombre, o undefined si está libre o es de uno mismo. */
export const ajenoDe = (turnos: Record<string, string>, clave: string, yo?: string) =>
  turnos[clave] && turnos[clave] !== yo ? turnos[clave] : undefined;

export function anotarTurno({ por, ...caso }: Caso & { por: string | null }) {
  const clave = claveCaso(caso);
  useTurnos.setState((s) => ({ turnos: por ? { ...s.turnos, [clave]: por } : quitarDe(s.turnos, clave) }));
}

/** Otra persona se quedó con el caso: aquí pasa a solo lectura. */
export function perderTurno({ por, ...caso }: Caso & { por: string }) {
  const clave = claveCaso(caso);
  useTurnos.setState((s) => ({ mios: quitarDe(s.mios, clave), turnos: { ...s.turnos, [clave]: por } }));
}

/** Al entrar y en cada reconexión: lo que pasó mientras tanto no llegó en vivo. */
export async function cargarTurnos() {
  try {
    const lista = (await api.get('/panico-app/turnos')).data.data as (Caso & { por: string })[];
    useTurnos.setState({ turnos: Object.fromEntries(lista.map((t) => [claveCaso(t), t.por])) });
  } catch {
    // Se vuelve a pedir al reconectar; el servidor igual impide que dos trabajen el mismo caso
  } finally {
    useTurnos.setState({ cargado: true });
  }
}

async function socketId() {
  const s = getSocket();
  if (!s.connected) {
    await new Promise<void>((listo) => {
      const fin = () => { clearTimeout(reloj); s.off('connect', fin); listo(); };
      const reloj = setTimeout(fin, CONECTAR_MS);
      s.on('connect', fin);
    });
  }
  return s.id;
}

// Cuántas pantallas de esta pestaña usan cada caso
const usos = new Map<string, number>();
const relojes = new Map<string, ReturnType<typeof setTimeout>>();

function programarSoltar(caso: Caso) {
  const clave = claveCaso(caso);
  clearTimeout(relojes.get(clave));
  relojes.set(clave, setTimeout(() => {
    relojes.delete(clave);
    if (usos.get(clave) || !useTurnos.getState().mios[clave]) return;
    useTurnos.setState((s) => ({ mios: quitarDe(s.mios, clave) }));
    const { id } = getSocket();
    // Si no llega, el servidor lo libera solo al cerrarse la conexión
    api.delete(`/panico-app/casos/${caso.clase}/${caso.id}/turno/${id ?? SIN_VIVO}`).catch(() => {});
  }, SOLTAR_MS));
}

/** Pide el caso al servidor. `por` dice quién lo tiene si no se pudo. */
export async function tomarTurno(caso: Caso, forzar = false) {
  const { data } = await api.post(`/panico-app/casos/${caso.clase}/${caso.id}/turno`, { socketId: await socketId(), forzar });
  const res = data.data as { caso: FilaHistorial; por: string | null; puedeTomar: boolean };
  const clave = claveCaso(caso);
  if (res.por) perderTurno({ ...caso, por: res.por });
  else {
    useTurnos.setState((s) => ({ mios: { ...s.mios, [clave]: true } }));
    if (!usos.get(clave)) programarSoltar(caso); // si la pantalla no llega a abrirse
  }
  return res;
}

/** La pantalla usa el caso hasta que se llame a lo que devuelve. */
export function usarTurno(caso: Caso) {
  const clave = claveCaso(caso);
  usos.set(clave, (usos.get(clave) ?? 0) + 1);
  return () => {
    usos.set(clave, (usos.get(clave) ?? 1) - 1);
    programarSoltar(caso);
  };
}
