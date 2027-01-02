'use client';

import { useState } from 'react';
import { Mail, Pencil, Plus, Trash2, X } from 'lucide-react';
import toast from 'react-hot-toast';
import BarraHerramientas from '@/components/layout/BarraHerramientas';
import { Button } from '@/components/ui/button';
import { Dialog, DialogContent, DialogFooter, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { useAreasDerivacion, useEliminarArea, useGuardarArea, type AreaDerivacion } from '@/hooks/useAreasDerivacion';

const ICONO = 'inline-flex h-8 w-8 shrink-0 items-center justify-center rounded transition-colors';
const fallo = (e: any, texto: string) => toast.error([e?.response?.data?.message ?? texto].flat().join('. '), { duration: 6000 });

/** Las áreas a las que se deriva por correo y quiénes lo reciben en cada una. */
export default function AreasDerivacion() {
  const { data: areas = [], isLoading } = useAreasDerivacion();
  const eliminar = useEliminarArea();
  const [editando, setEditando] = useState<AreaDerivacion | 'nueva' | null>(null);

  const borrar = async (a: AreaDerivacion) => {
    if (!confirm(`¿Eliminar "${a.nombre}" y sus correos?`)) return;
    try {
      await eliminar.mutateAsync(a.id);
      toast.success('Área eliminada');
    } catch (e) {
      fallo(e, 'No se pudo eliminar');
    }
  };

  return (
    <div className="flex min-h-0 flex-1 flex-col gap-3">
      <BarraHerramientas
        acciones={<Button size="sm" onClick={() => setEditando('nueva')} className="bg-green-600 hover:bg-green-700"><Plus className="mr-1 h-4 w-4" /> Nueva área</Button>}
      >
        <p className="text-sm font-medium text-gray-700 dark:text-gray-200">Áreas que reciben casos por correo</p>
      </BarraHerramientas>

      <div className="min-h-0 flex-1 overflow-y-auto">
        <div className="grid gap-3 lg:grid-cols-2">
          {isLoading && Array.from({ length: 6 }, (_, i) => <div key={i} className="h-28 animate-pulse rounded-lg bg-gray-100 dark:bg-gray-800" />)}
          {areas.map((a) => (
            <div key={a.id} className="rounded-lg border border-gray-200 bg-white p-4 shadow-sm dark:border-gray-700 dark:bg-gray-900">
              <div className="flex items-start gap-1">
                <p className="min-w-0 flex-1 pt-1 text-sm font-semibold text-gray-800 dark:text-gray-100">{a.nombre}</p>
                <button title="Editar" aria-label={`Editar ${a.nombre}`} onClick={() => setEditando(a)} className={`${ICONO} text-blue-600 hover:bg-blue-50 dark:text-blue-400 dark:hover:bg-blue-900/20`}><Pencil className="h-4 w-4" /></button>
                <button title="Eliminar" aria-label={`Eliminar ${a.nombre}`} onClick={() => borrar(a)} className={`${ICONO} text-red-600 hover:bg-red-50 dark:text-red-400 dark:hover:bg-red-900/20`}><Trash2 className="h-4 w-4" /></button>
              </div>
              {a.correos.length ? (
                <ul className="mt-2 space-y-1">
                  {a.correos.map((c) => (
                    <li key={c} className="flex items-center gap-2 text-sm text-gray-600 dark:text-gray-300"><Mail className="h-3.5 w-3.5 shrink-0 text-gray-400" /><span className="break-all">{c}</span></li>
                  ))}
                </ul>
              ) : <p className="mt-2 text-sm text-gray-400 dark:text-gray-500">Sin correos</p>}
            </div>
          ))}
          {!isLoading && !areas.length && <p className="py-12 text-center text-sm text-gray-400 lg:col-span-2">Sin áreas.</p>}
        </div>
      </div>

      {editando && <Formulario area={editando === 'nueva' ? undefined : editando} onClose={() => setEditando(null)} />}
    </div>
  );
}

function Formulario({ area, onClose }: { area?: AreaDerivacion; onClose: () => void }) {
  const guardar = useGuardarArea();
  const [nombre, setNombre] = useState(area?.nombre ?? '');
  const [correos, setCorreos] = useState<string[]>(area?.correos.length ? area.correos : ['']);

  const enviar = async () => {
    try {
      await guardar.mutateAsync({ id: area?.id, nombre: nombre.trim(), correos: correos.map((c) => c.trim()).filter(Boolean) });
      toast.success('Guardado');
      onClose();
    } catch (e) {
      fallo(e, 'No se pudo guardar');
    }
  };

  return (
    <Dialog open onOpenChange={(abierto) => !abierto && onClose()}>
      <DialogContent>
        <DialogHeader><DialogTitle>{area ? 'Editar área' : 'Nueva área'}</DialogTitle></DialogHeader>
        <form id="area-derivacion" onSubmit={(e) => { e.preventDefault(); enviar(); }} className="space-y-4 py-2">
          <div className="space-y-1.5">
            <Label htmlFor="area-nombre">Nombre</Label>
            <Input id="area-nombre" value={nombre} maxLength={120} onChange={(e) => setNombre(e.target.value)} />
          </div>
          <div className="space-y-1.5">
            <Label>Correos</Label>
            <div className="max-h-[40vh] space-y-2 overflow-y-auto p-0.5">
              {correos.map((c, i) => (
                <div key={i} className="flex items-center gap-1">
                  <Input
                    aria-label={`Correo ${i + 1}`} inputMode="email" placeholder="nombre@munisjl.gob.pe" value={c}
                    onChange={(e) => setCorreos(correos.map((x, j) => (j === i ? e.target.value : x)))}
                  />
                  <button type="button" title="Quitar" aria-label={`Quitar correo ${i + 1}`} onClick={() => setCorreos(correos.filter((_, j) => j !== i))} className={`${ICONO} text-red-600 hover:bg-red-50 dark:text-red-400 dark:hover:bg-red-900/20`}><X className="h-4 w-4" /></button>
                </div>
              ))}
            </div>
            {correos.length < 20 && (
              <button type="button" onClick={() => setCorreos([...correos, ''])} className="inline-flex items-center gap-1 text-sm font-semibold text-green-700 hover:underline dark:text-green-400"><Plus className="h-4 w-4" /> Agregar correo</button>
            )}
          </div>
        </form>
        <DialogFooter>
          <Button variant="outline" onClick={onClose}>Cancelar</Button>
          <Button type="submit" form="area-derivacion" disabled={nombre.trim().length < 3 || guardar.isPending} className="bg-green-600 hover:bg-green-700">Guardar</Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
