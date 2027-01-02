import { useEffect, useState } from 'react';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import toast from 'react-hot-toast';
import { getSocket } from '@/lib/socket';
import { ajenoDe, claveCaso, tomarTurno, usarTurno, useTurnos } from '@/lib/turnos';
import { useAuthStore } from '@/store/authStore';
import { traerCaso, type Caso } from './useCasos';
import type { FilaHistorial } from './useReportesApp';
import { useAvisos } from '@/lib/alarma';

const mensaje = (e: any, porDefecto: string) => {
  const m = e?.response?.data?.message;
  return typeof m === 'string' ? m : porDefecto;
};

const RENOVAR_MS = 15_000;
const claveVer = (caso: Caso | null) => ['panico', 'caso', caso?.clase, caso?.id, 'ver'];

/** Mantiene el caso reservado mientras la pantalla está abierta, también si se corta la conexión. */
export function useTurno(caso?: Caso, pedir = false) {
  const clase = caso?.clase;
  const id = caso?.id;
  const clave = caso && claveCaso(caso);
  const yo = useAuthStore((s) => s.user?.username);
  const mio = useTurnos((s) => !clave || !!s.mios[clave]);
  const ajeno = useTurnos((s) => (clave ? ajenoDe(s.turnos, clave, yo) : undefined));

  useEffect(() => {
    if (!clase || !id) return;
    const este = { clase, id };
    const soltar = usarTurno(este);
    const retomar = () => {
      if (!useTurnos.getState().mios[claveCaso(este)]) return;
      tomarTurno(este).then(({ por }) => {
        if (por) toast.error(`Se cortó tu conexión y ${por} tomó el caso`, { duration: 8000 });
      }, () => {});
    };
    if (pedir) tomarTurno(este).catch((e) => toast.error(mensaje(e, 'No se pudo reservar el caso')));
    const socket = getSocket();
    socket.on('connect', retomar);
    // Sin conexión en vivo el turno vence: hay que renovarlo
    const reloj = setInterval(() => { if (!socket.connected) retomar(); }, RENOVAR_MS);
    return () => { socket.off('connect', retomar); clearInterval(reloj); soltar(); };
  }, [clase, id, pedir]);

  return { mio, ajeno };
}

/** El caso abierto en pantalla, sea SOS o reporte. Solo una persona a la vez puede trabajarlo. */
export function useAbrirCaso() {
  const qc = useQueryClient();
  // `vez` cambia en cada apertura: el detalle empieza con los datos de ahora
  const [abierto, setAbierto] = useState<(Caso & { fila: FilaHistorial; puedeTomar: boolean; vez: number }) | null>(null);
  // Se renueva solo cuando cambia algo en Validación general
  const { data: alDia, error } = useQuery({
    queryKey: claveVer(abierto),
    enabled: !!abierto,
    staleTime: Infinity,
    queryFn: () => traerCaso(abierto!),
  });

  // Le cambiaron el rol, o el caso pasó a otro, mientras lo tenía abierto
  const sinPermiso = [403, 404].includes((error as any)?.response?.status);
  useEffect(() => {
    if (!sinPermiso) return;
    setAbierto(null);
    toast.error('Este caso ya no te corresponde', { id: 'caso-ajeno' });
  }, [sinPermiso]);

  async function abrir(caso: Caso, forzar = false) {
    const clave = claveCaso(caso);
    try {
      const { caso: fila, por, puedeTomar } = await tomarTurno(caso, forzar);
      if (por && !puedeTomar) {
        toast.error(`${por} está viendo este caso`, { id: `turno-${clave}`, duration: 5000 });
        return;
      }
      qc.setQueryData(claveVer(caso), fila);
      setAbierto({ ...caso, fila, puedeTomar, vez: Date.now() });
      if (!por) useAvisos.getState().quitar(clave);
    } catch (e: any) {
      if (e?.response?.status === 404) useAvisos.getState().quitar(clave);
      toast.error(mensaje(e, 'No se pudo abrir el caso'));
    }
  }

  return { abierto: abierto && { ...abierto, fila: alDia ?? abierto.fila }, abrir, cerrar: () => setAbierto(null) };
}
