'use client';

import { useState, type ReactNode } from 'react';
import { createPortal } from 'react-dom';
import { ClipboardCheck } from 'lucide-react';
import { useSeveridades, useSubTipoCasos, useTipoCasosByUnidad, useUnidades, type CatalogoItem } from '@/hooks/useCatalogos';
import type { CategoriaReporte, ReporteApp, Validacion } from '@/hooks/useReportesApp';
import { useCalle } from '@/hooks/useCalle';
import { useAreas } from '@/hooks/useCasos';
import { useAuthStore } from '@/store/authStore';
import { ComboboxSearch } from '@/components/ui/combobox-search';
import { sinDireccion } from '@/lib/direccion';
import { cn } from '@/lib/utils';
import { unidadesDe } from '@/lib/unidades';
import ConfirmarCodigo from './ConfirmarCodigo';
import { BotonCaso } from './MarcoCaso';

const SEVERIDAD_SUGERIDA: Record<CategoriaReporte, string> = { emergencia: 'ALTA', incidente: 'MEDIA', otros: 'BAJA' };

/** Compara textos del catálogo sin importar tildes, signos, mayúsculas ni espacios dobles. */
const normalizar = (s?: string) =>
  (s ?? '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').toUpperCase().replace(/[^A-Z0-9]+/g, ' ').trim();

const opciones = (items: CatalogoItem[]) => items.map((i) => ({ value: i.id, label: i.descripcion ?? '' }));
const vigentes = (items?: CatalogoItem[]) => (items ?? []).filter((i) => i.habilitado !== false);

function Grupo({ titulo, children }: { titulo: string; children: ReactNode }) {
  return (
    <section className="space-y-3">
      <h3 className="text-base font-semibold text-gray-900 dark:text-gray-50">{titulo}</h3>
      <div className="grid gap-4 sm:grid-cols-2">{children}</div>
    </section>
  );
}

/** El validador confirma o corrige lo que eligió el vecino; recién ahí se genera el código. */
export default function ValidarForm({ reporte, ocupado, validando, hueco, audios, onValidar }: {
  reporte: ReporteApp;
  ocupado: boolean;
  validando: boolean;
  /** Lugar del pie de la ventana donde va el botón, para que no se pierda al bajar */
  hueco: HTMLElement | null;
  /** Para oírlos mientras se escribe la descripción */
  audios: ReactNode;
  onValidar: (datos: Validacion) => void;
}) {
  const severidades = vigentes(useSeveridades().data);
  const { data: areas = [] } = useAreas();
  const todasUnidades = useUnidades().data;
  const miArea = useAuthStore((s) => s.area);
  const usuario = useAuthStore((s) => s.user?.username);
  const [revisando, setRevisando] = useState(false);

  // Mientras el validador no elija, vale lo sugerido por quien reporta
  const [elegido, setElegido] = useState<Partial<Validacion>>({});
  const severidadId = elegido.severidadId
    ?? severidades.find((s) => normalizar(s.descripcion) === SEVERIDAD_SUGERIDA[reporte.categoria])?.id;

  // Lo mismo que aplica el servidor: a donde se derivó, la del trabajador que reporta o la mía
  const propuesta = areas.find((a) => a.nombre === reporte.derivadaA)
    ?? (reporte.esPersonal ? areas.find((a) => a.nombre === reporte.area) : undefined) ?? areas.find((a) => a.id === miArea?.id);
  const area = areas.find((a) => a.id === elegido.areaId) ?? propuesta;
  const usaTipos = area?.usaTipos ?? true;
  const unidades = unidadesDe(area, areas, todasUnidades) ?? [];
  const unidad = unidades.find((u) => u.id === elegido.unidadId) ?? unidades.find((u) => u.id === area?.unidadId);

  // Los tipos del área o, mientras no tenga los suyos, los de Serenazgo
  const tipos = vigentes(useTipoCasosByUnidad(unidad?.id).data);
  const subtipos = vigentes(useSubTipoCasos().data).filter((s) => tipos.some((t) => t.id === s.tipoCasoId));
  const tipoCasoId = tipos.find((t) => t.id === elegido.tipoCasoId)?.id ?? tipos.find((t) => normalizar(t.descripcion) === normalizar(reporte.tipo))?.id;
  const delTipo = subtipos.filter((s) => s.tipoCasoId === tipoCasoId);
  const subTipoCasoId = delTipo.find((s) => s.id === elegido.subTipoCasoId)?.id ?? (elegido.tipoCasoId
    ? undefined
    : delTipo.find((s) => normalizar(s.descripcion) === normalizar(reporte.subtipo))?.id);

  // Si la app solo mandó el punto, se busca la calle; el validador la puede corregir
  const soloGps = sinDireccion(reporte.direccionAprox);
  const calle = useCalle(reporte, soloGps);
  const direccion = elegido.direccion ?? (soloGps ? calle.data ?? '' : reporte.direccionAprox!);

  // Se puede mejorar el texto o transcribir el audio; el original no se pierde y el cambio queda en Auditoría
  const original = reporte.descripcion?.trim() ?? '';
  const descripcion = elegido.descripcion ?? original;
  const corregida = descripcion.trim() !== original;

  const falta = [
    !area && 'área', area && !unidad && 'unidad', usaTipos && !tipoCasoId && 'tipo', usaTipos && !subTipoCasoId && 'subtipo',
    !severidadId && 'severidad', sinDireccion(direccion) && 'dirección', original && !descripcion.trim() && 'descripción',
  ].filter(Boolean);
  const nombre = (lista: CatalogoItem[], id?: number) => lista.find((x) => x.id === id)?.descripcion ?? '';

  const campo = 'space-y-1.5 text-xs font-medium text-gray-600 dark:text-gray-300';
  const ancho = `${campo} sm:col-span-2`;
  const lista = 'h-10 w-full rounded-md border border-gray-300 dark:border-gray-600 bg-white dark:bg-gray-800 px-2 text-sm text-gray-800 dark:text-gray-100';

  return (
    <div className="space-y-8">
      <Grupo titulo="1. ¿Qué pasó?">
        {usaTipos && <><div className={ancho}>
          <span>Tipo</span>
          <ComboboxSearch
            options={opciones(tipos)}
            value={tipoCasoId}
            onChange={(id) => setElegido((e) => ({ ...e, tipoCasoId: id, subTipoCasoId: undefined }))}
            placeholder="Elige el tipo"
            disabled={ocupado}
          />
        </div>
        <div className={ancho}>
          <span>Subtipo</span>
          <ComboboxSearch
            options={opciones(tipoCasoId ? delTipo : subtipos)}
            value={subTipoCasoId}
            onChange={(id) => setElegido((e) => ({ ...e, tipoCasoId: subtipos.find((x) => x.id === id)?.tipoCasoId, subTipoCasoId: id }))}
            placeholder="Elige o busca el subtipo"
            disabled={ocupado}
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
      </Grupo>
      <Grupo titulo="2. ¿Quién lo atiende?">
        <label className={campo}>
          <span>Área</span>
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
        <label className={campo}>
          <span>Unidad</span>
          <select
            value={unidad?.id ?? ''}
            disabled={ocupado || unidades.length < 2}
            onChange={(e) => setElegido((x) => ({ ...x, unidadId: Number(e.target.value) }))}
            className={lista}
          >
            {!unidad && <option value="">Elige la unidad</option>}
            {unidades.map((u) => <option key={u.id} value={u.id}>{u.descripcion}</option>)}
          </select>
        </label>
      </Grupo>
      <Grupo titulo="3. ¿Dónde fue y qué se vio?">
        <label className={ancho}>
          <span>Dirección</span>
          <input
            value={direccion}
            disabled={ocupado}
            maxLength={300}
            onChange={(e) => setElegido((x) => ({ ...x, direccion: e.target.value }))}
            placeholder={calle.isFetching ? 'Buscando la calle…' : 'Calle, número y referencia'}
            className={lista}
          />
        </label>
        <div className={ancho}>
          <div className="flex items-center justify-between gap-2">
            <label htmlFor="descripcion-caso">Descripción</label>
            {corregida && (
              <button type="button" disabled={ocupado} onClick={() => setElegido((x) => ({ ...x, descripcion: undefined }))} className="text-blue-600 hover:underline dark:text-blue-400">
                Volver al texto original
              </button>
            )}
          </div>
          {audios}
          <textarea
            id="descripcion-caso"
            value={descripcion}
            disabled={ocupado}
            maxLength={2000}
            rows={4}
            onChange={(e) => setElegido((x) => ({ ...x, descripcion: e.target.value }))}
            placeholder="Escribe lo que se ve en la foto o se oye en el audio"
            className={cn(lista, 'h-auto resize-y py-1.5')}
          />
          {corregida && <p className="font-normal text-amber-700 dark:text-amber-400"><strong>{usuario}</strong> está editando la descripción.</p>}
        </div>
      </Grupo>
      {hueco && createPortal(
        <>
          {falta.length > 0 && !calle.isFetching && <span className="text-xs text-amber-700 dark:text-amber-400">Falta: {falta.join(', ')}</span>}
          <BotonCaso icono={ClipboardCheck} tono="verde" disabled={ocupado || falta.length > 0} onClick={() => setRevisando(true)}>Revisar y generar código</BotonCaso>
        </>,
        hueco,
      )}
      {revisando && !falta.length && (
        <ConfirmarCodigo
          reporte={reporte}
          resumen={{
            area: area!.nombre, unidad: unidad!.descripcion ?? '', severidad: nombre(severidades, severidadId), direccion: direccion.trim(), descripcion: descripcion.trim(),
            ...(usaTipos && { tipo: nombre(tipos, tipoCasoId), subtipo: nombre(delTipo, subTipoCasoId) }),
          }}
          generando={validando}
          onCorregir={() => setRevisando(false)}
          onConfirmar={() => onValidar({
            ...(usaTipos && { tipoCasoId, subTipoCasoId }), severidadId: severidadId!, areaId: area!.id, unidadId: unidad!.id, direccion: direccion.trim(),
            ...(corregida && { descripcion: descripcion.trim() }),
          })}
        />
      )}
    </div>
  );
}
