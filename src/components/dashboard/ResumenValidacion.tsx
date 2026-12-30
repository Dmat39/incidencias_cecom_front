'use client';

import Link from 'next/link';
import { ClipboardList, type LucideIcon } from 'lucide-react';
import { Skeleton } from '@/components/ui/skeleton';
import NumeroAnimado from '@/components/ui/numero-animado';
import { CATEGORIAS, ORDEN_CATEGORIAS } from '@/components/alertas/categoriasReporte';
import { useValidacionStats, type ValidacionStats } from '@/hooks/usePanicoAlertas';
import { cn } from '@/lib/utils';

type Clave = Exclude<keyof ValidacionStats['grupos'][number], 'nombre'>;
const COLUMNAS: { clave: Clave; label: string; filtro: Record<string, string>; cls: string }[] = [
  { clave: 'total', label: 'Llegaron', filtro: {}, cls: 'font-bold text-gray-900 dark:text-gray-50' },
  { clave: 'por_validar', label: 'Por validar', filtro: { registro: 'por_validar' }, cls: 'text-amber-700 dark:text-amber-400' },
  { clave: 'con_codigo', label: 'Con código', filtro: { registro: 'con_codigo' }, cls: 'text-green-700 dark:text-green-400' },
  { clave: 'sin_codigo', label: 'Sin código', filtro: { registro: 'sin_codigo' }, cls: 'text-red-600 dark:text-red-400' },
  { clave: 'descartado', label: 'Descartados', filtro: { registro: 'descartado' }, cls: 'text-gray-600 dark:text-gray-300' },
  { clave: 'derivados', label: 'Llegaron derivados', filtro: { derivados: '1' }, cls: 'text-blue-700 dark:text-blue-400' },
];

function Tarjeta({ href, icono: Icono, label, valor, detalle, color }: {
  href: string; icono: LucideIcon; label: string; valor: number; detalle: string; color: { borde: string; fondo: string; texto: string };
}) {
  return (
    <Link href={href} className={cn('rounded-xl border p-4 transition-shadow hover:shadow-md', color.borde, color.fondo)}>
      <span className={cn('flex items-center justify-between gap-2', color.texto)}>
        <span className="flex items-center gap-2 text-sm font-semibold"><Icono className="h-4 w-4 shrink-0" /> {label}</span>
        <span className="text-2xl font-bold"><NumeroAnimado valor={valor} /></span>
      </span>
      <span className="mt-1 block text-xs text-gray-600 dark:text-gray-300">{detalle}</span>
    </Link>
  );
}

/** Lo que llegó de las apps en el periodo del panel: SOS y reportes, de vecinos y de cada área. */
export default function ResumenValidacion({ desde, hasta }: { desde: string; hasta: string }) {
  const { data, isLoading, isError } = useValidacionStats(desde, hasta);
  /** Validación general con el mismo periodo, para que los números coincidan */
  const ver = (filtro: Record<string, string> = {}) => `/validacion?${new URLSearchParams({ ...filtro, desde, hasta })}`;
  const enlace = 'text-xs font-semibold text-green-600 hover:underline dark:text-green-400';
  const maximo = data?.zonas[0]?.total ?? 1;

  return (
    <section className="rounded-xl border border-gray-200 bg-white shadow-sm dark:border-gray-700 dark:bg-gray-900">
      <div className="flex items-center justify-between gap-3 border-b border-gray-100 px-5 py-3.5 dark:border-gray-800">
        <h3 className="text-sm font-semibold text-gray-700 dark:text-gray-200">Validación general: lo que llegó de las apps</h3>
        <Link href={ver()} className={enlace}>Ver todo →</Link>
      </div>
      <div className="space-y-5 p-5">
        {isLoading ? <Skeleton className="h-64" /> : !data || isError ? (
          <p className="py-6 text-center text-sm text-gray-500 dark:text-gray-400">No se pudo cargar. Se vuelve a intentar solo.</p>
        ) : (
          <>
            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 xl:grid-cols-4">
              <Tarjeta
                href="/validacion?registro=por_validar" icono={ClipboardList} label="Por validar ahora" valor={data.porValidar} detalle="De cualquier fecha: esperan su código"
                color={{ borde: 'border-amber-200 dark:border-amber-900', fondo: 'bg-amber-50 dark:bg-amber-950/30', texto: 'text-amber-700 dark:text-amber-400' }}
              />
              {ORDEN_CATEGORIAS.map((c) => (
                <Tarjeta
                  key={c} href={ver({ ver: c })} icono={CATEGORIAS[c].icono} label={CATEGORIAS[c].label} valor={data.categorias[c]} color={CATEGORIAS[c].color}
                  detalle={c === 'emergencia' ? `${data.sos} por botón SOS` : CATEGORIAS[c].descripcion}
                />
              ))}
            </div>

            <div className="grid gap-5 lg:grid-cols-3">
              <div className="overflow-x-auto lg:col-span-2">
                <table className="w-full min-w-[560px] text-sm">
                  <thead>
                    <tr className="border-b border-gray-200 text-xs text-gray-500 dark:border-gray-700 dark:text-gray-400">
                      <th className="py-2 text-left font-medium">De quién es</th>
                      {COLUMNAS.map((c) => <th key={c.clave} className="px-2 py-2 text-right font-medium">{c.label}</th>)}
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-gray-100 dark:divide-gray-800">
                    {data.grupos.map((g) => (
                      <tr key={g.nombre}>
                        <td className="py-2">
                          <Link href={ver({ origen: g.nombre })} className="font-medium text-gray-800 hover:underline dark:text-gray-100">{g.nombre}</Link>
                        </td>
                        {COLUMNAS.map((c) => (
                          <td key={c.clave} className={cn('px-2 py-2 text-right tabular-nums', g[c.clave] ? c.cls : 'text-gray-400 dark:text-gray-600')}>
                            {g[c.clave] ? <Link href={ver({ origen: g.nombre, ...c.filtro })} className="-mx-1 rounded px-1 hover:underline">{g[c.clave]}</Link> : 0}
                          </td>
                        ))}
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
              <div className="space-y-2">
                <p className="text-xs font-medium text-gray-500 dark:text-gray-400">Jurisdicciones con más casos</p>
                {data.zonas.length === 0 && <p className="text-sm text-gray-500 dark:text-gray-400">Sin casos en este periodo</p>}
                {data.zonas.map((z) => (
                  <Link key={z.nombre} href={ver({ zona: z.nombre })} className="-mx-2 block rounded-lg px-2 py-1 hover:bg-gray-50 dark:hover:bg-gray-800">
                    <div className="flex justify-between text-xs">
                      <span className="text-gray-700 dark:text-gray-300">{z.nombre}</span>
                      <span className="font-bold text-gray-800 dark:text-gray-100">{z.total}</span>
                    </div>
                    <div className="mt-0.5 h-2 overflow-hidden rounded-full bg-gray-100 dark:bg-gray-800">
                      <div className="h-full rounded-full bg-green-500 transition-all duration-500" style={{ width: `${(z.total / maximo) * 100}%` }} />
                    </div>
                  </Link>
                ))}
              </div>
            </div>
          </>
        )}
      </div>
    </section>
  );
}
