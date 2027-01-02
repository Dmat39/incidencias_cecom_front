'use client';

import { useState, type ReactNode } from 'react';
import dynamic from 'next/dynamic';
import { useRouter } from 'next/navigation';
import { ArrowLeft, Camera, CheckCircle, ClipboardCheck, FileCheck, MessageSquareText, Mic, Video, XCircle, type LucideIcon } from 'lucide-react';
import toast from 'react-hot-toast';
import {
  useArchivoReporte, useCambiarEstadoReporte, useValidarReporte,
  type ArchivoReporte, type EstadoReporte, type ReporteApp, type Validacion,
} from '@/hooks/useReportesApp';
import { CATEGORIAS, infoReporte } from './categoriasReporte';
import MarcoCaso, { BotonCaso, DatosCaso } from './MarcoCaso';
import ValidarForm from './ValidarForm';
import ConfirmarSinCodigo from './ConfirmarSinCodigo';
import Derivar, { HistoriaDerivaciones } from './Derivar';
import { useAuthStore } from '@/store/authStore';
import { cn } from '@/lib/utils';

const AlertaMapView = dynamic(() => import('./AlertaMapView'), {
  ssr: false,
  loading: () => <div className="w-full h-64 bg-gray-100 dark:bg-gray-800 animate-pulse" />,
});

export const ESTADOS: Record<EstadoReporte, { label: string; punto: string; cls: string }> = {
  RECIBIDO:    { label: 'Pendiente',   punto: 'bg-red-500',     cls: 'bg-red-50 dark:bg-red-500/10 text-red-700 dark:text-red-400 border-red-200 dark:border-red-500/25' },
  EN_ATENCION: { label: 'En atención', punto: 'bg-amber-500',   cls: 'bg-amber-50 dark:bg-amber-500/10 text-amber-700 dark:text-amber-400 border-amber-200 dark:border-amber-500/25' },
  ATENDIDO:    { label: 'Atendido',    punto: 'bg-emerald-500', cls: 'bg-emerald-50 dark:bg-emerald-500/10 text-emerald-700 dark:text-emerald-400 border-emerald-200 dark:border-emerald-500/25' },
  CERRADO:     { label: 'Cerrado',     punto: 'bg-slate-400',   cls: 'bg-slate-100 dark:bg-slate-500/10 text-slate-600 dark:text-slate-300 border-slate-200 dark:border-slate-500/25' },
};

export function EstadoReporteBadge({ estado }: { estado: EstadoReporte }) {
  const e = ESTADOS[estado];
  return (
    <span className={cn('inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-xs font-semibold whitespace-nowrap border', e.cls)}>
      <span className={cn('w-1.5 h-1.5 rounded-full', e.punto)} />
      {e.label}
    </span>
  );
}

export function mensajeError(e: any, porDefecto: string) {
  const m = e?.response?.data?.message;
  return typeof m === 'string' ? m : porDefecto;
}

function Archivo({ reporteId, archivo, chica }: { reporteId: number; archivo: ArchivoReporte; chica?: boolean }) {
  const { url, error } = useArchivoReporte(reporteId, archivo.id);
  const audio = archivo.tipo === 'AUDIO';
  if (error) return <p className="flex h-full items-center justify-center p-3 text-center text-xs text-red-500">No se pudo abrir</p>;
  if (!url) return <div className={cn('w-full animate-pulse rounded-lg bg-gray-200 dark:bg-gray-800', audio ? 'h-12' : 'h-full')} />;
  if (audio) return <audio src={url} controls className="w-full" />;
  if (archivo.tipo === 'VIDEO') return <video src={url} controls={!chica} className={cn('h-full w-full', chica ? 'object-cover' : 'object-contain')} />;
  // eslint-disable-next-line @next/next/no-img-element
  const foto = <img src={url} alt="Foto del caso" className={cn('h-full w-full', chica ? 'object-cover' : 'object-contain')} />;
  return chica ? foto : <a href={url} target="_blank" rel="noopener noreferrer" title="Abrir en grande">{foto}</a>;
}

function Titulo({ icono: Icono, children }: { icono: LucideIcon; children: ReactNode }) {
  return <h3 className="flex items-center gap-2 text-sm font-semibold text-gray-700 dark:text-gray-200"><Icono className="h-4 w-4 text-gray-400" /> {children}</h3>;
}

function Audios({ reporteId, archivos }: { reporteId: number; archivos: ArchivoReporte[] }) {
  const audios = archivos.filter((a) => a.tipo === 'AUDIO');
  if (!audios.length) return null;
  return (
    <div className="space-y-2">
      <Titulo icono={Mic}>Audio que grabó: escúchalo</Titulo>
      {audios.map((a) => <Archivo key={a.id} reporteId={reporteId} archivo={a} />)}
    </div>
  );
}

/** La foto o el video en grande; con varios, se elige abajo. */
function Evidencias({ reporteId, archivos }: { reporteId: number; archivos: ArchivoReporte[] }) {
  const visuales = archivos.filter((a) => a.tipo !== 'AUDIO');
  const [elegida, setElegida] = useState(visuales[0]?.id);
  const grande = visuales.find((a) => a.id === elegida);
  const video = grande?.tipo === 'VIDEO';
  return (
    <div className="space-y-5">
      {grande && (
        <div className="space-y-2">
          <div className="flex items-center justify-between gap-2">
            <Titulo icono={video ? Video : Camera}>{video ? 'Video' : 'Foto'} del lugar{visuales.length > 1 && ` (${visuales.indexOf(grande) + 1} de ${visuales.length})`}</Titulo>
            {!video && <span className="text-xs text-gray-500 dark:text-gray-400">Clic para ampliar</span>}
          </div>
          <div className="h-80 overflow-hidden rounded-xl bg-gray-950"><Archivo key={grande.id} reporteId={reporteId} archivo={grande} /></div>
          {visuales.length > 1 && (
            <div className="flex gap-2">
              {visuales.map((a, i) => (
                <button
                  key={a.id}
                  onClick={() => setElegida(a.id)}
                  aria-label={`Ver ${a.tipo === 'VIDEO' ? 'video' : 'foto'} ${i + 1}`}
                  aria-pressed={a.id === elegida}
                  className={cn('h-16 w-20 overflow-hidden rounded-lg border-2', a.id === elegida ? 'border-green-500' : 'border-transparent opacity-60 hover:opacity-100')}
                >
                  <Archivo reporteId={reporteId} archivo={a} chica />
                </button>
              ))}
            </div>
          )}
        </div>
      )}
      <Audios reporteId={reporteId} archivos={archivos} />
    </div>
  );
}

interface Props {
  reporte: ReporteApp;
  /** Lo está atendiendo otra persona */
  soloVer: boolean;
  aviso: ReactNode;
  onClose: () => void;
}

export default function DetalleReporte({ reporte, soloVer, aviso, onClose }: Props) {
  const router = useRouter();
  const permitidas = useAuthStore((s) => s.acciones);
  const acciones = soloVer ? [] : permitidas;
  const cambiar = useCambiarEstadoReporte();
  const validar = useValidarReporte();
  const [propio, setActual] = useState(reporte);
  const actual = soloVer ? reporte : propio;
  const [validando, setValidando] = useState(false);
  const [hueco, setHueco] = useState<HTMLElement | null>(null);
  const [cerrarSinCodigo, setCerrarSinCodigo] = useState<'ATENDIDO' | 'CERRADO' | null>(null);

  const categoria = CATEGORIAS[actual.categoria];
  const { label, icono: Icono } = infoReporte(actual);
  const abierto = actual.estado === 'RECIBIDO' || actual.estado === 'EN_ATENCION';
  const ocupado = cambiar.isPending || validar.isPending;

  async function marcar(estado: EstadoReporte, motivo?: string) {
    try {
      const nuevo = await cambiar.mutateAsync({ id: actual.id, estado, motivo });
      setActual((x) => ({ ...x, ...nuevo })); // conserva a dónde se derivó
      toast.success(`Reporte: ${ESTADOS[estado].label.toLowerCase()}`);
    } catch (e) {
      toast.error(mensajeError(e, 'No se pudo cambiar el estado'));
    }
  }

  async function generarCodigo(datos: Validacion) {
    try {
      const r = await validar.mutateAsync({ id: actual.id, ...datos });
      setActual((x) => ({
        ...x,
        estado: x.estado === 'CERRADO' ? x.estado : 'ATENDIDO',
        incidenciaCecom: { id: r.incidenciaId, codigoIncidencia: r.codigoIncidencia },
      }));
      toast.success(`Código ${r.codigoIncidencia} generado: ya está en Registro general`);
      if (r.evidenciasFallidas) toast.error(`${r.evidenciasFallidas} evidencia(s) no se pudieron copiar`, { duration: 8000 });
    } catch (e) {
      toast.error(mensajeError(e, 'No se pudo generar el código'));
    }
  }

  const caso = { clase: 'reporte' as const, id: actual.id };
  const conFoto = actual.archivos.some((a) => a.tipo !== 'AUDIO');
  const mapa = (
    <div className={cn('isolate overflow-hidden rounded-xl border border-gray-200 dark:border-gray-700', conFoto ? 'h-48' : 'h-80')}>
      <AlertaMapView lat={actual.lat} lng={actual.lng} etiqueta="Se reportó desde aquí" />
    </div>
  );
  const puedeCerrar = abierto && acciones.includes(actual.incidenciaCecom ? 'validar' : 'descartar');
  const puedeDerivar = acciones.includes('derivar');
  const puedeValidar = !actual.incidenciaCecom && acciones.includes('validar');
  const enFormulario = validando && puedeValidar;
  const hayPie = puedeDerivar || puedeCerrar || puedeValidar || !!actual.incidenciaCecom;
  const datos = (
    <DatosCaso
      nombre={`${actual.user.nombres} ${actual.user.apellidos}`}
      dni={actual.user.dni}
      telefono={actual.user.telefono}
      area={actual.esPersonal ? actual.area ?? 'Personal municipal' : undefined}
      fecha={actual.createdAt}
      ocurrido={actual.ocurridoEn}
      direccion={actual.direccionAprox}
      jurisdiccion={actual.jurisdiccion?.nombre}
      punto={actual}
      notas={
        <>
          {actual.motivoCierre && <p className="text-xs">Cerrado sin código: <strong>{actual.motivoCierre}</strong></p>}
          {actual.operadorRef && !abierto && <p className="text-xs">Gestionado por <strong>{actual.operadorRef}</strong></p>}
          {actual.operadorRef && actual.estado === 'EN_ATENCION' && <p className="text-xs">En atención por <strong>{actual.operadorRef}</strong></p>}
        </>
      }
    />
  );

  return (
    <>
      <MarcoCaso
        icono={Icono}
        color={categoria.color}
        titulo={label}
        detalle={`${categoria.label} · Reporte #${actual.id}`}
        estado={<EstadoReporteBadge estado={actual.estado} />}
        aviso={aviso}
        onClose={onClose}
        izquierda={
          <>
            {actual.archivos.length > 0 && <Evidencias reporteId={actual.id} archivos={actual.archivos} />}
            <div className="space-y-2">
              <Titulo icono={MessageSquareText}>Lo que escribió quien reporta</Titulo>
              <p className={cn('whitespace-pre-wrap break-words text-base leading-relaxed', actual.descripcion ? 'text-gray-900 dark:text-gray-50' : 'text-gray-500 dark:text-gray-400')}>
                {actual.descripcion || (actual.archivos.length ? 'No escribió nada: guíate por lo que envió.' : 'No escribió nada.')}
              </p>
            </div>
            {!conFoto && mapa}
          </>
        }
        derecha={
          <>
            {datos}
            {conFoto && mapa}
            <HistoriaDerivaciones caso={caso} />
          </>
        }
        enFormulario={enFormulario}
        formulario={puedeValidar && (
          <ValidarForm
            reporte={actual} ocupado={ocupado} validando={validar.isPending} hueco={hueco} onValidar={generarCodigo}
            audios={<Audios reporteId={actual.id} archivos={actual.archivos} />}
          />
        )}
        pie={hayPie && (enFormulario ? (
          <>
            <BotonCaso icono={ArrowLeft} tono="discreto" onClick={() => setValidando(false)}>Volver al caso</BotonCaso>
            <div ref={setHueco} className="ml-auto flex flex-wrap items-center justify-end gap-3" />
          </>
        ) : (
          <>
            <Derivar caso={caso} soloVer={soloVer} onCambioDeArea={onClose} />
            {puedeCerrar && (
              <BotonCaso icono={CheckCircle} tono={actual.incidenciaCecom ? 'verde' : 'discreto'} disabled={ocupado} onClick={() => (actual.incidenciaCecom ? marcar('ATENDIDO') : setCerrarSinCodigo('ATENDIDO'))}>
                {actual.incidenciaCecom ? 'Marcar atendido' : 'Atendido sin código'}
              </BotonCaso>
            )}
            {puedeCerrar && !actual.incidenciaCecom && (
              <BotonCaso icono={XCircle} tono="discreto" disabled={ocupado} onClick={() => setCerrarSinCodigo('CERRADO')}>Descartar</BotonCaso>
            )}
            {puedeValidar && (
              <span className="ml-auto">
                <BotonCaso icono={ClipboardCheck} tono="verde" onClick={() => setValidando(true)}>Validar caso</BotonCaso>
              </span>
            )}
            {actual.incidenciaCecom && (
              <span className="ml-auto">
                <BotonCaso icono={FileCheck} tono={puedeCerrar ? 'neutro' : 'verde'} onClick={() => router.push(`/incidencias/${actual.incidenciaCecom!.id}`)}>
                  Ver incidencia {actual.incidenciaCecom.codigoIncidencia}
                </BotonCaso>
              </span>
            )}
          </>
        ))}
      />

      {cerrarSinCodigo && (
        <ConfirmarSinCodigo
          accion={cerrarSinCodigo === 'CERRADO' ? 'Descartado' : 'Atendido'}
          onCancelar={() => setCerrarSinCodigo(null)}
          onConfirmar={(motivo) => { marcar(cerrarSinCodigo, motivo); setCerrarSinCodigo(null); }}
        />
      )}
    </>
  );
}
