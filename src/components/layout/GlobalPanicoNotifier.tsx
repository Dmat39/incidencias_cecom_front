'use client';

import { useEffect, useRef, useState } from 'react';
import { useRouter } from 'next/navigation';
import { useQueryClient } from '@tanstack/react-query';
import toast from 'react-hot-toast';
import { BellOff, Siren, VolumeX } from 'lucide-react';
import { CATEGORIAS } from '@/components/alertas/categoriasReporte';
import type { Caso } from '@/hooks/useCasos';
import { usePorValidar } from '@/hooks/usePorValidar';
import type { CategoriaReporte } from '@/hooks/useReportesApp';
import { useSocket } from '@/hooks/useSocket';
import { comprobarSonido, permitirSonido, sonando, sonar, useAvisos, type AvisoCaso } from '@/lib/alarma';
import { refrescarPronto } from '@/lib/refrescar';
import { ajenoDe, anotarTurno, cargarTurnos, claveCaso, perderTurno, useTurnos } from '@/lib/turnos';
import { useAuthStore } from '@/store/authStore';

const TITULO = 'CECOM — Incidencias';
const REPETIR_MS = 4000;
const PARPADEO_MS = 1000;
/** Después solo queda el parlante rojo de la cabecera */
const AVISO_MUDO_MS = 8000;
/** Lo pendiente que no se avisó en su momento (sin conexión, CECOM cerrado) se recupera hasta este tiempo */
const RECUPERAR_MS = 24 * 60 * 60_000;
/** Recién llegado puede no estar todavía en la lista del servidor */
const GRACIA_MS = 15_000;
const MAX_A_LA_VISTA = 3;

interface Derivado { clase: 'sos' | 'reporte'; id: number; titulo: string; urgente: boolean; area: string; motivo: string; por: string }
interface Asignado { incidenciaId: number; codigo: string; area: string; por: string }

/**
 * Avisa de lo que llega, en cualquier pantalla. SOS y emergencias suenan hasta que alguien los
 * abra, los silencie o los atienda; lo demás suena una vez. Tocar el aviso abre ese caso.
 */
export default function GlobalPanicoNotifier() {
  const qc = useQueryClient();
  const router = useRouter();
  const valida = useAuthStore((s) => s.modulosPermitidos.includes('alertas'));
  const { data: pendientes, dataUpdatedAt } = usePorValidar(valida);
  const avisos = useAvisos((s) => s.avisos);
  const silenciados = useAvisos((s) => s.silenciados);
  const sonido = useAvisos((s) => s.sonido);
  const bloqueado = useAvisos((s) => s.bloqueado);
  const turnos = useTurnos((s) => s.turnos);
  const turnosCargados = useTurnos((s) => s.cargado);
  const activos = sonando({ avisos, silenciados }, turnos);
  const hayAlarma = activos.length > 0;
  const mudo = !sonido || bloqueado;
  const [avisoMudo, setAvisoMudo] = useState(false);
  /** Ya salieron en la lista: si dejan de estar, es que se atendieron */
  const enLista = useRef(new Set<string>());
  const rutaRef = useRef(router);
  rutaRef.current = router;

  useEffect(() => {
    comprobarSonido();
    const permitir = () => {
      void permitirSonido();
      // El navegador ignora el pedido si no viene de un clic
      if ('Notification' in window && Notification.permission === 'default') void Notification.requestPermission();
    };
    const eventos = ['pointerdown', 'keydown'] as const;
    eventos.forEach((e) => window.addEventListener(e, permitir));
    return () => eventos.forEach((e) => window.removeEventListener(e, permitir));
  }, []);

  useEffect(() => {
    setAvisoMudo(mudo);
    if (!mudo) return;
    const reloj = setTimeout(() => setAvisoMudo(false), AVISO_MUDO_MS);
    return () => clearTimeout(reloj);
  }, [mudo]);

  useEffect(() => {
    if (!hayAlarma) return;
    let alterna = false;
    const parpadear = () => {
      alterna = !alterna;
      document.title = alterna ? '🚨 CASO URGENTE' : TITULO;
    };
    void sonar('alarma');
    parpadear();
    const relojes = [setInterval(() => void sonar('alarma'), REPETIR_MS), setInterval(parpadear, PARPADEO_MS)];
    return () => { relojes.forEach(clearInterval); document.title = TITULO; };
  }, [hayAlarma]);

  useEffect(() => {
    if (valida) cargarTurnos();
    else useAvisos.getState().dejarSolo((a) => a.id.startsWith('incidencia-')); // ya no le tocan: que no sigan sonando
  }, [valida]);

  // Lo que otro ya atendió, derivó o cerró deja de avisar; lo que solo está viendo, espera por si lo deja
  useEffect(() => {
    if (!pendientes || !turnosCargados) return;
    const enManos = useTurnos.getState().turnos;
    const abiertos = new Set([
      ...pendientes.alertas.filter((a) => a.estadoApp === 'RECIBIDA' || enManos[`sos-${a.id}`]).map((a) => `sos-${a.id}`),
      ...pendientes.reportes.filter((r) => r.estado === 'RECIBIDO' || enManos[`reporte-${r.id}`]).map((r) => `reporte-${r.id}`),
    ]);
    abiertos.forEach((id) => enLista.current.add(id));
    useAvisos.getState().dejarSolo((a) => a.id.startsWith('incidencia-') || abiertos.has(a.id)
      || (!enLista.current.has(a.id) && dataUpdatedAt - a.llego < GRACIA_MS));
  }, [pendientes, dataUpdatedAt, turnosCargados]);

  const abrir = (a: AvisoCaso) => {
    if (a.id.startsWith('incidencia-')) useAvisos.getState().quitar(a.id); // un caso se quita cuando de verdad se abre
    toast.dismiss(a.id);
    rutaRef.current.push(a.href);
  };

  const yaAvisado = (id: string) => useAvisos.getState().vistos.includes(id);
  const avisar = (datos: Omit<AvisoCaso, 'llego'>) => {
    const aviso = { ...datos, llego: Date.now() };
    useAvisos.getState().agregar(aviso);
    if (!document.hasFocus() && 'Notification' in window && Notification.permission === 'granted') {
      const n = new Notification(aviso.titulo, { body: aviso.detalle, icon: '/logo.png', tag: aviso.id, requireInteraction: aviso.urgente });
      n.onclick = () => { window.focus(); abrir(aviso); n.close(); };
    }
    if (aviso.urgente) return; // lo muestra la tarjeta de alarma
    void sonar('aviso');
    toast.custom((t) => (
      <button
        className={`w-80 rounded-xl border border-gray-200 bg-white px-4 py-3 text-left shadow-xl transition-opacity dark:border-gray-700 dark:bg-gray-800 ${t.visible ? 'opacity-100' : 'opacity-0'}`}
        onClick={() => abrir(aviso)}
      >
        <span className="block text-sm font-bold text-gray-900 dark:text-gray-100">{aviso.titulo}</span>
        <span className="mt-0.5 block truncate text-xs text-gray-500 dark:text-gray-400">{aviso.detalle}</span>
        <span className="mt-1 block text-xs font-semibold text-green-700 dark:text-green-400">Abrir el caso</span>
      </button>
    ), { id: aviso.id, duration: 10_000, position: 'bottom-right' });
  };

  const avisarSos = (id: number) => {
    if (yaAvisado(`sos-${id}`)) return;
    avisar({ id: `sos-${id}`, titulo: 'Botón SOS', detalle: `Un vecino pide ayuda. Alerta #${id}`, href: `/validacion?abrir=sos-${id}`, urgente: true });
  };
  const avisarReporte = (id: number, categoria: CategoriaReporte, area?: string | null) => {
    if (yaAvisado(`reporte-${id}`)) return;
    avisar({
      id: `reporte-${id}`, titulo: `${area ?? 'Vecino'}: ${(CATEGORIAS[categoria] ?? CATEGORIAS.otros).label.toLowerCase()}`,
      detalle: `Reporte #${id} por validar`, href: `/validacion?abrir=reporte-${id}`, urgente: categoria === 'emergencia',
    });
  };

  // Lo urgente que llegó sin conexión, con CECOM cerrado o cuyo aviso se perdió: suena igual
  useEffect(() => {
    if (!pendientes || !turnosCargados) return;
    const reciente = (fecha?: string | null) => !!fecha && dataUpdatedAt - new Date(fecha).getTime() < RECUPERAR_MS;
    pendientes.alertas.filter((a) => a.estadoApp === 'RECIBIDA' && reciente(a.registradoEn)).forEach((a) => avisarSos(a.id));
    pendientes.reportes.filter((r) => r.categoria === 'emergencia' && r.estado === 'RECIBIDO' && reciente(r.createdAt))
      .forEach((r) => avisarReporte(r.id, r.categoria, r.esPersonal ? r.area ?? 'Personal municipal' : undefined));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [pendientes, dataUpdatedAt, turnosCargados]);

  const actualizar = () => refrescarPronto(qc, ['panico', 'por-validar'], ['panico', 'historial'], ['panico', 'caso'], ['panico', 'stats'], ['panico', 'subgerencias']);

  useSocket({
    'reporte-app-actualizado': ({ reporteId, estado }: { reporteId?: number; estado?: string }) => {
      if (estado === 'ATENDIDO' || estado === 'CERRADO') useAvisos.getState().quitar(`reporte-${reporteId}`);
      actualizar();
    },
    'alerta-panico-actualizada': ({ panicAlertId, estado }: { panicAlertId: number; estado: string }) => {
      if (estado === 'FINALIZADA' || estado === 'FALSA') useAvisos.getState().quitar(`sos-${panicAlertId}`);
      actualizar();
    },
    connect: () => { if (useAuthStore.getState().modulosPermitidos.includes('alertas')) { cargarTurnos(); actualizar(); } },
    'caso-turno': (t: Caso & { por: string | null }) => {
      const clave = claveCaso(t);
      const dejo = ajenoDe(useTurnos.getState().turnos, clave, useAuthStore.getState().user?.username);
      anotarTurno(t);
      if (t.por) return;
      // Otra persona lo dejó: si sigue pendiente y es urgente vuelve a sonar, también para quien ya lo había visto
      if (dejo) useAvisos.getState().olvidar(clave);
      actualizar();
    },
    'caso-perdido': (t: Caso & { por: string }) => {
      perderTurno(t);
      toast(`${t.por} tomó el caso que tenías abierto`, { icon: '👁️', duration: 8000 });
    },
    'nueva-incidencia': actualizar,
    'reporte-app-nuevo': ({ reporteId, categoria, area }: { reporteId: number; categoria: CategoriaReporte; area?: string }) => {
      actualizar();
      avisarReporte(reporteId, categoria, area);
    },
    'alerta-panico-nueva': ({ alertaId }: { alertaId: number }) => {
      actualizar();
      avisarSos(alertaId);
    },
    'caso-derivado': ({ clase, id, titulo, urgente, area, motivo, por }: Derivado) => {
      actualizar();
      if (por === useAuthStore.getState().user?.username) return;
      avisar({ id: `${clase}-${id}`, titulo: `Derivado a ${area}: ${titulo}`, detalle: motivo, href: `/validacion?abrir=${clase}-${id}`, urgente });
    },
    'correo-derivado': ({ clase, id, destino, enviado, omitidos }: Caso & { destino: string; enviado: boolean; omitidos: number }) => {
      qc.invalidateQueries({ queryKey: ['panico', 'caso', clase, id] });
      qc.invalidateQueries({ queryKey: ['panico', 'subgerencias'] });
      if (!enviado) toast.error(`No salió el correo a ${destino}. Vuelve a derivar el caso ${clase === 'sos' ? 'SOS' : 'reporte'} #${id}`, { duration: 15000 });
      else if (omitidos) toast.error(`${omitidos} archivo(s) no se adjuntaron al correo por su tamaño`, { duration: 7000 });
    },
    'caso-asignado': ({ incidenciaId, codigo, area, por }: Asignado) => {
      const { user, modulosPermitidos } = useAuthStore.getState();
      if (por === user?.username || !modulosPermitidos.includes('incidencias')) return;
      avisar({
        id: `incidencia-${incidenciaId}`, titulo: `Nuevo caso para ${area}`, detalle: `${codigo}, validado por ${por}`,
        href: `/incidencias/${incidenciaId}`, urgente: false,
      });
    },
  });

  const activar = async () => {
    useAvisos.setState({ sonido: true });
    await permitirSonido();
    void sonar('alarma'); // para comprobar que se oye
  };
  if (!hayAlarma) {
    if (!valida || !avisoMudo) return null;
    return (
      <button onClick={activar} className="fixed bottom-4 right-4 z-40 flex items-center gap-2 rounded-xl border border-amber-300 bg-amber-50 px-4 py-3 text-sm font-semibold text-amber-900 shadow-xl hover:bg-amber-100 dark:border-amber-700 dark:bg-amber-950 dark:text-amber-200">
        <VolumeX className="h-4 w-4" /> No oirás las alarmas. Haz clic para activar el sonido
      </button>
    );
  }
  return (
    <div role="alert" className="fixed bottom-4 right-4 z-40 w-80 overflow-hidden rounded-xl border border-red-300 bg-white shadow-2xl dark:border-red-800 dark:bg-gray-900">
      <div className="flex items-center gap-2 bg-red-600 px-4 py-2 text-sm font-bold text-white">
        <Siren className="h-4 w-4 animate-pulse" />
        <span className="flex-1">{activos.length === 1 ? 'Caso urgente' : `${activos.length} casos urgentes`}</span>
        <button onClick={() => useAvisos.getState().silenciar()} className="flex items-center gap-1 rounded px-1.5 py-0.5 text-xs font-semibold hover:bg-red-700">
          <BellOff className="h-3.5 w-3.5" /> Silenciar
        </button>
      </div>
      {mudo && (
        <button onClick={activar} className="flex w-full items-center gap-2 bg-amber-100 px-4 py-2 text-left text-xs font-semibold text-amber-900 hover:bg-amber-200 dark:bg-amber-950 dark:text-amber-200">
          <VolumeX className="h-4 w-4" /> Sin sonido. Haz clic para activarlo
        </button>
      )}
      {activos.slice(0, MAX_A_LA_VISTA).map((a) => (
        <button key={a.id} onClick={() => abrir(a)} className="flex w-full items-center gap-3 border-t border-gray-100 px-4 py-2.5 text-left hover:bg-red-50 dark:border-gray-800 dark:hover:bg-red-950/30">
          <span className="min-w-0 flex-1">
            <span className="block truncate text-sm font-semibold text-gray-900 dark:text-gray-100">{a.titulo}</span>
            <span className="block truncate text-xs text-gray-500 dark:text-gray-400">{a.detalle}</span>
          </span>
          <span className="text-xs font-semibold text-red-600 dark:text-red-400">Abrir</span>
        </button>
      ))}
      {activos.length > MAX_A_LA_VISTA && <p className="border-t border-gray-100 px-4 py-2 text-xs text-gray-500 dark:border-gray-800">Y {activos.length - MAX_A_LA_VISTA} más en la campana</p>}
    </div>
  );
}
