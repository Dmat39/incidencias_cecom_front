'use client';

import { useEffect, useRef, useState } from 'react';

/**
 * Muestra un número que se desliza del valor anterior al nuevo.
 * Acepta "99%" u otros sufijos: anima la parte numérica y conserva el resto.
 */
export default function NumeroAnimado({ valor, duracion = 500 }: { valor: number | string; duracion?: number }) {
  const texto = String(valor);
  const m = /^(-?\d+(?:\.\d+)?)(.*)$/.exec(texto);
  const objetivo = m ? Number(m[1]) : NaN;
  const sufijo = m ? m[2] : '';

  const [mostrado, setMostrado] = useState(objetivo);
  const desde = useRef(objetivo);

  useEffect(() => {
    if (Number.isNaN(objetivo)) return;
    const inicio = desde.current;
    if (inicio === objetivo || Number.isNaN(inicio)) {
      desde.current = objetivo;
      setMostrado(objetivo);
      return;
    }
    const t0 = performance.now();
    let frame = 0;
    const paso = (t: number) => {
      const k = Math.min(1, (t - t0) / duracion);
      const suave = 1 - Math.pow(1 - k, 3); // ease-out
      const actual = inicio + (objetivo - inicio) * suave;
      setMostrado(actual);
      desde.current = actual;
      if (k < 1) frame = requestAnimationFrame(paso);
    };
    frame = requestAnimationFrame(paso);
    return () => cancelAnimationFrame(frame);
  }, [objetivo, duracion]);

  if (Number.isNaN(objetivo)) return <>{texto}</>;
  return <>{Math.round(mostrado).toLocaleString('es-PE')}{sufijo}</>;
}
