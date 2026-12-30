import type { ReactNode } from 'react';
import { ClipboardCheck, Loader2, Pencil } from 'lucide-react';
import type { ReporteApp } from '@/hooks/useReportesApp';
import { formatFecha } from './MarcoCaso';

export interface ResumenCodigo {
  area: string;
  unidad: string;
  tipo?: string;
  subtipo?: string;
  severidad: string;
  direccion: string;
  descripcion: string;
}

function Fila({ label, children }: { label: string; children: ReactNode }) {
  return (
    <div className="flex gap-3 py-1.5 text-sm">
      <dt className="w-28 shrink-0 text-gray-500 dark:text-gray-400">{label}</dt>
      <dd className="min-w-0 flex-1 break-words font-medium text-gray-900 dark:text-gray-50">{children}</dd>
    </div>
  );
}

const NOMBRES = { FOTO: ['foto', 'fotos'], VIDEO: ['video', 'videos'], AUDIO: ['audio', 'audios'] } as const;

/** Todo lo que irá a Registro general, para revisarlo antes de que exista el código. */
export default function ConfirmarCodigo({ reporte, resumen, generando, onConfirmar, onCorregir }: {
  reporte: ReporteApp;
  resumen: ResumenCodigo;
  generando: boolean;
  onConfirmar: () => void;
  onCorregir: () => void;
}) {
  const evidencias = (Object.keys(NOMBRES) as (keyof typeof NOMBRES)[]).flatMap((tipo) => {
    const n = reporte.archivos.filter((a) => a.tipo === tipo).length;
    return n ? [`${n} ${NOMBRES[tipo][n === 1 ? 0 : 1]}`] : [];
  }).join(', ');
  const corregida = resumen.descripcion !== (reporte.descripcion?.trim() ?? '');
  const boton = 'flex flex-1 items-center justify-center gap-2 rounded-xl py-2.5 text-sm font-semibold transition-colors disabled:opacity-50';
  return (
    <div className="fixed inset-0 z-[60] flex items-center justify-center bg-black/60 p-4" role="alertdialog" aria-modal="true" aria-label="Revisa antes de generar el código">
      <div className="flex max-h-[92vh] w-full max-w-lg flex-col rounded-2xl bg-white shadow-2xl dark:bg-gray-900">
        <div className="border-b border-gray-200 px-5 py-4 dark:border-gray-700">
          <p className="flex items-center gap-2 text-lg font-bold text-gray-900 dark:text-gray-50">
            <ClipboardCheck className="h-5 w-5 text-green-600" /> Revisa antes de generar el código
          </p>
          <p className="mt-0.5 text-sm text-gray-600 dark:text-gray-400">Así quedará en Registro general.</p>
        </div>
        <dl className="min-h-0 flex-1 divide-y divide-gray-100 overflow-y-auto px-5 py-2 dark:divide-gray-800">
          <Fila label="Área">{resumen.area}</Fila>
          <Fila label="Unidad">{resumen.unidad}</Fila>
          {resumen.tipo && <Fila label="Tipo de caso">{resumen.tipo}</Fila>}
          {resumen.subtipo && <Fila label="Subtipo">{resumen.subtipo}</Fila>}
          <Fila label="Severidad">{resumen.severidad}</Fila>
          <Fila label="Dirección">{resumen.direccion}</Fila>
          <Fila label="Jurisdicción">{reporte.jurisdiccion?.nombre ?? '—'}</Fila>
          <Fila label="Ocurrió">{formatFecha(reporte.ocurridoEn ?? reporte.createdAt)}</Fila>
          <Fila label="Reportó">
            {reporte.user.nombres} {reporte.user.apellidos}
            <span className="block text-xs font-normal text-gray-500 dark:text-gray-400">
              {[reporte.esPersonal ? reporte.area ?? 'Personal municipal' : 'Vecino', `DNI ${reporte.user.dni}`, reporte.user.telefono].filter(Boolean).join(' · ')}
            </span>
          </Fila>
          <Fila label="Descripción">
            <span className="whitespace-pre-wrap font-normal">{resumen.descripcion || 'Sin descripción'}</span>
            {corregida && (
              <span className="mt-1 block whitespace-pre-wrap text-xs font-normal text-amber-700 dark:text-amber-400">
                Corregida por ti. Llegó así: {reporte.descripcion?.trim() || 'sin texto'}
              </span>
            )}
          </Fila>
          <Fila label="Evidencias">{evidencias || 'Ninguna'}</Fila>
        </dl>
        <div className="flex gap-2 border-t border-gray-200 px-5 py-4 dark:border-gray-700">
          <button disabled={generando} onClick={onCorregir} className={`${boton} border border-gray-300 text-gray-700 hover:bg-gray-100 dark:border-gray-600 dark:text-gray-200 dark:hover:bg-gray-800`}>
            <Pencil className="h-4 w-4" /> Corregir
          </button>
          <button autoFocus disabled={generando} onClick={onConfirmar} className={`${boton} bg-green-600 text-white hover:bg-green-700`}>
            {generando ? <Loader2 className="h-4 w-4 animate-spin" /> : <ClipboardCheck className="h-4 w-4" />} Generar código
          </button>
        </div>
      </div>
    </div>
  );
}
