'use client';

import { useState } from 'react';
import { ArrowRightLeft, Building2, Loader2, Mail, MessageCircle, Users } from 'lucide-react';
import toast from 'react-hot-toast';
import { useDerivaciones, useDerivar, useDestinos, type Caso, type Derivacion } from '@/hooks/useCasos';
import { useAreasDerivacion } from '@/hooks/useAreasDerivacion';
import { useAuthStore } from '@/store/authStore';
import { rolVisible } from '@/lib/usuario';
import { cn } from '@/lib/utils';
import { BotonCaso } from './MarcoCaso';

const MIN_MOTIVO = 5;
const MEDIOS = {
  SUBGERENCIA: { label: 'Áreas', icono: Building2 },
  AREA: { label: 'Roles', icono: Users },
  CORREO: { label: 'Correo', icono: Mail },
  WHATSAPP: { label: 'WhatsApp', icono: MessageCircle },
} as const;
const CAMPO = 'w-full rounded-lg border border-gray-300 bg-white px-3 py-2 text-sm text-gray-800 dark:border-gray-600 dark:bg-gray-800 dark:text-gray-100';

const CORREO = { ENVIANDO: 'Enviando el correo a', ENVIADO: 'Enviado por correo a', FALLIDO: 'No salió el correo a' } as const;
const texto = (d: Derivacion) =>
  d.medio === 'AREA' ? `Pasó a ${d.destino}` : d.medio === 'CORREO' ? `${CORREO[d.estado]} ${d.destino}` : `Preparado por WhatsApp para ${d.destino}`;

/** Botón para enviar el caso a una subgerencia, a otro rol, a un correo o por WhatsApp. */
export default function Derivar({ caso, soloVer, onCambioDeArea }: { caso: Caso; soloVer: boolean; onCambioDeArea: () => void }) {
  const puede = useAuthStore((s) => s.acciones.includes('derivar')) && !soloVer;
  const [abierto, setAbierto] = useState(false);
  if (!puede) return null;
  return (
    <>
      <BotonCaso icono={ArrowRightLeft} tono="azul" onClick={() => setAbierto(true)}>Derivar caso</BotonCaso>
      {abierto && <Ventana caso={caso} onClose={() => setAbierto(false)} onCambioDeArea={onCambioDeArea} />}
    </>
  );
}

/** A dónde se envió antes y por qué. */
export function HistoriaDerivaciones({ caso }: { caso: Caso }) {
  const { data: hechas = [] } = useDerivaciones(caso);
  if (!hechas.length) return null;
  return (
    <div className="space-y-2 rounded-xl border border-blue-200 bg-blue-50/60 p-3 dark:border-blue-900 dark:bg-blue-950/20">
      <p className="flex items-center gap-1.5 text-xs font-semibold text-blue-700 dark:text-blue-400"><ArrowRightLeft className="h-3.5 w-3.5" /> Derivaciones</p>
      {hechas.map((d) => (
        <div key={d.id} className="text-xs text-gray-600 dark:text-gray-400">
          <p className="break-words text-sm text-gray-800 dark:text-gray-100">{d.motivo}</p>
          <p><strong className={d.estado === 'FALLIDO' ? 'text-red-600 dark:text-red-400' : ''}>{texto(d)}</strong>, {new Date(d.createdAt).toLocaleString('es-PE', { timeZone: 'America/Lima', dateStyle: 'short', timeStyle: 'short' })} por {d.derivadoPor}</p>
        </div>
      ))}
    </div>
  );
}

function Ventana({ caso, onClose, onCambioDeArea }: { caso: Caso; onClose: () => void; onCambioDeArea: () => void }) {
  const { data: destinos } = useDestinos(caso);
  const derivar = useDerivar(caso);
  const [medio, setMedio] = useState<keyof typeof MEDIOS>('SUBGERENCIA');
  const [subgerencia, setSubgerencia] = useState<{ id: number; correos: string[] }>();
  const [destino, setDestino] = useState<{ areaId: number; rolId: number }>();
  const [correo, setCorreo] = useState('');
  const [celular, setCelular] = useState('');
  const [motivo, setMotivo] = useState('');
  const [incluirContacto, setIncluirContacto] = useState(false);
  const destinoListo = medio === 'SUBGERENCIA' ? !!subgerencia?.correos.length : medio === 'AREA' ? !!destino : medio === 'CORREO' ? /^\S+@\S+\.\S{2,}$/.test(correo) : /^9\d{8}$/.test(celular);
  const listo = destinoListo && motivo.trim().length >= MIN_MOTIVO;

  const enviar = async () => {
    // Se abre con el clic: después de esperar al servidor el navegador la bloquearía
    const chat = medio === 'WHATSAPP' ? window.open('', '_blank') : null;
    try {
      const r = await derivar.mutateAsync({
        medio, motivo: motivo.trim(),
        ...(medio === 'AREA' ? destino : {
          incluirContacto,
          ...(medio === 'SUBGERENCIA' ? { subgerenciaId: subgerencia!.id, correos: subgerencia!.correos } : medio === 'CORREO' ? { correo } : { celular }),
        }),
      });
      if (r.url) {
        if (chat) chat.location.href = r.url;
        else window.location.href = r.url;
        toast.success('Falta tocar Enviar en WhatsApp', { duration: 6000 });
      } else if (r.enviadoA) {
        toast.success(`Derivado: el correo va en camino a ${r.enviadoA}`);
      } else {
        toast.success(`El caso pasó a ${r.area}: ${rolVisible([r.rol!])}`);
      }
      onClose();
      if (medio === 'AREA') onCambioDeArea();
    } catch (e: any) {
      chat?.close();
      toast.error([e?.response?.data?.message ?? 'No se pudo derivar'].flat().join('. '), { duration: 6000 });
    }
  };

  return (
    <div className="fixed inset-0 z-[60] flex items-center justify-center bg-black/60 p-4" role="dialog" aria-modal="true" aria-label="Derivar caso">
      <div className="max-h-[92vh] w-full max-w-md space-y-4 overflow-y-auto rounded-2xl bg-white p-5 shadow-2xl dark:bg-gray-900">
        <p className="font-bold text-gray-800 dark:text-gray-100">Derivar caso</p>
        <div className="grid grid-cols-4 gap-2">
          {(Object.keys(MEDIOS) as (keyof typeof MEDIOS)[]).map((m) => {
            const { label, icono: Icono } = MEDIOS[m];
            return (
              <button key={m} aria-pressed={medio === m} onClick={() => setMedio(m)}
                className={cn('flex flex-col items-center gap-1 rounded-xl border px-2 py-2.5 text-xs font-semibold', medio === m
                  ? 'border-blue-600 bg-blue-600 text-white' : 'border-gray-300 text-gray-600 hover:border-blue-400 dark:border-gray-600 dark:text-gray-300')}
              >
                <Icono className="h-4 w-4" /> {label}
              </button>
            );
          })}
        </div>

        {medio === 'SUBGERENCIA' && <Subgerencias elegida={subgerencia} onElegir={setSubgerencia} />}
        {medio === 'AREA' && (
          <div className="space-y-2">
            {!destinos && <div className="h-28 animate-pulse rounded-lg bg-gray-100 dark:bg-gray-800" />}
            {destinos && <p className="text-xs text-gray-500 dark:text-gray-400">Le llegará solo a las personas con el rol que elijas.</p>}
            {destinos?.map((d) => (
              <div key={d.id} className="space-y-1.5 rounded-lg border border-gray-200 p-2.5 dark:border-gray-700">
                <p className="text-xs font-semibold text-gray-500 dark:text-gray-400">{d.nombre}</p>
                {d.roles.map((r) => {
                  const elegido = destino?.areaId === d.id && destino.rolId === r.id;
                  return (
                    <button key={r.id} disabled={r.actual || !r.personas} aria-pressed={elegido} onClick={() => setDestino({ areaId: d.id, rolId: r.id })}
                      className={cn('flex w-full items-center justify-between gap-3 rounded-lg border px-3 py-2 text-left disabled:opacity-50', elegido ? 'border-blue-600 bg-blue-50 dark:bg-blue-950/40' : 'border-gray-300 dark:border-gray-600')}
                    >
                      <span className="text-sm font-semibold text-gray-800 dark:text-gray-100">{rolVisible([r.nombre])}</span>
                      <span className="shrink-0 text-xs text-gray-500 dark:text-gray-400">
                        {r.actual ? 'Está aquí' : !r.personas ? 'Nadie tiene este rol' : r.personas === 1 ? '1 persona' : `${r.personas} personas`}
                      </span>
                    </button>
                  );
                })}
                {!d.roles.length && <p className="text-xs text-amber-700 dark:text-amber-400">Aún no hay un rol que atienda esta área. Un administrador lo crea en Roles.</p>}
              </div>
            ))}
          </div>
        )}
        {medio === 'CORREO' && (
          <label className="block space-y-1 text-xs font-medium text-gray-600 dark:text-gray-300">
            <span>Correo de destino</span>
            <input type="email" autoFocus value={correo} onChange={(e) => setCorreo(e.target.value.trim())} placeholder="nombre@munisjl.gob.pe" className={CAMPO} />
            <span className="block font-normal text-gray-400">Lleva los datos del caso, el mapa y sus fotos o audio.</span>
          </label>
        )}
        {medio === 'WHATSAPP' && (
          <label className="block space-y-1 text-xs font-medium text-gray-600 dark:text-gray-300">
            <span>Celular de destino</span>
            <input inputMode="numeric" autoFocus value={celular} onChange={(e) => setCelular(e.target.value.replace(/\D/g, '').slice(0, 9))} placeholder="9XXXXXXXX" className={CAMPO} />
            <span className="block font-normal text-gray-400">Se abre WhatsApp con el mensaje escrito; tú tocas Enviar. No lleva fotos.</span>
          </label>
        )}

        <label className="block space-y-1 text-xs font-medium text-gray-600 dark:text-gray-300">
          <span>Motivo</span>
          <textarea rows={2} maxLength={300} value={motivo} onChange={(e) => setMotivo(e.target.value)} placeholder="Por qué le corresponde" className={cn(CAMPO, 'resize-none')} />
        </label>
        {medio !== 'AREA' && (
          <label className="flex items-start gap-2 text-xs text-gray-600 dark:text-gray-300">
            <input type="checkbox" checked={incluirContacto} onChange={(e) => setIncluirContacto(e.target.checked)} className="mt-0.5" />
            Incluir nombre y celular de quien reporta
          </label>
        )}

        <div className="flex gap-3">
          <button onClick={onClose} className="flex-1 rounded-xl border border-gray-300 py-2.5 text-sm font-semibold text-gray-700 hover:bg-gray-50 dark:border-gray-600 dark:text-gray-300 dark:hover:bg-gray-800">Cancelar</button>
          <button onClick={enviar} disabled={!listo || derivar.isPending} className="flex flex-1 items-center justify-center gap-2 rounded-xl bg-blue-600 py-2.5 text-sm font-semibold text-white hover:bg-blue-700 disabled:opacity-50">
            {derivar.isPending && <Loader2 className="h-4 w-4 animate-spin" />} {medio === 'WHATSAPP' ? 'Abrir WhatsApp' : 'Derivar'}
          </button>
        </div>
      </div>
    </div>
  );
}

/** Un clic en el área marca todos sus correos; se puede quitar a quien no corresponda. */
function Subgerencias({ elegida, onElegir }: { elegida?: { id: number; correos: string[] }; onElegir: (e: { id: number; correos: string[] }) => void }) {
  const { data: areas, isError } = useAreasDerivacion();
  if (isError) return <p className="text-sm text-red-600 dark:text-red-400">No se pudieron cargar las áreas. Cierra y vuelve a abrir.</p>;
  if (!areas) return <div className="h-40 animate-pulse rounded-lg bg-gray-100 dark:bg-gray-800" />;
  if (!areas.length) return <p className="text-sm text-gray-500 dark:text-gray-400">No hay áreas registradas.</p>;
  return (
    <div className="space-y-2">
      {areas.map((a) => {
        const activa = elegida?.id === a.id;
        const marcados = activa ? elegida.correos : [];
        return (
          <div key={a.id} className={cn('rounded-lg border', activa ? 'border-blue-600 bg-blue-50 dark:bg-blue-950/40' : 'border-gray-300 dark:border-gray-600', !a.correos.length && 'opacity-50')}>
            <button disabled={!a.correos.length} aria-pressed={activa} onClick={() => onElegir({ id: a.id, correos: a.correos })}
              className="flex w-full items-center justify-between gap-3 px-3 py-2 text-left"
            >
              <span className="text-sm font-semibold text-gray-800 dark:text-gray-100">{a.nombre}</span>
              <span className="shrink-0 text-xs text-gray-500 dark:text-gray-400">
                {!a.correos.length ? 'Sin correos' : activa ? `${marcados.length} de ${a.correos.length}` : a.correos.length === 1 ? '1 correo' : `${a.correos.length} correos`}
              </span>
            </button>
            {activa && (
              <div className="space-y-1.5 border-t border-blue-200 px-3 py-2 dark:border-blue-900">
                {a.correos.map((c) => (
                  <label key={c} className="flex items-center gap-2 text-sm text-gray-700 dark:text-gray-200">
                    <input type="checkbox" checked={marcados.includes(c)}
                      onChange={(e) => onElegir({ id: a.id, correos: a.correos.filter((x) => (x === c ? e.target.checked : marcados.includes(x))) })}
                    />
                    <span className="break-all">{c}</span>
                  </label>
                ))}
              </div>
            )}
          </div>
        );
      })}
    </div>
  );
}
