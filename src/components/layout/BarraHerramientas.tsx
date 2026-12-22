import { cn } from '@/lib/utils';

/**
 * Barra superior de cada módulo: búsqueda y filtros a la izquierda,
 * acciones (crear, exportar) a la derecha. El título va en la cabecera,
 * no aquí, para no repetirlo.
 */
export default function BarraHerramientas({
  children,
  acciones,
  debajo,
  className,
}: {
  children?: React.ReactNode;
  acciones?: React.ReactNode;
  /** Fila inferior (p. ej. filtros aplicados). Va después de las acciones para no moverlas. */
  debajo?: React.ReactNode;
  className?: string;
}) {
  return (
    <div
      className={cn(
        'rounded-xl border border-gray-200 dark:border-gray-700 bg-white dark:bg-gray-900 shadow-sm px-4 py-3 flex flex-wrap items-center gap-x-4 gap-y-3',
        className,
      )}
    >
      {children}
      {acciones && <div className="ml-auto flex flex-wrap items-center gap-2">{acciones}</div>}
      {debajo && <div className="w-full">{debajo}</div>}
    </div>
  );
}
