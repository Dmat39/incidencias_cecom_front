'use client';

import { useState } from 'react';
import { useRouter } from 'next/navigation';
import { useQueryClient } from '@tanstack/react-query';
import toast from 'react-hot-toast';
import { Bell, Mail, UserPlus, Volume2, VolumeX } from 'lucide-react';
import CorreosPorAprobar from '@/components/usuarios/CorreosPorAprobar';
import PorVincular from '@/components/usuarios/PorVincular';
import { Popover, PopoverContent, PopoverTrigger } from '@/components/ui/popover';
import { CLAVE_CORREOS, useCorreosPorAprobar } from '@/hooks/useCorreosPorAprobar';
import { usePorVincular } from '@/hooks/usePorVincular';
import { useSocket } from '@/hooks/useSocket';
import { permitirSonido, sonar, useAvisos } from '@/lib/alarma';
import { useTurnos } from '@/lib/turnos';
import { cn } from '@/lib/utils';

const BOTON = 'relative rounded-md p-2 text-gray-400 transition-colors hover:bg-gray-100 hover:text-gray-600 dark:text-gray-500 dark:hover:bg-gray-800 dark:hover:text-gray-300';
const hora = (ms: number) => new Date(ms).toLocaleTimeString('es-PE', { timeZone: 'America/Lima', hour: '2-digit', minute: '2-digit', hour12: false });

/** Casos sin abrir, correos del personal por aprobar y personas sin vincular, y el sonido de las alarmas. */
export default function Campana() {
  const router = useRouter();
  const qc = useQueryClient();
  const [abierta, setAbierta] = useState(false);
  const [correos, setCorreos] = useState(false);
  const [vincular, setVincular] = useState(false);
  const { avisos, sonido, bloqueado, quitar, vaciar } = useAvisos();
  const turnos = useTurnos((s) => s.turnos);
  const { data: pedidos = [] } = useCorreosPorAprobar();
  const { data: sinVincular = [] } = usePorVincular();
  const total = avisos.length + pedidos.length + sinVincular.length;
  const actualizar = () => qc.invalidateQueries({ queryKey: CLAVE_CORREOS });

  useSocket({
    'correo-por-aprobar': ({ nombre }: { nombre: string }) => {
      actualizar();
      toast(`${nombre} cambió su correo: falta aprobarlo`, {
        id: 'correo-por-aprobar', icon: '✉️', duration: 5000, position: 'bottom-right',
      });
    },
    'correo-resuelto': actualizar,
  });

  const alternarSonido = async () => {
    const activar = bloqueado || !sonido;
    useAvisos.setState({ sonido: activar });
    if (!activar) return;
    await permitirSonido();
    void sonar('alarma'); // para comprobar que se oye
  };
  const textoSonido = bloqueado ? 'El navegador bloqueó el sonido: toca aquí para activarlo'
    : sonido ? 'Sonido activado. Toca para apagarlo' : 'Sonido apagado: no oirás las alarmas. Toca para activarlo';
  const Altavoz = sonido && !bloqueado ? Volume2 : VolumeX;
  const titulo = !total ? 'Sin avisos' : total === 1 ? '1 aviso' : `${total} avisos`;

  return (
    <>
      <button title={textoSonido} aria-label={textoSonido} onClick={alternarSonido} className={cn(BOTON, (!sonido || bloqueado) && 'text-red-600 dark:text-red-400')}>
        <Altavoz className="h-5 w-5" />
      </button>
      <Popover open={abierta} onOpenChange={setAbierta}>
        <PopoverTrigger title={titulo} aria-label={titulo} className={BOTON}>
          <Bell className="h-5 w-5" />
          {total > 0 && (
            <span className="absolute right-0.5 top-0.5 flex h-4 min-w-4 items-center justify-center rounded-full bg-red-600 px-1 text-[10px] font-bold text-white">
              {total > 99 ? '99+' : total}
            </span>
          )}
        </PopoverTrigger>
        <PopoverContent align="end" className="w-80 gap-0 p-0">
          <div className="flex items-center justify-between border-b border-gray-100 px-4 py-2.5 dark:border-gray-800">
            <p className="font-semibold">Avisos</p>
            {avisos.length > 0 && <button onClick={vaciar} className="text-xs text-gray-500 hover:text-red-600">Marcar como vistos</button>}
          </div>
          {pedidos.length > 0 && (
            <button onClick={() => { setAbierta(false); setCorreos(true); }} className="flex items-center gap-3 border-b border-gray-100 px-4 py-3 text-left hover:bg-gray-50 dark:border-gray-800 dark:hover:bg-gray-800">
              <Mail className="h-4 w-4 shrink-0 text-blue-600" />
              <span className="text-sm font-medium">{pedidos.length === 1 ? '1 correo por aprobar' : `${pedidos.length} correos por aprobar`}</span>
            </button>
          )}
          {sinVincular.length > 0 && (
            <button onClick={() => { setAbierta(false); setVincular(true); }} className="flex items-center gap-3 border-b border-gray-100 px-4 py-3 text-left hover:bg-gray-50 dark:border-gray-800 dark:hover:bg-gray-800">
              <UserPlus className="h-4 w-4 shrink-0 text-amber-600" />
              <span className="text-sm font-medium">{sinVincular.length === 1 ? '1 persona sin vincular' : `${sinVincular.length} personas sin vincular`}</span>
            </button>
          )}
          <div className="max-h-80 overflow-y-auto">
            {avisos.map((a) => (
              <button
                key={a.id}
                onClick={() => { if (a.id.startsWith('incidencia-')) quitar(a.id); setAbierta(false); router.push(a.href); }}
                className="flex w-full items-start gap-3 px-4 py-2.5 text-left hover:bg-gray-50 dark:hover:bg-gray-800"
              >
                <span className={cn('mt-1.5 h-2 w-2 shrink-0 rounded-full', a.urgente ? 'bg-red-600' : 'bg-green-600')} />
                <span className="min-w-0 flex-1">
                  <span className="block truncate text-sm font-medium">{a.titulo}</span>
                  <span className="block truncate text-xs text-gray-500 dark:text-gray-400">{turnos[a.id] ? `Lo está viendo ${turnos[a.id]}` : a.detalle}</span>
                </span>
                <span className="text-xs text-gray-400">{hora(a.llego)}</span>
              </button>
            ))}
            {!total && <p className="px-4 py-8 text-center text-sm text-gray-400">No tienes avisos</p>}
          </div>
        </PopoverContent>
      </Popover>
      {vincular && <PorVincular onClose={() => setVincular(false)} />}
      {correos && <CorreosPorAprobar onClose={() => setCorreos(false)} />}
    </>
  );
}
