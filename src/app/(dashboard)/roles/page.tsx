'use client';

import { Fragment, useState, type ReactNode } from 'react';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import api from '@/lib/api';
import { MODULOS, etiquetaModulo, moduloVigente, ordenModulo } from '@/lib/modulos';
import { rolVisible } from '@/lib/usuario';
import { useAuthStore } from '@/store/authStore';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter } from '@/components/ui/dialog';
import { Plus, Pencil, Trash2, ShieldCheck, Users, Loader2 } from 'lucide-react';
import toast from 'react-hot-toast';
import { useAreas } from '@/hooks/useCasos';
import { useJurisdicciones } from '@/hooks/useCatalogos';
import { ACCIONES, OTRAS_AREAS, RECIBE, sinLimite, TODAS_LAS_ACCIONES, VECINOS } from '@/lib/ambito';
import BarraHerramientas from '@/components/layout/BarraHerramientas';

// ── tipos ──────────────────────────────────────────────────────────────────────

interface Permiso { id: number; nombre: string; descripcion: string | null }
interface Rol {
  id: number;
  nombre: string;
  descripcion: string | null;
  /** Vacío = todo */
  categorias: string[];
  /** Vacío = de todos */
  origenes: string[];
  acciones: string[];
  permisos: { permiso: Permiso }[];
  jurisdicciones: { jurisdiccion: { id: number; nombre: string } }[];
  _count: { usuarios: number };
}

// ── hooks ──────────────────────────────────────────────────────────────────────

function useRoles() {
  return useQuery<Rol[]>({
    queryKey: ['roles'],
    queryFn: async () => {
      const { data } = await api.get('/roles');
      return data.data ?? data;
    },
    select: (roles) => roles.map((r) => ({ ...r, permisos: r.permisos?.filter((rp) => moduloVigente(rp.permiso.nombre)).sort((a, b) => ordenModulo(a.permiso.nombre) - ordenModulo(b.permiso.nombre)) })),
  });
}

function usePermisos() {
  return useQuery<Permiso[]>({
    queryKey: ['roles', 'permisos'],
    queryFn: async () => {
      const { data } = await api.get('/roles/permisos');
      return data.data ?? data;
    },
    select: (permisos) => permisos.filter((p) => moduloVigente(p.nombre)).sort((a, b) => ordenModulo(a.nombre) - ordenModulo(b.nombre)),
    staleTime: 5 * 60_000,
  });
}

// ── etiquetas legibles ────────────────────────────────────────────────────────

const MODULO_COLOR: Record<string, string> = {
  dashboard:   'bg-blue-100 dark:bg-blue-900/30 text-blue-700 dark:text-blue-400',
  incidencias: 'bg-red-100 dark:bg-red-900/30 text-red-700 dark:text-red-400',
  alertas:     'bg-orange-100 dark:bg-orange-900/30 text-orange-700 dark:text-orange-400',
  mapa:        'bg-teal-100 dark:bg-teal-900/30 text-teal-700 dark:text-teal-400',
  usuarios:    'bg-purple-100 dark:bg-purple-900/30 text-purple-700 dark:text-purple-400',
  catalogos:   'bg-yellow-100 dark:bg-yellow-900/30 text-yellow-700 dark:text-yellow-400',
  reportes:    'bg-pink-100 dark:bg-pink-900/30 text-pink-700 dark:text-pink-400',
  metricas:    'bg-cyan-100 dark:bg-cyan-900/30 text-cyan-700 dark:text-cyan-400',
  auditoria:   'bg-gray-100 dark:bg-gray-700/50 text-gray-700 dark:text-gray-300',
};

/** Qué recibe, de quién y qué puede hacer, en pocas palabras. */
function ResumenRol({ rol, origenes }: { rol: Pick<Rol, 'nombre' | 'permisos' | 'jurisdicciones' | 'categorias' | 'origenes' | 'acciones'>; origenes: { key: string; label: string }[] }) {
  const tiene = (m: string) => rol.nombre === 'admin' || rol.permisos.some((rp) => rp.permiso.nombre === m);
  const acciones = ACCIONES.filter((a) => tiene(a.modulo));
  if (!acciones.length) return null;
  const nombres = (elegidas: string[], todas: { key: string; label: string }[], ninguna: string) =>
    todas.filter((o) => elegidas.includes(o.key)).map((o) => o.label).join(', ') || ninguna;
  const filas = [
    ...(tiene('alertas') ? [
      ['Recibe', nombres(rol.categorias, RECIBE, 'todo')],
      ['De', nombres(rol.origenes, origenes, 'todos')],
      ['Dónde', rol.jurisdicciones.map((j) => j.jurisdiccion.nombre).join(', ') || 'todo el distrito'],
    ] : []),
    ['Puede', rol.nombre === 'admin' ? 'todo' : nombres(rol.acciones, acciones, 'solo ver')],
  ];
  return (
    <dl className="grid grid-cols-[auto_1fr] gap-x-2 gap-y-0.5 text-xs text-gray-600 dark:text-gray-300">
      {filas.map(([k, v]) => <Fragment key={k}><dt className="text-gray-400 dark:text-gray-500">{k}</dt><dd>{v}</dd></Fragment>)}
    </dl>
  );
}

function Opcion({ label, activa, onClick }: { label: string; activa: boolean; onClick: () => void }) {
  return (
    <button
      type="button"
      aria-pressed={activa}
      onClick={onClick}
      className={`text-xs px-3 py-1.5 rounded-full border font-medium transition-colors ${
        activa
          ? 'bg-green-600 text-white border-green-600'
          : 'bg-white dark:bg-gray-800 text-gray-600 dark:text-gray-300 border-gray-300 dark:border-gray-600 hover:border-green-400'
      }`}
    >
      {label}
    </button>
  );
}

function Paso({ n, titulo, ayuda, children }: { n: number; titulo: string; ayuda: string; children: ReactNode }) {
  return (
    <section className="space-y-3 border-t border-gray-200 dark:border-gray-700 pt-4">
      <div className="flex gap-2.5">
        <span className="flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-green-600 text-xs font-bold text-white">{n}</span>
        <div>
          <p className="text-sm font-semibold text-gray-800 dark:text-gray-100">{titulo}</p>
          <p className="text-xs text-gray-500 dark:text-gray-400">{ayuda}</p>
        </div>
      </div>
      {children}
    </section>
  );
}

/** Opciones que se marcan y desmarcan. */
function Opciones({ titulo, ayuda, todos, opciones, elegidas, onChange }: {
  titulo?: string; ayuda?: string;
  /** Texto de la opción que equivale a no limitar */
  todos?: string; opciones: { key: string; label: string }[]; elegidas: string[]; onChange: (v: string[]) => void;
}) {
  return (
    <div className="space-y-2">
      {titulo && <Label>{titulo}</Label>}
      {ayuda && <p className="text-xs text-gray-400 dark:text-gray-500">{ayuda}</p>}
      <div className="flex flex-wrap gap-2">
        {todos && <Opcion label={todos} activa={!elegidas.length} onClick={() => onChange([])} />}
        {opciones.map((o) => {
          const activa = elegidas.includes(o.key);
          return <Opcion key={o.key} label={o.label} activa={activa} onClick={() => onChange(activa ? elegidas.filter((x) => x !== o.key) : [...elegidas, o.key])} />;
        })}
      </div>
    </div>
  );
}

// ── componente principal ───────────────────────────────────────────────────────

export default function RolesPage() {
  const qc = useQueryClient();
  const esAdmin = useAuthStore((s) => !!s.user?.roles?.includes('admin'));

  const { data: roles = [], isLoading } = useRoles();
  const { data: permisos = [] } = usePermisos();
  const { data: jurisdicciones = [] } = useJurisdicciones();
  const { data: areas = [] } = useAreas();
  const origenesPosibles = [VECINOS, ...areas.map((a) => ({ key: a.codigo, label: a.nombre })), OTRAS_AREAS];

  const [open, setOpen]         = useState(false);
  const [editing, setEditing]   = useState<Rol | null>(null);
  const [nombre, setNombre]     = useState('');
  const [descripcion, setDescripcion] = useState('');
  const [selPermisos, setSelPermisos] = useState<number[]>([]);
  const [selJurisdicciones, setSelJurisdicciones] = useState<number[]>([]);
  const [categorias, setCategorias] = useState<string[]>([]);
  const [origenes, setOrigenes] = useState<string[]>([]);
  const [acciones, setAcciones] = useState<string[]>(TODAS_LAS_ACCIONES);
  const conModulo = (m: string) => permisos.some((p) => p.nombre === m && selPermisos.includes(p.id));
  // Jurisdicciones, qué recibe y de quién solo limitan lo que se ve en Validación general
  const valida = conModulo('alertas');
  const alcance = {
    categorias: valida ? sinLimite(categorias, RECIBE) : [],
    origenes: valida ? sinLimite(origenes, origenesPosibles) : [],
    acciones,
  };
  const accionesPosibles = ACCIONES.filter((a) => conModulo(a.modulo));
  const jurisdiccionIds = valida ? selJurisdicciones : [];
  const moduloValidacion = permisos.find((p) => p.nombre === 'alertas');
  const borrador = {
    nombre, ...alcance,
    permisos: permisos.filter((p) => selPermisos.includes(p.id)).map((permiso) => ({ permiso })),
    jurisdicciones: jurisdicciones.filter((j: any) => jurisdiccionIds.includes(j.id)).map((jurisdiccion: any) => ({ jurisdiccion })),
  };
  const [deleteConfirm, setDeleteConfirm] = useState<Rol | null>(null);

  // mutations
  const createMut = useMutation({
    mutationFn: async () => {
      const { data } = await api.post('/roles', { nombre, descripcion, permisoIds: selPermisos, jurisdiccionIds, ...alcance });
      return data.data ?? data;
    },
    onSuccess: () => { qc.invalidateQueries({ queryKey: ['roles'] }); toast.success('Rol creado'); setOpen(false); },
    onError: (e: any) => toast.error(e?.response?.data?.message ?? 'Error al crear rol'),
  });

  const updateMut = useMutation({
    mutationFn: async () => {
      if (!editing) return;
      await api.patch(`/roles/${editing.id}`, { nombre, descripcion, ...alcance });
      await api.patch(`/roles/${editing.id}/permisos`, { permisoIds: selPermisos });
      await api.patch(`/roles/${editing.id}/jurisdicciones`, { jurisdiccionIds });
    },
    onSuccess: () => { qc.invalidateQueries({ queryKey: ['roles'] }); toast.success('Rol actualizado'); setOpen(false); },
    onError: (e: any) => toast.error(e?.response?.data?.message ?? 'Error al actualizar'),
  });

  const deleteMut = useMutation({
    mutationFn: async (id: number) => api.delete(`/roles/${id}`),
    onSuccess: () => { qc.invalidateQueries({ queryKey: ['roles'] }); toast.success('Rol eliminado'); setDeleteConfirm(null); },
    onError: (e: any) => toast.error(e?.response?.data?.message ?? 'No se puede eliminar'),
  });

  const isSaving = createMut.isPending || updateMut.isPending;

  // handlers
  function openCreate() {
    setEditing(null);
    setNombre('');
    setDescripcion('');
    setSelPermisos([]);
    setSelJurisdicciones([]);
    setCategorias([]);
    setOrigenes([]);
    setAcciones(TODAS_LAS_ACCIONES);
    setOpen(true);
  }

  function openEdit(rol: Rol) {
    setEditing(rol);
    setNombre(rol.nombre);
    setDescripcion(rol.descripcion ?? '');
    setSelPermisos(rol.permisos.map((rp) => rp.permiso.id));
    setSelJurisdicciones(rol.jurisdicciones.map((j) => j.jurisdiccion.id));
    setCategorias(rol.categorias);
    setOrigenes(rol.origenes);
    setAcciones(rol.acciones);
    setOpen(true);
  }

  function togglePermiso(id: number) {
    setSelPermisos((prev) => prev.includes(id) ? prev.filter((p) => p !== id) : [...prev, id]);
  }

  const EJEMPLOS: { nombre: string; categorias?: string[]; origenes?: string[]; acciones?: string[] }[] = [
    { nombre: 'Valida todo' },
    { nombre: 'Valida SOS y emergencias', categorias: ['sos', 'emergencia'] },
    ...areas.map((a) => ({ nombre: `Valida ${a.nombre}`, origenes: [a.codigo] })),
    { nombre: 'Valida vecinos', origenes: [VECINOS.key] },
    { nombre: 'Solo mira', acciones: [] },
  ];

  function usarEjemplo(e: (typeof EJEMPLOS)[number]) {
    setNombre(e.nombre);
    setSelPermisos(permisos.filter((p) => ['alertas', 'incidencias', 'mapa'].includes(p.nombre)).map((p) => p.id));
    setCategorias(e.categorias ?? []);
    setOrigenes(e.origenes ?? []);
    setAcciones(e.acciones ?? TODAS_LAS_ACCIONES);
    setSelJurisdicciones([]);
  }

  function handleSubmit() {
    if (!nombre.trim()) { toast.error('El nombre es obligatorio'); return; }
    editing ? updateMut.mutate() : createMut.mutate();
  }

  return (
    <div className="space-y-4">
      {/* Barra: nuevo rol */}
      <BarraHerramientas
        acciones={esAdmin &&
          <Button onClick={openCreate} className="bg-green-600 hover:bg-green-700">
            <Plus className="h-4 w-4 mr-1.5" /> Nuevo rol
          </Button>
        }
      >
        <p className="text-sm text-gray-500 dark:text-gray-400">{esAdmin ? 'Define qué puede hacer cada rol. El rol se asigna a cada persona en Usuarios.' : 'Solo un administrador puede modificar los roles.'}</p>
      </BarraHerramientas>

      {/* Grid de roles */}
      {isLoading ? (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
          {[1,2,3,4].map((i) => (
            <div key={i} className="rounded-xl border border-gray-200 dark:border-gray-700 p-5 space-y-3 animate-pulse bg-white dark:bg-gray-900">
              <div className="h-5 bg-gray-200 dark:bg-gray-700 rounded w-1/2" />
              <div className="h-4 bg-gray-100 dark:bg-gray-800 rounded w-3/4" />
              <div className="flex gap-2 flex-wrap">
                {[1,2,3].map((j) => <div key={j} className="h-5 w-16 bg-gray-200 dark:bg-gray-700 rounded-full" />)}
              </div>
            </div>
          ))}
        </div>
      ) : (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
          {roles.map((rol) => (
            <div
              key={rol.id}
              className="rounded-xl border border-gray-200 dark:border-gray-700 bg-white dark:bg-gray-900 p-5 flex flex-col gap-3 shadow-sm hover:shadow-md transition-shadow"
            >
              {/* Header del card */}
              <div className="flex items-start justify-between gap-2">
                <div className="flex items-center gap-2 min-w-0">
                  <div className="flex-shrink-0 w-8 h-8 rounded-full bg-green-100 dark:bg-green-900/30 flex items-center justify-center">
                    <ShieldCheck className="h-4 w-4 text-green-600 dark:text-green-400" />
                  </div>
                  <div className="min-w-0">
                    <p className="font-semibold text-gray-800 dark:text-gray-100 truncate">{rolVisible([rol.nombre])}</p>
                    {rol.descripcion && (
                      <p className="text-xs text-gray-400 dark:text-gray-500 truncate">{rol.descripcion}</p>
                    )}
                  </div>
                </div>
                {rol.nombre === 'admin' ? (
                  <span className="text-xs text-gray-400 dark:text-gray-500 flex-shrink-0">Fijo</span>
                ) : esAdmin && <div className="flex gap-1 flex-shrink-0">
                  <button
                    onClick={() => openEdit(rol)}
                    className="w-7 h-7 flex items-center justify-center rounded text-blue-500 hover:bg-blue-50 dark:hover:bg-blue-900/20 transition-colors"
                    title="Editar"
                  >
                    <Pencil className="h-3.5 w-3.5" />
                  </button>
                  <button
                    onClick={() => setDeleteConfirm(rol)}
                    disabled={rol._count.usuarios > 0}
                    className="w-7 h-7 flex items-center justify-center rounded text-red-400 hover:bg-red-50 dark:hover:bg-red-900/20 transition-colors disabled:opacity-30 disabled:cursor-not-allowed"
                    title={rol._count.usuarios > 0 ? `${rol._count.usuarios} usuario(s) asignados` : 'Eliminar rol'}
                  >
                    <Trash2 className="h-3.5 w-3.5" />
                  </button>
                </div>}
              </div>

              {/* Módulos */}
              <div className="flex flex-wrap gap-1.5">
                {rol.permisos.length === 0 ? (
                  <span className="text-xs text-gray-400 dark:text-gray-500 italic">Sin módulos asignados</span>
                ) : (
                  rol.permisos.map((rp) => (
                    <span
                      key={rp.permiso.id}
                      className={`text-xs px-2 py-0.5 rounded-full font-medium ${MODULO_COLOR[rp.permiso.nombre] ?? 'bg-gray-100 text-gray-600'}`}
                    >
                      {etiquetaModulo(rp.permiso.nombre)}
                    </span>
                  ))
                )}
              </div>

              <ResumenRol rol={rol} origenes={origenesPosibles} />

              {/* Footer: usuarios asignados */}
              <div className="flex items-center gap-1.5 pt-1 border-t border-gray-100 dark:border-gray-800">
                <Users className="h-3.5 w-3.5 text-gray-400" />
                <span className="text-xs text-gray-400 dark:text-gray-500">
                  {rol._count.usuarios} usuario{rol._count.usuarios !== 1 ? 's' : ''}
                </span>
              </div>
            </div>
          ))}
        </div>
      )}

      {/* Modal crear / editar */}
      <Dialog open={open} onOpenChange={setOpen}>
        <DialogContent className="max-w-lg max-h-[90vh] flex flex-col">
          <DialogHeader>
            <DialogTitle>{editing ? `Editar rol: ${rolVisible([editing.nombre])}` : 'Nuevo rol'}</DialogTitle>
          </DialogHeader>

          <div className="space-y-4 py-2 overflow-y-auto flex-1 pr-1">
            {!editing && (
              <div className="space-y-2">
                <Label>Empieza con un ejemplo</Label>
                <p className="text-xs text-gray-500 dark:text-gray-400">Llena todo por ti y luego puedes cambiarlo. También puedes llenarlo a mano.</p>
                <div className="flex flex-wrap gap-2">
                  {EJEMPLOS.map((e) => <Opcion key={e.nombre} label={e.nombre} activa={nombre === e.nombre} onClick={() => usarEjemplo(e)} />)}
                </div>
              </div>
            )}

            {/* Nombre */}
            <div className="grid grid-cols-2 gap-3">
              <div className="space-y-1">
                <Label>Nombre del rol <span className="text-red-500">*</span></Label>
                <Input
                  value={nombre}
                  onChange={(e) => setNombre(e.target.value)}
                  placeholder="ej: Valida Fiscalización"
                />
              </div>
              <div className="space-y-1">
                <Label>Descripción</Label>
                <Input
                  value={descripcion}
                  onChange={(e) => setDescripcion(e.target.value)}
                  placeholder="ej: Turno mañana"
                />
              </div>
            </div>

            {/* Módulos */}
            <Paso n={1} titulo="Qué pantallas ve" ayuda="Para que valide casos y le suene la alarma, marca Validación general.">
              <div className="grid grid-cols-2 gap-2">
                {permisos.map((p) => {
                  const activo = selPermisos.includes(p.id);
                  return (
                    <button
                      key={p.id}
                      type="button"
                      onClick={() => togglePermiso(p.id)}
                      className={`flex items-center gap-2 px-3 py-2 rounded-lg border text-sm font-medium text-left transition-colors ${
                        activo
                          ? 'bg-green-600 text-white border-green-600'
                          : 'bg-white dark:bg-gray-800 text-gray-600 dark:text-gray-300 border-gray-300 dark:border-gray-600 hover:border-green-400'
                      }`}
                    >
                      <span className={`w-2 h-2 rounded-full flex-shrink-0 ${activo ? 'bg-white' : 'bg-gray-300 dark:bg-gray-600'}`} />
                      <span>
                        {etiquetaModulo(p.nombre)}
                        <span className={`block text-xs font-normal ${activo ? 'text-green-50' : 'text-gray-400 dark:text-gray-500'}`}>
                          {MODULOS.find((m) => m.key === p.nombre)?.detalle}
                        </span>
                      </span>
                    </button>
                  );
                })}
              </div>
              <p className="text-xs text-gray-400 dark:text-gray-500">
                {selPermisos.length} de {permisos.length} pantallas marcadas
              </p>
            </Paso>

            <Paso n={2} titulo="Qué casos le llegan" ayuda="Decide lo que ve en la lista y en el mapa, y lo que le suena.">
              {valida ? (
                <>
                  <Opciones titulo="Qué recibe" todos="Todo" opciones={RECIBE} elegidas={categorias} onChange={setCategorias} />
                  <Opciones titulo="De quién" ayuda="Incluye lo que se derive a esa área. También verá sus incidencias en Registro general." todos="Todos" opciones={origenesPosibles} elegidas={origenes} onChange={setOrigenes} />
                  <Opciones
                    titulo="En qué jurisdicción"
                    todos="Todo el distrito"
                    opciones={jurisdicciones.map((j: any) => ({ key: String(j.id), label: j.nombre }))}
                    elegidas={selJurisdicciones.map(String)}
                    onChange={(v) => setSelJurisdicciones(v.map(Number))}
                  />
                </>
              ) : (
                <div className="flex items-center justify-between gap-3 rounded-lg border border-dashed border-gray-300 dark:border-gray-600 p-3">
                  <p className="text-xs text-gray-600 dark:text-gray-300">Este rol no recibe casos ni alarmas porque no tiene Validación general.</p>
                  {moduloValidacion && <Button type="button" size="sm" variant="outline" onClick={() => togglePermiso(moduloValidacion.id)}>Activarla</Button>}
                </div>
              )}
            </Paso>

            <Paso n={3} titulo="Qué puede hacer" ayuda="Lo que no marques solo lo podrá ver.">
              {accionesPosibles.length > 0
                ? <Opciones opciones={accionesPosibles} elegidas={acciones} onChange={setAcciones} />
                : <p className="text-xs text-gray-600 dark:text-gray-300">Primero marca Validación general o Registro general.</p>}
            </Paso>

            {accionesPosibles.length > 0 && (
              <div className="space-y-2 rounded-xl bg-gray-100 dark:bg-gray-800 p-3">
                <p className="text-sm font-semibold text-gray-800 dark:text-gray-100">Así quedará</p>
                <ResumenRol rol={borrador} origenes={origenesPosibles} />
              </div>
            )}
          </div>

          <DialogFooter>
            <Button variant="outline" onClick={() => setOpen(false)} disabled={isSaving}>Cancelar</Button>
            <Button
              onClick={handleSubmit}
              disabled={isSaving || !nombre.trim() || !selPermisos.length}
              className="bg-green-600 hover:bg-green-700 disabled:opacity-50"
            >
              {isSaving ? <><Loader2 className="h-4 w-4 mr-1.5 animate-spin" />Guardando...</> : editing ? 'Actualizar' : 'Crear rol'}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Modal confirmar eliminación */}
      <Dialog open={!!deleteConfirm} onOpenChange={() => setDeleteConfirm(null)}>
        <DialogContent className="max-w-sm">
          <DialogHeader>
            <DialogTitle>Eliminar rol</DialogTitle>
          </DialogHeader>
          <p className="text-sm text-gray-600 dark:text-gray-300">
            ¿Seguro que deseas eliminar el rol <strong className="text-gray-900 dark:text-gray-100">{deleteConfirm?.nombre}</strong>?
            Esta acción no se puede deshacer.
          </p>
          <DialogFooter>
            <Button variant="outline" onClick={() => setDeleteConfirm(null)}>Cancelar</Button>
            <Button
              onClick={() => deleteConfirm && deleteMut.mutate(deleteConfirm.id)}
              disabled={deleteMut.isPending}
              className="bg-red-600 hover:bg-red-700"
            >
              {deleteMut.isPending ? 'Eliminando...' : 'Eliminar'}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}
