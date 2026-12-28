'use client';

import { useState } from 'react';
import { ClipboardCheck, Loader2 } from 'lucide-react';
import { useSeveridades, useSubTipoCasos, useTipoCasos, type CatalogoItem } from '@/hooks/useCatalogos';
import type { CategoriaReporte, ReporteApp, Validacion } from '@/hooks/useReportesApp';
import { useAreas } from '@/hooks/useCasos';
import { useAuthStore } from '@/store/authStore';
import { ComboboxSearch } from '@/components/ui/combobox-search';

const SEVERIDAD_SUGERIDA: Record<CategoriaReporte, string> = { emergencia: 'ALTA', incidente: 'MEDIA', otros: 'BAJA' };

/** Compara textos del catálogo sin importar tildes, signos, mayúsculas ni espacios dobles. */
const normalizar = (s?: string) =>
  (s ?? '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').toUpperCase().replace(/[^A-Z0-9]+/g, ' ').trim();

const opciones = (items: CatalogoItem[]) => items.map((i) => ({ value: i.id, label: i.descripcion ?? '' }));
const vigentes = (items?: CatalogoItem[]) => (items ?? []).filter((i) => i.habilitado !== false);

/** El validador confirma o corrige lo que eligió el vecino; recién ahí se genera el código. */
export default function ValidarForm({ reporte, ocupado, validando, onValidar }: {
  reporte: ReporteApp;
  ocupado: boolean;
  validando: boolean;
  onValidar: (datos: Validacion) => void;
}) {
  const tipos = vigentes(useTipoCasos().data);
  const subtipos = vigentes(useSubTipoCasos().data);
  const severidades = vigentes(useSeveridades().data);
  const { data: areas = [] } = useAreas();
  const miArea = useAuthStore((s) => s.area);

  // Mientras el validador no elija, vale lo sugerido por el vecino
  const [elegido, setElegido] = useState<Partial<Validacion>>({});
  const tipoCasoId = elegido.tipoCasoId ?? tipos.find((t) => normalizar(t.descripcion) === normalizar(reporte.tipo))?.id;
  const delTipo = subtipos.filter((s) => s.tipoCasoId === tipoCasoId);
  const subTipoCasoId = elegido.subTipoCasoId ?? (elegido.tipoCasoId
    ? undefined
    : delTipo.find((s) => normalizar(s.descripcion) === normalizar(reporte.subtipo))?.id);
  const severidadId = elegido.severidadId
    ?? severidades.find((s) => normalizar(s.descripcion) === SEVERIDAD_SUGERIDA[reporte.categoria])?.id;

  // Lo mismo que aplica el servidor: a donde se derivó, la del trabajador que reporta o la mía
  const propuesta = areas.find((a) => a.nombre === reporte.derivadaA)
    ?? (reporte.esPersonal ? areas.find((a) => a.nombre === reporte.area) : undefined) ?? areas.find((a) => a.id === miArea?.id);
  const area = areas.find((a) => a.id === elegido.areaId) ?? propuesta;
  const usaTipos = area?.usaTipos ?? true;

  const campo = 'space-y-1 text-xs font-medium text-gray-600 dark:text-gray-300';
  const lista = 'h-9 w-full rounded-md border border-gray-300 dark:border-gray-600 bg-white dark:bg-gray-800 px-2 text-sm text-gray-800 dark:text-gray-100';

  return (
    <div className="rounded-xl border border-green-200 dark:border-green-900 bg-green-50/50 dark:bg-green-950/20 p-4 space-y-3">
      <p className="flex items-center gap-2 text-sm font-semibold text-gray-800 dark:text-gray-100">
        <ClipboardCheck className="h-4 w-4 text-green-600" /> Validar y generar código
      </p>
      <div className="grid gap-3 sm:grid-cols-2">
        {usaTipos && <><div className={campo}>
          <span>Tipo</span>
          <ComboboxSearch
            options={opciones(tipos)}
            value={tipoCasoId}
            onChange={(id) => setElegido((e) => ({ ...e, tipoCasoId: id, subTipoCasoId: undefined }))}
            placeholder="Elige el tipo"
            disabled={ocupado}
          />
        </div>
        <div className={campo}>
          <span>Subtipo</span>
          <ComboboxSearch
            options={opciones(delTipo)}
            value={subTipoCasoId}
            onChange={(id) => setElegido((e) => ({ ...e, tipoCasoId, subTipoCasoId: id }))}
            placeholder="Elige el subtipo"
            disabled={ocupado || !tipoCasoId}
          />
        </div></>}
        <label className={campo}>
          <span>Severidad</span>
          <select
            value={severidadId ?? ''}
            disabled={ocupado}
            onChange={(e) => setElegido((x) => ({ ...x, severidadId: Number(e.target.value) }))}
            className={lista}
          >
            {!severidadId && <option value="">Elige la severidad</option>}
            {severidades.map((s) => <option key={s.id} value={s.id}>{s.descripcion}</option>)}
          </select>
        </label>
        <label className={campo}>
          <span>Área que la atiende</span>
          <select
            value={area?.id ?? ''}
            disabled={ocupado}
            onChange={(e) => setElegido((x) => ({ ...x, areaId: Number(e.target.value) || undefined }))}
            className={lista}
          >
            {!area && <option value="">Elige el área</option>}
            {areas.map((a) => <option key={a.id} value={a.id}>{a.nombre}</option>)}
          </select>
        </label>
      </div>
      <button
        disabled={ocupado || !area || (usaTipos && (!tipoCasoId || !subTipoCasoId)) || !severidadId}
        onClick={() => onValidar({ ...(usaTipos && { tipoCasoId, subTipoCasoId }), severidadId: severidadId!, areaId: area?.id })}
        className="w-full flex items-center justify-center gap-2 bg-green-600 hover:bg-green-700 disabled:opacity-50 text-white font-semibold text-sm py-2.5 rounded-xl transition-colors"
      >
        {validando ? <Loader2 className="h-4 w-4 animate-spin" /> : <ClipboardCheck className="h-4 w-4" />} Validar y generar código
      </button>
    </div>
  );
}
