'use client';

import { useEffect, useState, type ReactNode } from 'react';
import dynamic from 'next/dynamic';
import { useRouter } from 'next/navigation';
import { CheckCircle, FileCheck, FilePlus, Loader2, Lock, ShieldAlert, Siren, X, XCircle } from 'lucide-react';
import toast from 'react-hot-toast';
import { useCambiarEstadoAlerta, useBloquearUsuarioPanico, type PanicoAlerta } from '@/hooks/usePanicoAlertas';
import { useAuthStore } from '@/store/authStore';
import ConfirmarSinCodigo from './ConfirmarSinCodigo';
import Derivar, { HistoriaDerivaciones } from './Derivar';
import MarcoCaso, { BotonCaso, DatosCaso } from './MarcoCaso';

const AlertaMapView = dynamic(
  () => import('./AlertaMapView'),
  { ssr: false, loading: () => <div className="w-full h-72 bg-gray-100 dark:bg-gray-800 rounded-xl animate-pulse" /> },
);

export function PanicoBadge({ estado }: { estado: string | null }) {
  if (!estado) return null;
  const map: Record<string, { label: string; dot: string; cls: string }> = {
    RECIBIDA:   {
      label: 'Pendiente',
      dot:   'bg-red-500',
      cls:   'bg-red-50 dark:bg-red-500/10 text-red-700 dark:text-red-400 border border-red-200 dark:border-red-500/25',
    },
    ATENDIENDO: {
      label: 'En atención',
      dot:   'bg-amber-500',
      cls:   'bg-amber-50 dark:bg-amber-500/10 text-amber-700 dark:text-amber-400 border border-amber-200 dark:border-amber-500/25',
    },
    FINALIZADA: {
      label: 'Atendida',
      dot:   'bg-emerald-500',
      cls:   'bg-emerald-50 dark:bg-emerald-500/10 text-emerald-700 dark:text-emerald-400 border border-emerald-200 dark:border-emerald-500/25',
    },
    FALSA:      {
      label: 'Falsa alarma',
      dot:   'bg-slate-400',
      cls:   'bg-slate-100 dark:bg-slate-500/10 text-slate-600 dark:text-slate-300 border border-slate-200 dark:border-slate-500/25',
    },
  };
  const item = map[estado] ?? { label: estado, dot: 'bg-gray-400', cls: 'bg-gray-100 dark:bg-gray-700 text-gray-600 dark:text-gray-300 border border-gray-200 dark:border-gray-600' };
  return (
    <span className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-xs font-semibold whitespace-nowrap ${item.cls}`}>
      <span className={`w-1.5 h-1.5 rounded-full flex-shrink-0 ${item.dot}`} />
      {item.label}
    </span>
  );
}

// ── Modal de bloqueo ──────────────────────────────────────────────────────────

interface BloqueoModalProps {
  dni: string;
  nombre: string;
  onConfirm: (motivo: string, tipo: 'BLOQUEADO' | 'SUSPENDIDO') => void;
  onClose: () => void;
  cargando: boolean;
}

function BloqueoModal({ dni, nombre, onConfirm, onClose, cargando }: BloqueoModalProps) {
  const [motivo, setMotivo] = useState('');
  const [tipo, setTipo] = useState<'BLOQUEADO' | 'SUSPENDIDO'>('BLOQUEADO');

  return (
    <div className="fixed inset-0 z-[60] flex items-center justify-center bg-black/60 p-4">
      <div className="bg-white dark:bg-gray-900 rounded-2xl shadow-2xl w-full max-w-md">
        <div className="flex items-center justify-between px-5 py-4 border-b border-gray-200 dark:border-gray-700">
          <div className="flex items-center gap-2">
            <Lock className="h-4 w-4 text-red-600" />
            <span className="font-bold text-gray-800 dark:text-gray-100">Bloquear usuario</span>
          </div>
          <button onClick={onClose} className="p-1.5 hover:bg-gray-100 dark:hover:bg-gray-800 rounded-lg transition-colors">
            <X className="h-4 w-4 text-gray-500" />
          </button>
        </div>
        <div className="p-5 space-y-4">
          <p className="text-sm text-gray-600 dark:text-gray-400">
            <strong>{nombre}</strong> · DNI {dni}
          </p>
          <div>
            <label className="block text-xs font-medium text-gray-700 dark:text-gray-300 mb-1">Tipo de bloqueo</label>
            <select
              value={tipo}
              onChange={(e) => setTipo(e.target.value as 'BLOQUEADO' | 'SUSPENDIDO')}
              className="w-full border border-gray-300 dark:border-gray-600 rounded-lg px-3 py-2 text-sm bg-white dark:bg-gray-800 dark:text-gray-200 focus:outline-none focus:ring-2 focus:ring-red-500"
            >
              <option value="BLOQUEADO">Bloqueado (permanente)</option>
              <option value="SUSPENDIDO">Suspendido (temporal)</option>
            </select>
          </div>
          <div>
            <label className="block text-xs font-medium text-gray-700 dark:text-gray-300 mb-1">Motivo <span className="text-red-500">*</span></label>
            <textarea
              value={motivo}
              onChange={(e) => setMotivo(e.target.value)}
              rows={3}
              placeholder="Explica el motivo del bloqueo (mín. 5 caracteres)..."
              className="w-full border border-gray-300 dark:border-gray-600 rounded-lg px-3 py-2 text-sm bg-white dark:bg-gray-800 dark:text-gray-200 focus:outline-none focus:ring-2 focus:ring-red-500 resize-none"
            />
          </div>
          <div className="flex gap-3 pt-1">
            <button
              onClick={onClose}
              className="flex-1 border border-gray-300 dark:border-gray-600 text-gray-700 dark:text-gray-300 font-semibold text-sm py-2.5 rounded-xl hover:bg-gray-50 dark:hover:bg-gray-800 transition-colors"
            >
              Cancelar
            </button>
            <button
              disabled={motivo.trim().length < 5 || cargando}
              onClick={() => onConfirm(motivo.trim(), tipo)}
              className="flex-1 flex items-center justify-center gap-2 bg-red-600 hover:bg-red-700 disabled:opacity-50 text-white font-semibold text-sm py-2.5 rounded-xl transition-colors"
            >
              {cargando ? <Loader2 className="h-4 w-4 animate-spin" /> : <Lock className="h-4 w-4" />}
              Confirmar bloqueo
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}

// ── Panel de detalle ──────────────────────────────────────────────────────────

interface DetallePanelProps {
  alerta: PanicoAlerta;
  /** La está atendiendo otra persona */
  soloVer: boolean;
  aviso: ReactNode;
  onClose: () => void;
}

export default function DetalleAlerta({ alerta, soloVer, aviso, onClose }: DetallePanelProps) {
  const router        = useRouter();
  const currentUser   = useAuthStore((s) => s.user);
  const permitidas    = useAuthStore((s) => s.acciones);
  const acciones      = soloVer ? [] : permitidas;
  const puedeValidar  = acciones.includes('validar');
  const panicAlertId  = alerta.id;
  const dni           = alerta.dniReportante;
  const nombre        = alerta.nombreReportante ?? '—';

  const [estadoPanico, setEstadoPanico]     = useState<string | null>(alerta.estadoApp ?? null);

  // Cámaras cercanas desde SIVECAM
  const [camaras, setCamaras] = useState<any[]>([]);
  const [camarasCargando, setCamarasCargando] = useState(false);

  useEffect(() => {
    if (!alerta.latitud || !alerta.longitud) return;
    setCamarasCargando(true);
    fetch(
      `${process.env.NEXT_PUBLIC_SIVECAM_API_URL}/api/camaras/cercanas?lat=${alerta.latitud}&lng=${alerta.longitud}&radio=500`,
    )
      .then((r) => r.json())
      .then((data) => setCamaras(Array.isArray(data) ? data : (data?.data ?? [])))
      .catch(() => setCamaras([]))
      .finally(() => setCamarasCargando(false));
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [alerta.id]);

  // Radios GPS cercanas desde SIVECAM — con polling para actualizar posiciones
  const [radios, setRadios] = useState<any[]>([]);
  const [radiosCargando, setRadiosCargando] = useState(false);

  useEffect(() => {
    if (!alerta.latitud || !alerta.longitud) return;

    const url = `${process.env.NEXT_PUBLIC_SIVECAM_API_URL}/api/radios/cercanas?lat=${alerta.latitud}&lng=${alerta.longitud}&radio=500`;

    const fetchRadios = (inicial = false) => {
      if (inicial) setRadiosCargando(true);
      fetch(url)
        .then((r) => r.json())
        .then((data) => setRadios(Array.isArray(data) ? data : (data?.data ?? [])))
        .catch(() => {})
        .finally(() => { if (inicial) setRadiosCargando(false); });
    };

    fetchRadios(true);
    const interval = setInterval(() => fetchRadios(false), 15_000);
    return () => clearInterval(interval);
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [alerta.id]);

  // Bodycams cercanas desde MIT (via Sivecam backend) — igual que radios
  const [bodycams, setBodycams] = useState<any[]>([]);
  const [bodycamsCargando, setBodycamsCargando] = useState(false);

  useEffect(() => {
    if (!alerta.latitud || !alerta.longitud) return;

    const url = `${process.env.NEXT_PUBLIC_SIVECAM_API_URL}/api/bodycams/cercanas?lat=${alerta.latitud}&lng=${alerta.longitud}&radio=500`;

    const fetchBodycams = (inicial = false) => {
      if (inicial) setBodycamsCargando(true);
      fetch(url)
        .then((r) => r.json())
        .then((data) => setBodycams(Array.isArray(data) ? data : (data?.data ?? [])))
        .catch(() => {})
        .finally(() => { if (inicial) setBodycamsCargando(false); });
    };

    fetchBodycams(true);
    const interval = setInterval(() => fetchBodycams(false), 15_000);
    return () => clearInterval(interval);
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [alerta.id]);

  // Sync local estado when parent updates (e.g. otro operador tomó la alerta via WebSocket)
  useEffect(() => {
    setEstadoPanico(alerta.estadoApp ?? null);
  }, [alerta.estadoApp]);

  const cambiar = useCambiarEstadoAlerta();
  const [sugerencia, setSugerencia]           = useState<{ mensaje: string } | null>(null);
  const [mostrarBloqueo, setMostrarBloqueo]   = useState(false);
  const [mostrarConfirmCrear, setMostrarConfirmCrear] = useState(false);
  const [cerrarSinCodigo, setCerrarSinCodigo] = useState<'FINALIZADA' | 'FALSA' | null>(null);

  /** La alerta se cierra cuando la incidencia ya se guardó: si se deja el formulario a medias, sigue por validar. */
  function irACrearIncidencia() {
    const p = new URLSearchParams();
    if (alerta.nombreReportante)   p.set('nombre',    alerta.nombreReportante);
    if (alerta.telefonoReportante) p.set('telefono',  alerta.telefonoReportante);
    if (alerta.dniReportante)      p.set('dni',       alerta.dniReportante);
    if (alerta.latitud)            p.set('lat',       String(alerta.latitud));
    if (alerta.longitud)           p.set('lng',       String(alerta.longitud));
    if (alerta.direccion)          p.set('direccion', alerta.direccion);
    if (alerta.registradoEn) {
      const dt = new Date(alerta.registradoEn)
        .toLocaleString('sv-SE', { timeZone: 'America/Lima' })
        .replace(' ', 'T')
        .substring(0, 16);
      p.set('ocurridoEn', dt);
    }
    p.set('medioId',          '9');  // 9 = Botón de Pánico Digital (antes apuntaba al 3, que era Transporte y ya no existe)
    p.set('tipoReportanteId', '1');  // Vecino / ciudadano
    p.set('origen',           'panico');
    p.set('panicAlertId',     String(panicAlertId));
    if (alerta.derivadaA) p.set('area', alerta.derivadaA);
    router.push(`/incidencias/nueva?${p.toString()}`);
  }

  const bloquear = useBloquearUsuarioPanico();

  const mapsUrl  = alerta.latitud && alerta.longitud
    ? `https://www.google.com/maps?q=${alerta.latitud},${alerta.longitud}`
    : null;
  const tieneGps = !!(alerta.latitud && alerta.longitud);

  async function accion(estado: 'FINALIZADA' | 'FALSA', motivo?: string) {
    try {
      const res = await cambiar.mutateAsync({ panicAlertId, estado, motivo });
      setEstadoPanico(res.alerta?.estado ?? estado);
      if (res.sugerenciaBloqueo) {
        setSugerencia(res.sugerenciaBloqueo);
        toast(`⚠️ ${res.sugerenciaBloqueo.mensaje}`, { duration: 8000, icon: '⚠️' });
      }
      toast.success(estado === 'FALSA' ? 'Cerrada como falsa alarma' : 'Alerta atendida');
    } catch (e: any) {
      const raw = e?.response?.data?.message;
      const msg = typeof raw === 'string' ? raw : (e?.message ?? 'Error al cambiar estado');
      toast.error(msg);
    }
  }

  async function confirmarBloqueo(motivo: string, tipo: 'BLOQUEADO' | 'SUSPENDIDO') {
    if (!dni) { toast.error('DNI no disponible'); return; }
    try {
      await bloquear.mutateAsync({ dni, motivo, tipo, operadorRef: currentUser?.username ?? 'cecom-operador' });
      toast.success(`Usuario bloqueado (${tipo})`);
      setMostrarBloqueo(false);
    } catch (e: any) {
      const raw = e?.response?.data?.message;
      const msg = typeof raw === 'string' ? raw : (e?.message ?? 'Error al bloquear usuario');
      toast.error(msg);
    }
  }

  const esTerminal   = estadoPanico === 'FINALIZADA' || estadoPanico === 'FALSA';
  const incidenciaCecom = alerta.incidenciaCecom;
  const puedeCerrar  = !esTerminal && acciones.includes(incidenciaCecom ? 'validar' : 'descartar');

  return (
    <>
      <MarcoCaso
        icono={Siren}
        color={{ fondo: 'bg-red-50 dark:bg-red-950/40', texto: 'text-red-600 dark:text-red-400' }}
        titulo="Botón SOS: un vecino pide ayuda"
        detalle={`Emergencias · Alerta #${alerta.id}`}
        estado={<PanicoBadge estado={estadoPanico} />}
        onClose={onClose}
        aviso={
          <>
            {aviso}
            {sugerencia && (
              <div className="flex items-start gap-2 rounded-xl border border-orange-200 bg-orange-50 px-3 py-2.5 text-sm text-orange-700 dark:border-orange-800 dark:bg-orange-900/20 dark:text-orange-400">
                <ShieldAlert className="mt-0.5 h-4 w-4 flex-shrink-0" /> {sugerencia.mensaje}
              </div>
            )}
          </>
        }
        izquierda={
          <>
            {tieneGps ? (
              <div className="space-y-2">
                <div className="isolate h-96 overflow-hidden rounded-xl border border-gray-200 dark:border-gray-700">
                  <AlertaMapView lat={alerta.latitud!} lng={alerta.longitud!} camaras={camaras} radios={radios} bodycams={bodycams} />
                </div>
                {/* Leyenda */}
                <div className="flex items-center flex-wrap gap-x-4 gap-y-1 px-1">
                  <span className="flex items-center gap-1 text-[10px] text-gray-400 dark:text-gray-500">
                    <span className="inline-block w-3 h-3 rounded-full bg-red-500" />
                    Alerta
                  </span>
                  {camarasCargando
                    ? <span className="text-[10px] text-gray-400 animate-pulse">Buscando cámaras...</span>
                    : camaras.length > 0 && (
                      <>
                        <span className="flex items-center gap-1 text-[10px] text-gray-400 dark:text-gray-500">
                          <span className="inline-block w-3 h-3 rounded bg-blue-500" />
                          Municipal ({camaras.filter(c => c.tipo === 'municipal').length})
                        </span>
                        <span className="flex items-center gap-1 text-[10px] text-gray-400 dark:text-gray-500">
                          <span className="inline-block w-3 h-3 rounded bg-purple-500" />
                          Vecinal ({camaras.filter(c => c.tipo === 'vecinal').length})
                        </span>
                      </>
                    )
                  }
                  {radiosCargando
                    ? <span className="text-[10px] text-gray-400 animate-pulse">Buscando radios...</span>
                    : radios.length > 0 && (
                      <span className="flex items-center gap-1 text-[10px] text-gray-400 dark:text-gray-500">
                        <span className="inline-block w-3 h-3 rounded bg-green-500" />
                        Radios ({radios.length})
                      </span>
                    )
                  }
                  {bodycamsCargando
                    ? <span className="text-[10px] text-gray-400 animate-pulse">Buscando bodycams...</span>
                    : bodycams.length > 0 && (
                      <span className="flex items-center gap-1 text-[10px] text-gray-400 dark:text-gray-500">
                        <span className="inline-block w-3 h-3 rounded bg-orange-500" />
                        Bodycams ({bodycams.length})
                      </span>
                    )
                  }
                </div>
              </div>
            ) : <p className="text-sm text-gray-500 dark:text-gray-400">La alerta llegó sin ubicación. Llama al vecino para saber dónde está.</p>}
          </>
        }
        derecha={
          <>
            <DatosCaso
              nombre={nombre}
              dni={dni}
              telefono={alerta.telefonoReportante}
              fecha={alerta.registradoEn}
              direccion={alerta.direccion}
              jurisdiccion={alerta.jurisdiccion?.nombre}
              mapa={mapsUrl}
              notas={
                <>
                  {alerta.motivoCierre && <p className="text-xs">Cerrada sin código: <strong>{alerta.motivoCierre}</strong></p>}
                  {!aviso && estadoPanico === 'ATENDIENDO' && alerta.operadorRef && alerta.operadorRef !== currentUser?.username && (
                    <p className="text-xs">En atención por <strong>{alerta.operadorRef}</strong></p>
                  )}
                </>
              }
            />
            <HistoriaDerivaciones caso={{ clase: 'sos', id: panicAlertId }} />
            {!incidenciaCecom && puedeValidar && (
              <button
                onClick={() => setMostrarConfirmCrear(true)}
                className="flex w-full items-center justify-center gap-2 rounded-xl bg-green-600 py-3 text-sm font-semibold text-white transition-colors hover:bg-green-700"
              >
                <FilePlus className="h-4 w-4" /> Crear incidencia
              </button>
            )}
          </>
        }
        pie={(acciones.length > 0 || incidenciaCecom) && (
          <>
            <Derivar caso={{ clase: 'sos', id: panicAlertId }} soloVer={soloVer} onCambioDeArea={onClose} />
            {puedeCerrar && (
              <BotonCaso icono={CheckCircle} disabled={cambiar.isPending} onClick={() => (incidenciaCecom ? accion('FINALIZADA') : setCerrarSinCodigo('FINALIZADA'))}>
                {incidenciaCecom ? 'Finalizar' : 'Atendida sin código'}
              </BotonCaso>
            )}
            {puedeCerrar && (
              <BotonCaso icono={XCircle} disabled={cambiar.isPending} onClick={() => (incidenciaCecom ? accion('FALSA') : setCerrarSinCodigo('FALSA'))}>Falsa alarma</BotonCaso>
            )}
            <span className="ml-auto flex flex-wrap gap-2">
              {dni && puedeValidar && <BotonCaso icono={Lock} tono="rojo" onClick={() => setMostrarBloqueo(true)}>Bloquear usuario</BotonCaso>}
              {incidenciaCecom && (
                <BotonCaso icono={FileCheck} tono="verde" onClick={() => router.push(`/incidencias/${incidenciaCecom.id}`)}>
                  Ver incidencia {incidenciaCecom.codigoIncidencia}
                </BotonCaso>
              )}
            </span>
          </>
        )}
      />

      {mostrarBloqueo && dni && (
        <BloqueoModal
          dni={dni}
          nombre={nombre}
          cargando={bloquear.isPending}
          onConfirm={confirmarBloqueo}
          onClose={() => setMostrarBloqueo(false)}
        />
      )}

      {cerrarSinCodigo && (
        <ConfirmarSinCodigo
          accion={cerrarSinCodigo === 'FALSA' ? 'Falsa alarma' : 'Atendido'}
          onCancelar={() => setCerrarSinCodigo(null)}
          onConfirmar={(motivo) => { accion(cerrarSinCodigo, motivo); setCerrarSinCodigo(null); }}
        />
      )}

      {mostrarConfirmCrear && (
        <div className="fixed inset-0 z-[60] flex items-center justify-center bg-black/60 p-4">
          <div className="bg-white dark:bg-gray-900 rounded-2xl shadow-2xl w-full max-w-sm">
            <div className="flex items-center justify-between px-5 py-4 border-b border-gray-200 dark:border-gray-700">
              <div className="flex items-center gap-2">
                <FilePlus className="h-4 w-4 text-blue-600" />
                <span className="font-bold text-gray-800 dark:text-gray-100">Crear incidencia</span>
              </div>
              <button
                onClick={() => setMostrarConfirmCrear(false)}
                className="p-1.5 hover:bg-gray-100 dark:hover:bg-gray-800 rounded-lg transition-colors"
              >
                <X className="h-4 w-4 text-gray-500" />
              </button>
            </div>
            <div className="p-5 space-y-4">
              <p className="text-sm text-gray-600 dark:text-gray-400">
                Se abrirá el formulario con los datos de la alerta. Al registrarla se genera el código y la alerta <strong>#{panicAlertId}</strong> pasa a <strong className="text-green-600 dark:text-green-400">Atendida</strong>.
              </p>
              <p className="text-sm font-semibold text-gray-700 dark:text-gray-300">
                ¿Deseas continuar?
              </p>
              <div className="flex gap-3 pt-1">
                <button
                  onClick={() => setMostrarConfirmCrear(false)}
                  className="flex-1 border border-gray-300 dark:border-gray-600 text-gray-700 dark:text-gray-300 font-semibold text-sm py-2.5 rounded-xl hover:bg-gray-50 dark:hover:bg-gray-800 transition-colors disabled:opacity-50"
                >
                  Cancelar
                </button>
                <button
                  onClick={irACrearIncidencia}
                  className="flex-1 flex items-center justify-center gap-2 bg-blue-600 hover:bg-blue-700 disabled:opacity-50 text-white font-semibold text-sm py-2.5 rounded-xl transition-colors"
                >
                  <FilePlus className="h-4 w-4" />
                  Sí, crear incidencia
                </button>
              </div>
            </div>
          </div>
        </div>
      )}
    </>
  );
}
