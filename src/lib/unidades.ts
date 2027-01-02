import type { CatalogoItem } from '@/hooks/useCatalogos';
import type { Area } from '@/types';

/** Unidades con las que registra un área: la suya; Serenazgo, además, las que no son de nadie (Policía, Bomberos). */
export function unidadesDe(area?: Area, areas: Area[] = [], unidades?: CatalogoItem[]) {
  if (!area) return unidades;
  const deOtra = new Set(areas.filter((a) => a.id !== area.id).map((a) => a.unidadId));
  return unidades?.filter((u) => (area.codigo === 'SERENAZGO' ? !deOtra.has(u.id) : u.id === area.unidadId));
}
