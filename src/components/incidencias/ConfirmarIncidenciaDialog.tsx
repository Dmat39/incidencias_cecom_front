'use client';

import { AlertTriangle, Pencil, Save, Radio, UserCheck } from 'lucide-react';
import { useAuthStore } from '@/store/authStore';
import { nombreVisible } from '@/lib/usuario';
import { Button } from '@/components/ui/button';
import {
  Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle,
} from '@/components/ui/dialog';
import { TIPO_MOTOS_LABEL, siNoLabel } from '@/components/incidencias/ApoyoIncidenciaFields';
import type { TipoMotos } from '@/types';

export interface ResumenIncidencia {
  medio?: string;
  /** Prefijo del código que generará el medio (codigo del catálogo) */
  prefijoCodigo?: string;
  operador?: string;
  apoyoConvenio?: boolean;
  participacionMotorizados?: boolean;
  tipoMotos?: TipoMotos;
  clasificacion?: string;
  reportante?: string;
  direccion?: string;
  jurisdiccion?: string;
  evidencias: number;
  /** La incidencia se está creando desde una alerta del botón de pánico */
  origenPanico?: boolean;
}

/**
 * Qué significa cada medio, para que el operador confirme que eligió bien.
 * Clave: código del catálogo de medios de reporte.
 */
const SIGNIFICADO_MEDIO: Record<string, string> = {
  R:   'La reportó personal en campo: serenos o patrullaje.',
  C:   'La registró la propia central de monitoreo.',
  WA:  'Llegó por un mensaje de WhatsApp.',
  T:   'Llegó por una llamada telefónica.',
  BPD: 'Llegó desde el botón de pánico de la App Vecino Seguro SJL.',
  OV:  'Llegó por el programa Ojo Vigilante.',
};
const CODIGO_PANICO = 'BPD';

function Fila({ label, value, destacado }: { label: string; value?: string; destacado?: boolean }) {
  return (
    <div className="flex gap-3 text-sm py-1">
      <span className="w-32 shrink-0 text-gray-500 dark:text-gray-400">{label}</span>
      <span className={destacado ? 'font-semibold text-gray-900 dark:text-gray-50' : 'text-gray-800 dark:text-gray-200'}>
        {value || <span className="italic text-gray-400">Sin datos</span>}
      </span>
    </div>
  );
}

/**
 * Resumen previo al registro. Medio y apoyo recibido van arriba y resaltados:
 * son los campos donde más se equivocan los operadores, y el medio no se
 * puede corregir después porque fija el prefijo del código.
 */
export default function ConfirmarIncidenciaDialog({
  open,
  onOpenChange,
  resumen,
  onConfirm,
  loading,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  resumen: ResumenIncidencia | null;
  onConfirm: () => void;
  loading?: boolean;
}) {
  const usuario = useAuthStore((s) => s.user);
  const registradoPor = nombreVisible(usuario);
  if (!resumen) return null;

  const codigo = resumen.prefijoCodigo?.toUpperCase();
  const significado = codigo ? SIGNIFICADO_MEDIO[codigo] : undefined;
  const esPanico = codigo === CODIGO_PANICO;
  const anio = new Date().toLocaleDateString('sv-SE', { timeZone: 'America/Lima' }).slice(0, 4);

  const motorizados = resumen.participacionMotorizados && resumen.tipoMotos
    ? `Sí — ${TIPO_MOTOS_LABEL[resumen.tipoMotos]}`
    : siNoLabel(resumen.participacionMotorizados);

  return (
    <Dialog open={open} onOpenChange={(o) => !loading && onOpenChange(o)}>
      <DialogContent className="max-w-xl bg-white dark:bg-gray-900">
        <DialogHeader>
          <DialogTitle>Confirmar registro</DialogTitle>
          <DialogDescription>Revise los datos antes de registrar la incidencia.</DialogDescription>
        </DialogHeader>

        <div className="rounded-md border border-amber-300 dark:border-amber-700 bg-amber-50 dark:bg-amber-900/20 p-4 space-y-3">
          <p className="flex items-center gap-1.5 text-xs font-bold text-amber-700 dark:text-amber-400">
            <AlertTriangle className="h-3.5 w-3.5" />
            Verifique con atención
          </p>
          {/* Medio de reporte: el dato que más se equivoca y no se puede corregir */}
          <div className="rounded-lg border border-amber-200 dark:border-amber-800 bg-white dark:bg-gray-900 p-3">
            <p className="flex items-center gap-1.5 text-xs font-medium text-gray-500 dark:text-gray-400 mb-2">
              <Radio className="h-3.5 w-3.5" /> Medio de reporte
            </p>
            {resumen.medio ? (
              <div className="flex items-start gap-3">
                {codigo && (
                  <span className="shrink-0 min-w-[52px] text-center rounded-md bg-gray-900 dark:bg-gray-100 text-white dark:text-gray-900 font-mono font-bold text-base px-2 py-1.5">
                    {codigo}
                  </span>
                )}
                <div className="min-w-0">
                  <p className="font-semibold text-gray-900 dark:text-gray-50">{resumen.medio}</p>
                  {significado && <p className="text-sm text-gray-600 dark:text-gray-300">{significado}</p>}
                  {codigo && (
                    <p className="text-xs text-gray-500 dark:text-gray-400 mt-1">
                      El código saldrá como <strong className="font-mono">{codigo}{anio}…</strong> y no se podrá cambiar después.
                    </p>
                  )}
                </div>
              </div>
            ) : (
              <p className="text-sm italic text-gray-400">Sin medio</p>
            )}

            {/* Avisos de medio probablemente equivocado */}
            {esPanico && !resumen.origenPanico && (
              <p className="mt-3 flex items-start gap-1.5 rounded-md bg-red-50 dark:bg-red-900/20 border border-red-200 dark:border-red-800 px-2.5 py-2 text-xs text-red-700 dark:text-red-300">
                <AlertTriangle className="h-3.5 w-3.5 mt-0.5 shrink-0" />
                <span>
                  <strong>BPD</strong> es solo para incidencias creadas desde una alerta del botón de pánico (módulo Validación general).
                  Si el vecino llamó o escribió, elija Telefonía o WhatsApp.
                </span>
              </p>
            )}
            {resumen.origenPanico && !esPanico && (
              <p className="mt-3 flex items-start gap-1.5 rounded-md bg-red-50 dark:bg-red-900/20 border border-red-200 dark:border-red-800 px-2.5 py-2 text-xs text-red-700 dark:text-red-300">
                <AlertTriangle className="h-3.5 w-3.5 mt-0.5 shrink-0" />
                <span>
                  Esta incidencia viene de una alerta del botón de pánico. Lo correcto es el medio <strong>BPD</strong>;
                  con otro medio la alerta no quedará vinculada a esta incidencia.
                </span>
              </p>
            )}
          </div>

          <div>
            <Fila label="Operador" value={resumen.operador} destacado />
          </div>
          <div className="border-t border-amber-200 dark:border-amber-800 pt-2">
            <Fila label="Apoyo convenio" value={siNoLabel(resumen.apoyoConvenio)} destacado />
            <Fila label="Motorizados" value={motorizados} destacado />
          </div>
        </div>

        <div className="px-1">
          <Fila label="Clasificación" value={resumen.clasificacion} />
          <Fila label="Reportante" value={resumen.reportante} />
          <Fila label="Dirección" value={resumen.direccion} />
          <Fila label="Jurisdicción" value={resumen.jurisdiccion} />
          <Fila
            label="Evidencias"
            value={resumen.evidencias ? `${resumen.evidencias} archivo(s)` : 'Ninguna'}
          />
        </div>

        <p className="flex items-start gap-2 rounded-md bg-gray-50 dark:bg-gray-800/60 border border-gray-200 dark:border-gray-700 px-3 py-2 text-xs text-gray-600 dark:text-gray-300">
          <UserCheck className="h-4 w-4 shrink-0 text-gray-500" />
          <span>
            Quedará registrado que <strong>{registradoPor}</strong> creó esta incidencia, con fecha y hora.
            Revise el medio y la clasificación: estos datos alimentan los reportes y las estadísticas.
          </span>
        </p>

        <DialogFooter className="gap-2">
          <Button type="button" variant="outline" disabled={loading} onClick={() => onOpenChange(false)}>
            <Pencil className="h-4 w-4 mr-1.5" />
            Corregir
          </Button>
          <Button
            type="button"
            autoFocus
            className="bg-green-600 hover:bg-green-700 min-w-44"
            disabled={loading}
            onClick={onConfirm}
          >
            {loading ? (
              <span className="flex items-center gap-2">
                <span className="animate-spin h-4 w-4 border-2 border-white border-t-transparent rounded-full" />
                Registrando...
              </span>
            ) : (
              <span className="flex items-center gap-2">
                <Save className="h-4 w-4" />
                Confirmar y registrar
              </span>
            )}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
