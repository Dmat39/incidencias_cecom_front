'use client';

import { useEffect, useRef, useState } from 'react';
import Image from 'next/image';
import { Handshake } from 'lucide-react';

/* Sincroniza el encendido de cada logo con el paso de la luz (ver globals.css):
   la luz cruza en 3,24 s, avanzando 124 % del ancho; el logo llega a su máximo
   0,333 s después de iniciar su animación. */
const BARRIDO_S = 3.24;
const PICO_LOGO_S = 0.333;
function retrasoPara(centro: number) {
  return (centro + 0.1) * BARRIDO_S / 1.24 - PICO_LOGO_S;
}

/**
 * Logos de los aliados del sistema: las áreas y sistemas con los que trabaja.
 * Son informativos (no filtran nada). Cada uno tiene versión clara y oscura,
 * que se cambia con la clase `dark` sin esperar a que cargue el tema.
 *
 * `alto` iguala la altura visual: cada logo tiene distinta proporción de
 * texto e icono, así que no basta con darles a todos la misma caja.
 */
// `ancho` × `altoImagen`: tamaño real del archivo (para la proporción).
const FUENTES = [
  { id: 'alerta-sjl',    nombre: 'Alerta SJL: botón de pánico', ext: 'svg', ancho: 1920, altoImagen: 320, alto: 20 },
  { id: 'cecom',         nombre: 'CECOM',                       ext: 'svg', ancho: 505,  altoImagen: 134, alto: 20 },
  { id: 'serenazgo',     nombre: 'Serenazgo',                   ext: 'png', ancho: 501,  altoImagen: 96,  alto: 22 },
  { id: 'fiscalizacion', nombre: 'Fiscalización',               ext: 'svg', ancho: 1043, altoImagen: 144, alto: 19 },
  { id: 'transporte',    nombre: 'Transporte',                  ext: 'png', ancho: 772,  altoImagen: 96,  alto: 16 },
];
/** Lo que ocupan todos juntos a tamaño completo: si no hay espacio, se achican parejo en vez de cortarse. */
const ANCHO_LOGOS = FUENTES.reduce((s, f) => s + (f.alto * f.ancho) / f.altoImagen, 0);

export default function FuentesBanner() {
  const capsula = useRef<HTMLDivElement>(null);
  const [retrasos, setRetrasos] = useState<number[]>(() => FUENTES.map((_, i) => 0.2 + i * 0.35));

  useEffect(() => {
    const el = capsula.current;
    if (!el) return;
    const medir = () => {
      const caja = el.getBoundingClientRect();
      if (!caja.width) return;
      const logos = el.querySelectorAll<HTMLElement>('[data-aliado]');
      setRetrasos(Array.from(logos).map((l) => {
        const r = l.getBoundingClientRect();
        return retrasoPara((r.left + r.width / 2 - caja.left) / caja.width);
      }));
    };
    medir();
    const obs = new ResizeObserver(medir);
    obs.observe(el);
    return () => obs.disconnect();
  }, []);

  return (
    <div className="hidden xl:flex flex-1 items-center justify-center px-4 min-w-0 [container-type:inline-size] [--resto:242px] 2xl:[--resto:288px]">
      <div
        className="relative overflow-hidden flex items-center gap-4 2xl:gap-5 rounded-full border border-green-200 dark:border-white/[0.07] bg-gradient-to-r from-green-50 via-white to-green-50/60 dark:from-white/[0.03] dark:via-white/[0.03] dark:to-white/[0.03] shadow-[0_2px_10px_-4px_rgba(22,163,74,0.35)] dark:shadow-none pl-1.5 pr-6 py-1.5"
        aria-label="Nuestros aliados"
      >
        <span className="shrink-0 flex items-center gap-2 rounded-full bg-green-600 dark:bg-green-500/15 dark:ring-1 dark:ring-green-500/40 pl-2 pr-3 py-1 shadow-sm">
          <Handshake className="h-4 w-4 text-white dark:text-green-400" aria-hidden />
          <span className="text-[11px] 2xl:text-xs font-extrabold uppercase tracking-[0.1em] leading-tight text-white dark:text-green-300 text-left">
            Nuestros<br />aliados
          </span>
        </span>
        <div ref={capsula} className="relative flex items-center gap-4 2xl:gap-6 px-1">
          {/* Destello: recorre solo los logos, no la etiqueta */}
          <span className="aliados-barrido pointer-events-none absolute -inset-y-3 left-0 w-1/5" aria-hidden />
          {FUENTES.map((f, i) => (
            <div
              key={f.id}
              title={f.nombre}
              data-aliado
              className="aliados-logo shrink-0"
              style={{ height: `min(${f.alto}px, calc((100cqw - var(--resto)) * ${(f.alto / ANCHO_LOGOS).toFixed(5)}))`, animationDelay: `${retrasos[i].toFixed(2)}s` }}
            >
              <Image
                src={`/fuentes/${f.id}-claro.${f.ext}`}
                alt={f.nombre}
                width={f.ancho}
                height={f.altoImagen}
                className="h-full w-auto dark:hidden"
                unoptimized={f.ext === 'svg'}
                priority
              />
              <Image
                src={`/fuentes/${f.id}-oscuro.${f.ext}`}
                alt=""
                width={f.ancho}
                height={f.altoImagen}
                className="hidden h-full w-auto dark:block"
                unoptimized={f.ext === 'svg'}
                priority
              />
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}
