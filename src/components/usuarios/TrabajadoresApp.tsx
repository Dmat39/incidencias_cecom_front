'use client';

import { useState } from 'react';
import { AlertTriangle, History, KeyRound, Loader2, LogOut, Smartphone, UserX } from 'lucide-react';
import toast from 'react-hot-toast';
import { fecha, hace } from '@/lib/date';
import BarraHerramientas from '@/components/layout/BarraHerramientas';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Skeleton } from '@/components/ui/skeleton';
import { Dialog, DialogContent, DialogFooter, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { useCambiarAccesoApp, useMovimientosApp, useTrabajadoresApp, type TrabajadorApp } from '@/hooks/useTrabajadoresApp';
import CodigoAppDialog from './CodigoAppDialog';

type Situacion = 'conectado' | 'desconectado' | 'pendiente' | 'sin_acceso';

const SITUACIONES: Record<Situacion, { label: string; plural: string; punto: string; texto: string }> = {
  conectado:    { label: 'Conectado',        plural: 'Conectados ahora',  punto: 'bg-green-500', texto: 'text-green-600 dark:text-green-400' },
  desconectado: { label: 'Desconectado',     plural: 'Desconectados',     punto: 'bg-gray-400',  texto: 'text-gray-600 dark:text-gray-300' },
  pendiente:    { label: 'Código sin usar',  plural: 'Códigos sin usar',  punto: 'bg-amber-500', texto: 'text-amber-600 dark:text-amber-400' },
  sin_acceso:   { label: 'Sin acceso',       plural: 'Sin acceso',        punto: 'bg-red-500',   texto: 'text-red-600 dark:text-red-400' },
};

const puedeEntrar = (t: TrabajadorApp) => t.acceso && t.activoEnGestionate && t.estado === 'ACTIVO';

function situacionDe(t: TrabajadorApp): Situacion {
  if (puedeEntrar(t)) return t.conectado ? 'conectado' : 'desconectado';
  return t.codigo?.vigente && t.activoEnGestionate && t.estado === 'ACTIVO' ? 'pendiente' : 'sin_acceso';
}

function detalleDe(t: TrabajadorApp, situacion: Situacion) {
  if (!t.activoEnGestionate) return 'No está activo en Gestionate';
  if (t.estado !== 'ACTIVO') return 'Bloqueado: se desbloquea en App del vecino';
  if (situacion === 'pendiente') return `Vence el ${fecha(t.codigo!.expiraEn)}`;
  if (situacion === 'sin_acceso') return t.codigo ? 'Su código venció: dale otro' : 'Necesita un código para entrar';
  if (situacion === 'conectado') return 'Tiene la app abierta';
  return `${t.sesionAbierta ? 'Última vez' : 'Cerró sesión · última vez'} ${t.ultimoAcceso ? hace(t.ultimoAcceso) : '—'}`;
}

const MOVIMIENTOS: Record<string, string> = {
  CODIGO:          'Se generó un código',
  CODIGO_CORREO:   'Se envió un código a su correo',
  CORREO_NUEVO:    'Pidió usar otro correo',
  ACTIVACION:      'Activó la cuenta en un celular',
  INGRESO:         'Inició sesión',
  SALIDA:          'Cerró sesión',
  OTRO_CELULAR:    'Intento rechazado desde otro celular',
  SESION_CERRADA:  'La central cerró su sesión',
  ACCESO_QUITADO:  'La central le quitó el acceso',
  BAJA_GESTIONATE: 'Perdió el acceso: ya no está activo en Gestionate',
};
const ALERTAS = ['OTRO_CELULAR', 'ACCESO_QUITADO', 'BAJA_GESTIONATE'];

function MovimientosDialog({ trabajador, onClose }: { trabajador: TrabajadorApp; onClose: () => void }) {
  const { data = [], isLoading, isError } = useMovimientosApp(trabajador.dni);
  return (
    <Dialog open onOpenChange={(abierto) => !abierto && onClose()}>
      <DialogContent className="max-w-md">
        <DialogHeader><DialogTitle>{trabajador.nombres} {trabajador.apellidos}</DialogTitle></DialogHeader>
        <div className="max-h-[60vh] overflow-y-auto divide-y divide-gray-100 dark:divide-gray-800 text-sm">
          {isLoading && <Skeleton className="h-24 w-full" />}
          {isError && <p className="py-6 text-center text-red-500">No se pudieron cargar los movimientos</p>}
          {!isLoading && !isError && !data.length && <p className="py-6 text-center text-gray-400">Sin movimientos todavía</p>}
          {data.map((m) => (
            <div key={m.id} className="flex items-start justify-between gap-3 py-2.5">
              <div>
                <p className={ALERTAS.includes(m.tipo) ? 'font-semibold text-red-600 dark:text-red-400' : 'font-medium text-gray-800 dark:text-gray-100'}>
                  {MOVIMIENTOS[m.tipo] ?? m.tipo}
                </p>
                {m.detalle && <p className="text-xs text-gray-500 dark:text-gray-400">{m.detalle}</p>}
              </div>
              <span className="shrink-0 text-xs text-gray-400">{fecha(m.createdAt)}</span>
            </div>
          ))}
        </div>
        <DialogFooter><Button variant="outline" onClick={onClose}>Cerrar</Button></DialogFooter>
      </DialogContent>
    </Dialog>
  );
}

type Accion = 'cerrar-sesion' | 'quitar-acceso';

function ConfirmarDialog({ trabajador, accion, onClose }: { trabajador: TrabajadorApp; accion: Accion; onClose: () => void }) {
  const cambiar = useCambiarAccesoApp();
  const [motivo, setMotivo] = useState('');
  const quitar = accion === 'quitar-acceso';

  async function confirmar() {
    try {
      await cambiar.mutateAsync({ dni: trabajador.dni, accion, motivo: motivo.trim() || undefined });
      toast.success(quitar ? 'Acceso quitado' : 'Sesión cerrada');
      onClose();
    } catch (e: any) {
      const msg = e?.response?.data?.message;
      toast.error(typeof msg === 'string' ? msg : 'No se pudo completar');
    }
  }

  return (
    <Dialog open onOpenChange={(abierto) => !abierto && onClose()}>
      <DialogContent className="max-w-md">
        <DialogHeader><DialogTitle>{quitar ? 'Quitar acceso' : 'Cerrar sesión'}</DialogTitle></DialogHeader>
        <div className="space-y-3 text-sm text-gray-600 dark:text-gray-300">
          <p><strong className="text-gray-800 dark:text-gray-100">{trabajador.nombres} {trabajador.apellidos}</strong> · DNI {trabajador.dni}</p>
          <p>
            {quitar
              ? 'Saldrá de la app y no podrá volver a entrar hasta que le des un código nuevo. Sus registros se conservan.'
              : 'Saldrá de la app en un minuto como máximo. Podrá volver a entrar desde su celular con su contraseña.'}
          </p>
          {quitar && (
            <div className="space-y-1">
              <Label htmlFor="motivo-acceso">Motivo (opcional)</Label>
              <Input id="motivo-acceso" value={motivo} maxLength={300} onChange={(e) => setMotivo(e.target.value)} placeholder="Perdió el celular, cambio de puesto…" />
            </div>
          )}
        </div>
        <DialogFooter>
          <Button variant="outline" onClick={onClose}>Cancelar</Button>
          <Button onClick={confirmar} disabled={cambiar.isPending} className={quitar ? 'bg-red-600 hover:bg-red-700' : 'bg-green-600 hover:bg-green-700'}>
            {cambiar.isPending ? <Loader2 className="h-4 w-4 animate-spin" /> : quitar ? 'Quitar acceso' : 'Cerrar sesión'}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}

const BOTON = 'flex items-center gap-1 whitespace-nowrap rounded-lg border px-2 py-1 text-xs transition-colors';
const COLUMNAS = ['Trabajador', 'Área', 'Conexión', 'Celular vinculado', ''];

/** Cuentas de la app SJL Municipal: dar acceso, ver quién está conectado y quitarlo. */
export default function TrabajadoresApp() {
  const { data: trabajadores = [], isLoading, isError } = useTrabajadoresApp();
  const [filtro, setFiltro] = useState<Situacion | null>(null);
  const [buscar, setBuscar] = useState('');
  const [codigo, setCodigo] = useState<{ dni?: string } | null>(null);
  const [historial, setHistorial] = useState<TrabajadorApp | null>(null);
  const [confirmar, setConfirmar] = useState<{ trabajador: TrabajadorApp; accion: Accion } | null>(null);

  const orden = Object.keys(SITUACIONES) as Situacion[];
  const filas = trabajadores
    .map((t) => ({ t, situacion: situacionDe(t) }))
    .sort((a, b) => orden.indexOf(a.situacion) - orden.indexOf(b.situacion) || a.t.apellidos.localeCompare(b.t.apellidos));
  const palabras = buscar.trim().toLowerCase().split(/\s+/);
  const visibles = filas.filter(({ t, situacion }) => {
    const texto = `${t.nombres} ${t.apellidos} ${t.dni} ${t.area ?? ''}`.toLowerCase();
    return (!filtro || situacion === filtro) && palabras.every((p) => texto.includes(p));
  });

  return (
    <div className="space-y-4">
      <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
        {orden.map((s) => (
          <button
            key={s}
            aria-pressed={filtro === s}
            onClick={() => setFiltro(filtro === s ? null : s)}
            className={`rounded-xl border bg-white p-4 text-center transition-colors dark:bg-gray-900 ${
              filtro === s ? 'border-green-600 ring-1 ring-green-600' : 'border-gray-200 hover:border-gray-400 dark:border-gray-700'
            }`}
          >
            <p className={`text-2xl font-bold ${SITUACIONES[s].texto}`}>{filas.filter((f) => f.situacion === s).length}</p>
            <p className="mt-0.5 text-xs text-gray-500 dark:text-gray-400">{SITUACIONES[s].plural}</p>
          </button>
        ))}
      </div>

      <BarraHerramientas
        acciones={
          <Button onClick={() => setCodigo({})} className="bg-green-600 hover:bg-green-700">
            <Smartphone className="mr-1.5 h-4 w-4" /> Dar acceso
          </Button>
        }
      >
        <Input
          value={buscar}
          onChange={(e) => setBuscar(e.target.value)}
          placeholder="Buscar por nombre, DNI o área..."
          aria-label="Buscar trabajador"
          className="h-9 w-72 text-sm"
        />
      </BarraHerramientas>

      <div className="overflow-x-auto rounded-xl border border-gray-200 bg-white shadow-sm dark:border-gray-700 dark:bg-gray-900">
        <table className="w-full text-sm">
          <thead>
            <tr className="bg-green-600 text-white">
              {COLUMNAS.map((c) => <th key={c} className="whitespace-nowrap px-4 py-3 text-left text-sm font-semibold">{c}</th>)}
            </tr>
          </thead>
          <tbody className="divide-y divide-gray-100 dark:divide-gray-800">
            {isLoading && [1, 2, 3].map((i) => (
              <tr key={i}>{COLUMNAS.map((c) => <td key={c} className="px-4 py-3"><Skeleton className="h-4 w-full" /></td>)}</tr>
            ))}
            {!isLoading && !visibles.length && (
              <tr>
                <td colSpan={COLUMNAS.length} className="px-4 py-12 text-center text-sm text-gray-400">
                  {isError
                    ? 'No se pudo consultar la app. Se volverá a intentar en unos segundos.'
                    : trabajadores.length ? 'Nadie con estos filtros' : 'Todavía nadie tiene acceso. Usa "Dar acceso" y busca su DNI.'}
                </td>
              </tr>
            )}
            {visibles.map(({ t, situacion }) => (
              <tr key={t.dni} className="hover:bg-gray-50 dark:hover:bg-gray-800/50">
                <td className="px-4 py-3">
                  <p className="font-medium text-gray-800 dark:text-gray-100">{t.nombres} {t.apellidos}</p>
                  <p className="text-xs text-gray-500 dark:text-gray-400">DNI {t.dni}{t.telefono && ` · Cel. ${t.telefono}`}</p>
                  {t.correo && (
                    <p className="break-all text-xs text-gray-500 dark:text-gray-400">
                      {t.correo}{t.correoActualizado && <span className="text-amber-600 dark:text-amber-400"> · cambiado en la app</span>}
                    </p>
                  )}
                </td>
                <td className="px-4 py-3 text-gray-700 dark:text-gray-200">
                  {t.area ?? '—'}
                  <p className="text-xs text-gray-500 dark:text-gray-400">{t.cargo}</p>
                </td>
                <td className="px-4 py-3">
                  <p className={`flex items-center gap-1.5 whitespace-nowrap font-semibold ${SITUACIONES[situacion].texto}`}>
                    <span className={`h-2 w-2 rounded-full ${SITUACIONES[situacion].punto}`} />
                    {SITUACIONES[situacion].label}
                  </p>
                  <p className="text-xs text-gray-500 dark:text-gray-400">{detalleDe(t, situacion)}</p>
                </td>
                <td className="px-4 py-3 text-gray-700 dark:text-gray-200">
                  {t.dispositivo ?? '—'}
                  {t.intentoOtroCelular && (
                    <button
                      onClick={() => setHistorial(t)}
                      className="mt-0.5 flex items-center gap-1 text-left text-xs font-semibold text-red-600 hover:underline dark:text-red-400"
                    >
                      <AlertTriangle className="h-3.5 w-3.5 shrink-0" /> Intentaron entrar desde otro celular
                    </button>
                  )}
                </td>
                <td className="px-4 py-3">
                  <div className="flex items-center justify-end gap-1.5">
                    <button onClick={() => setHistorial(t)} className={`${BOTON} border-gray-300 text-gray-600 hover:bg-gray-100 dark:border-gray-600 dark:text-gray-300 dark:hover:bg-gray-800`}>
                      <History className="h-3.5 w-3.5" /> Movimientos
                    </button>
                    {t.activoEnGestionate && t.estado === 'ACTIVO' && (
                      <button
                        onClick={() => setCodigo({ dni: t.dni })}
                        title="Cambió de celular, olvidó su contraseña o perdió el código"
                        className={`${BOTON} border-blue-300 text-blue-600 hover:bg-blue-50 dark:border-blue-700 dark:text-blue-400 dark:hover:bg-blue-900/20`}
                      >
                        <KeyRound className="h-3.5 w-3.5" /> Código nuevo
                      </button>
                    )}
                    {t.sesionAbierta && (
                      <button onClick={() => setConfirmar({ trabajador: t, accion: 'cerrar-sesion' })} className={`${BOTON} border-amber-300 text-amber-700 hover:bg-amber-50 dark:border-amber-700 dark:text-amber-400 dark:hover:bg-amber-900/20`}>
                        <LogOut className="h-3.5 w-3.5" /> Cerrar sesión
                      </button>
                    )}
                    {(t.acceso || t.codigo) && (
                      <button onClick={() => setConfirmar({ trabajador: t, accion: 'quitar-acceso' })} className={`${BOTON} border-red-300 text-red-600 hover:bg-red-50 dark:border-red-700 dark:text-red-400 dark:hover:bg-red-900/20`}>
                        <UserX className="h-3.5 w-3.5" /> Quitar acceso
                      </button>
                    )}
                  </div>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      {codigo && <CodigoAppDialog dniInicial={codigo.dni} onClose={() => setCodigo(null)} />}
      {historial && <MovimientosDialog trabajador={historial} onClose={() => setHistorial(null)} />}
      {confirmar && <ConfirmarDialog {...confirmar} onClose={() => setConfirmar(null)} />}
    </div>
  );
}
