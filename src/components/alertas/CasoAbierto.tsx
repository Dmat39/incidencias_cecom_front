'use client';

import { Eye } from 'lucide-react';
import { useTurno, type useAbrirCaso } from '@/hooks/useTurno';
import DetalleAlerta from './DetalleAlerta';
import DetalleReporte from './DetalleReporte';

type Props = Pick<ReturnType<typeof useAbrirCaso>, 'abrir' | 'cerrar'> & { abierto: NonNullable<ReturnType<typeof useAbrirCaso>['abierto']> };

/** Detalle del caso abierto. Si lo tiene otra persona, se ve sin poder cambiarlo. */
export default function CasoAbierto({ abierto: { fila, puedeTomar, vez }, abrir, cerrar }: Props) {
  const caso = { clase: fila.clase, id: fila.dato.id };
  const { mio, ajeno } = useTurno(caso);
  const aviso = !mio && (
    <div role="status" className="flex flex-wrap items-center gap-2 rounded-xl border border-amber-200 bg-amber-50 px-3 py-2.5 text-sm text-amber-800 dark:border-amber-800 dark:bg-amber-900/20 dark:text-amber-300">
      <Eye className="h-4 w-4 shrink-0" />
      <span className="flex-1">{ajeno ? <><strong>{ajeno}</strong> está atendiendo este caso. Solo puedes verlo.</> : 'El caso quedó libre. Tómalo para poder atenderlo.'}</span>
      {(puedeTomar || !ajeno) && (
        <button onClick={() => abrir(caso, !!ajeno)} className="rounded-lg bg-amber-600 px-3 py-1.5 text-xs font-semibold text-white hover:bg-amber-700">Tomar el caso</button>
      )}
    </div>
  );
  const clave = `${fila.clase}-${fila.dato.id}-${mio}-${vez}`;
  return fila.clase === 'sos'
    ? <DetalleAlerta key={clave} alerta={fila.dato} soloVer={!mio} aviso={aviso} onClose={cerrar} />
    : <DetalleReporte key={clave} reporte={fila.dato} soloVer={!mio} aviso={aviso} onClose={cerrar} />;
}
