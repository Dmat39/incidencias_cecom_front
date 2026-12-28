import { useState } from 'react';
import { AlertTriangle } from 'lucide-react';

const MIN_MOTIVO = 5;
const RAPIDOS: Record<string, string[]> = {
  Atendido: ['Se resolvió por teléfono', 'Ya lo atendió otra unidad', 'Es el mismo caso de otro reporte'],
  Descartado: ['No corresponde a la municipalidad', 'Reporte repetido', 'Información insuficiente'],
  'Falsa alarma': ['Activación por error', 'No contesta y no se ubicó a nadie', 'Broma'],
};

/** Cerrar un aviso sin crear su incidencia es válido, pero siempre con un motivo que quede registrado. */
export default function ConfirmarSinCodigo({ accion, onConfirmar, onCancelar }: {
  /** Cómo quedará */
  accion: 'Atendido' | 'Descartado' | 'Falsa alarma';
  onConfirmar: (motivo: string) => void;
  onCancelar: () => void;
}) {
  const [motivo, setMotivo] = useState('');
  const boton = 'flex-1 font-semibold text-sm py-2.5 rounded-xl transition-colors';
  return (
    <div className="fixed inset-0 z-[60] flex items-center justify-center bg-black/60 p-4" role="alertdialog" aria-modal="true">
      <div className="bg-white dark:bg-gray-900 rounded-2xl shadow-2xl w-full max-w-sm p-5 space-y-4">
        <p className="flex items-center gap-2 font-bold text-gray-800 dark:text-gray-100">
          <AlertTriangle className="h-5 w-5 text-amber-500" /> Se cerrará sin código
        </p>
        <p className="text-sm text-gray-600 dark:text-gray-400">
          Quedará como <strong>{accion}</strong> y <strong>no estará en Registro general</strong>. Si debe tener incidencia, cancela y genera su código.
        </p>
        <div className="space-y-2">
          <div className="flex flex-wrap gap-1.5">
            {RAPIDOS[accion].map((r) => (
              <button key={r} onClick={() => setMotivo(r)} aria-pressed={motivo === r}
                className={`rounded-full border px-2.5 py-1 text-xs font-medium ${motivo === r ? 'border-amber-600 bg-amber-600 text-white' : 'border-gray-300 text-gray-600 hover:border-amber-400 dark:border-gray-600 dark:text-gray-300'}`}
              >{r}</button>
            ))}
          </div>
          <textarea
            aria-label="Motivo" rows={2} maxLength={300} value={motivo} onChange={(e) => setMotivo(e.target.value)} placeholder="Motivo (obligatorio)"
            className="w-full resize-none rounded-lg border border-gray-300 bg-white px-3 py-2 text-sm text-gray-800 dark:border-gray-600 dark:bg-gray-800 dark:text-gray-100"
          />
        </div>
        <div className="flex gap-3">
          <button autoFocus onClick={onCancelar} className={`${boton} border border-gray-300 dark:border-gray-600 text-gray-700 dark:text-gray-300 hover:bg-gray-50 dark:hover:bg-gray-800`}>Cancelar</button>
          <button disabled={motivo.trim().length < MIN_MOTIVO} onClick={() => onConfirmar(motivo.trim())} className={`${boton} bg-amber-600 hover:bg-amber-700 text-white disabled:opacity-50`}>Cerrar sin código</button>
        </div>
      </div>
    </div>
  );
}
