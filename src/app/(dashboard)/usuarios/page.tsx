'use client';

import { Suspense, useState, useEffect } from 'react';
import { useRouter, useSearchParams } from 'next/navigation';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import api from '@/lib/api';
import { etiquetaModulo, moduloVigente, ordenModulo } from '@/lib/modulos';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter } from '@/components/ui/dialog';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table';
import {
  Plus, Pencil, Eye, EyeOff, Loader2, Search,
  ChevronLeft, ChevronRight, ChevronsLeft, ChevronsRight,
} from 'lucide-react';
import toast from 'react-hot-toast';
import { useAuthStore } from '@/store/authStore';
import { hace } from '@/lib/date';
import { rolVisible } from '@/lib/usuario';
import type { Area, Usuario, CreateUsuarioDto } from '@/types';
import { useGestionate } from '@/hooks/useGestionate';
import VecinosApp from '@/components/usuarios/VecinosApp';
import TrabajadoresApp from '@/components/usuarios/TrabajadoresApp';
import BarraHerramientas from '@/components/layout/BarraHerramientas';

const PAGE_SIZES = [10, 20, 50, 100];

function useAreas() {
  return useQuery<Area[]>({
    queryKey: ['areas'],
    queryFn: async () => {
      const { data } = await api.get('/areas');
      return data.data ?? data;
    },
    staleTime: 5 * 60_000,
  });
}

function useRoles() {
  return useQuery<any[]>({
    queryKey: ['roles'],
    queryFn: async () => {
      const { data } = await api.get('/roles');
      return data.data ?? data;
    },
    select: (roles) => roles.map((r) => ({ ...r, permisos: r.permisos?.filter((rp: any) => moduloVigente(rp.permiso.nombre)) })),
    staleTime: 30_000,
  });
}

// ── helpers ──────────────────────────────────────────────────────────────────
const normalize = (str: string) =>
  (str || '')
    .toLowerCase()
    .normalize('NFD')
    .replace(/[̀-ͯ]/g, '')
    .trim();

const generateUsername = (nombres: string, apellidoPaterno: string, apellidoMaterno: string) => {
  const first = normalize(nombres).split(' ')[0];
  const pat   = normalize(apellidoPaterno).split(' ')[0];
  const mat   = normalize(apellidoMaterno).charAt(0);
  return `${first}.${pat}.${mat}`;
};

const generatePassword = (nombres: string, apellidoPaterno: string) => {
  const pat   = normalize(apellidoPaterno).split(' ')[0];
  const first = normalize(nombres).split(' ')[0];
  const digits = Math.floor(1000 + Math.random() * 9000);
  const cap = pat.charAt(0).toUpperCase() + pat.slice(1);
  return `${cap}${first}${digits}#`;
};

const generateEmail = (nombres: string, apellidoPaterno: string) => {
  const pat   = normalize(apellidoPaterno).split(' ')[0];
  const first = normalize(nombres).split(' ')[0];
  const digits = Math.floor(1000 + Math.random() * 9000);
  return `${pat}${first}${digits}@munisjl.gob.pe`;
};
// ─────────────────────────────────────────────────────────────────────────────

const EMPTY: CreateUsuarioDto = { username: '', email: '', password: '', nombres: '', apellidos: '', roles: [] };

/** Una sola etiqueta: si puede ingresar o, si no, por qué. */
function EstadoCuenta({ u }: { u: Usuario }) {
  const [texto, motivo, color] =
    u.habilitado === false
      ? ['Deshabilitada', 'Un administrador deshabilitó la cuenta', 'bg-gray-100 dark:bg-gray-700/50 text-gray-500 dark:text-gray-400']
      : u.dni && u.personal?.estado !== 'ACTIVO'
        ? ['De baja', 'No puede ingresar: no está activo en Gestionate', 'bg-red-100 dark:bg-red-900/30 text-red-700 dark:text-red-400']
        : !u.dni && u.cargoAutoridad
          ? ['Autoridad', `Puede ingresar: ${u.cargoAutoridad}, sin Gestionate`, 'bg-blue-100 dark:bg-blue-900/30 text-blue-700 dark:text-blue-400']
        : u.dniPendiente
          ? ['Por vincular', `Puede ingresar: DNI ${u.dniPendiente}, aún sin vincular con Gestionate`, 'bg-amber-100 dark:bg-amber-900/30 text-amber-700 dark:text-amber-400']
        : !u.dni && u.username !== 'admin'
          ? ['Sin acceso', 'No puede ingresar: edita la cuenta y busca su DNI', 'bg-red-100 dark:bg-red-900/30 text-red-700 dark:text-red-400']
          : ['Activo', u.dni ? 'Puede ingresar' : 'Cuenta de emergencia: entra sin estar en Gestionate', 'bg-green-100 dark:bg-green-900/30 text-green-700 dark:text-green-400'];
  return <span title={motivo} className={`text-xs px-2 py-0.5 rounded-full font-medium whitespace-nowrap ${color}`}>{texto}</span>;
}

/** En línea = tiene CECOM abierto en alguna pestaña. */
function Conexion({ u }: { u: Usuario }) {
  return (
    <span className="inline-flex items-center gap-2 text-sm whitespace-nowrap">
      <span className={`h-2.5 w-2.5 shrink-0 rounded-full ${u.enLinea ? 'bg-green-500' : 'bg-gray-400'}`} />
      {u.enLinea ? (
        <span className="font-medium text-green-600 dark:text-green-400">En línea</span>
      ) : (
        <span className="text-gray-500 dark:text-gray-400">
          {u.ultimoIngreso ? `Ingresó ${hace(u.ultimoIngreso)}` : 'Sin ingresos registrados'}
        </span>
      )}
    </span>
  );
}

function UsuariosCecom() {
  const qc = useQueryClient();

  const [search, setSearch]             = useState('');
  const [debouncedSearch, setDebounced] = useState('');
  const [page, setPage]                 = useState(1);
  const [limit, setLimit]               = useState(20);
  const [rol, setRol]                   = useState('');
  const [estado, setEstado]             = useState('');

  const [open, setOpen]           = useState(false);
  const [editing, setEditing]     = useState<Usuario | null>(null);
  const [form, setForm]           = useState<CreateUsuarioDto>(EMPTY);

  const { data: areas = [] } = useAreas();
  // El backend solo permite cambiar de área a un admin
  const esAdmin = useAuthStore((s) => !!s.user?.roles?.includes('admin'));
  const misModulos = useAuthStore((s) => s.modulosPermitidos);
  const miId = useAuthStore((s) => s.user?.id);
  const { data: roles = [] } = useRoles();
  // Misma regla que el backend: nadie entrega más permisos de los que tiene
  const puedeAsignar = (rol: any) =>
    esAdmin || (rol.nombre !== 'admin' && rol.permisos.every((rp: any) => misModulos.includes(rp.permiso.nombre)));

  // Persona de Gestionate: al crear, o al vincular una cuenta que no tiene DNI
  const [dni, setDni]               = useState('');
  const { personal: persona, loading: searching, error: dniError, noExiste, buscarPorDni, limpiar: limpiarPersona } = useGestionate();
  const [showPassword, setShowPassword] = useState(false);
  // Gerentes y subgerentes que no están en Gestionate: cargo en lugar de DNI
  const [autoridad, setAutoridad]       = useState(false);
  // Persona nueva que Gestionate aún no tiene: se crea con su DNI por vincular
  const [nueva, setNueva]               = useState(false);
  const aMano = autoridad || nueva;

  // Debounce búsqueda → resetea a página 1
  useEffect(() => {
    const t = setTimeout(() => { setDebounced(search); setPage(1); }, 300);
    return () => clearTimeout(t);
  }, [search]);

  const { data: paginado, isLoading } = useQuery({
    queryKey: ['usuarios', debouncedSearch, rol, estado, page, limit],
    queryFn: async () => {
      const { data } = await api.get('/usuarios', {
        params: { search: debouncedSearch || undefined, rol: rol || undefined, estado: estado || undefined, page, limit },
      });
      return data.data;
    },
    refetchInterval: 15_000,
  });

  const usuarios    = paginado?.data    ?? [];
  const total       = paginado?.meta?.total      ?? 0;
  const enLinea     = paginado?.meta?.enLinea    ?? 0;
  const totalPages  = paginado?.meta?.totalPages ?? 1;
  const startRow    = total === 0 ? 0 : (page - 1) * limit + 1;
  const endRow      = Math.min(page * limit, total);

  // ── mutations ───────────────────────────────────────────────────────────────
  const createMutation = useMutation({
    mutationFn: async (dto: CreateUsuarioDto) => {
      const { data } = await api.post('/usuarios', dto);
      return data.data;
    },
    onSuccess: () => qc.invalidateQueries({ queryKey: ['usuarios'] }),
  });

  const updateMutation = useMutation({
    mutationFn: async ({ id, ...dto }: { id: number } & Partial<CreateUsuarioDto>) => {
      const { data } = await api.patch(`/usuarios/${id}`, dto);
      return data.data;
    },
    onSuccess: () => qc.invalidateQueries({ queryKey: ['usuarios'] }),
  });

  const isSaving = createMutation.isPending || updateMutation.isPending;

  // ── handlers ────────────────────────────────────────────────────────────────
  function openCreate() {
    setEditing(null);
    setForm(EMPTY);
    setDni('');
    limpiarPersona();
    setShowPassword(false);
    setAutoridad(false);
    setNueva(false);
    setOpen(true);
  }

  function openEdit(u: Usuario) {
    setEditing(u);
    setForm({
      username:  u.username  || '',
      email:     u.email     || '',
      password:  '',
      nombres:   u.nombres   || '',
      apellidos: u.apellidos || '',
      cargoAutoridad: u.cargoAutoridad || '',
      areaId:    u.areaId,
      habilitado: u.habilitado !== false,
      roles: u.roles?.map((r) => r.rol.nombre).filter(Boolean) || [],
    });
    setDni(u.dniPendiente ?? '');
    limpiarPersona();
    setNueva(false);
    setAutoridad(!u.dni && !!u.cargoAutoridad);
    setOpen(true);
  }

  function toggleRole(role: string) {
    setForm((f) => ({
      ...f,
      roles: f.roles?.includes(role)
        ? f.roles.filter((r: string) => r !== role)
        : [...(f.roles || []), role],
    }));
  }

  function handleDniSearch() {
    if (dni.length === 8) buscarPorDni(dni);
  }

  // Al crear, propone usuario, email, contraseña y área a partir de la persona encontrada
  useEffect(() => {
    if (!persona || editing) return;
    const [paterno = '', ...resto] = persona.apellidos.split(/\s+/);
    setForm({
      dni:       persona.dni,
      username:  generateUsername(persona.nombres, paterno, resto.join(' ')),
      email:     generateEmail(persona.nombres, paterno),
      password:  generatePassword(persona.nombres, paterno),
      nombres:   persona.nombres,
      apellidos: persona.apellidos,
      areaId:    esAdmin ? persona.areaId ?? undefined : undefined,
      roles: [],
    });
  }, [persona, editing, esAdmin]);

  function handleDniChange(e: React.ChangeEvent<HTMLInputElement>) {
    const value = e.target.value.replace(/\D/g, '').slice(0, 8);
    setDni(value);
    setNueva(false);
    limpiarPersona();
    if (!editing) setForm(EMPTY);
  }

  function cambiarTipo(esAutoridad: boolean) {
    setAutoridad(esAutoridad);
    setNueva(false);
    setDni('');
    limpiarPersona();
    setShowPassword(esAutoridad);
    if (!editing) setForm(EMPTY);
  }

  /** Con el nombre completo, propone usuario, correo y contraseña; se pueden corregir. */
  function proponerAcceso() {
    if (editing) return;
    setForm((f) => {
      const nombres = f.nombres?.trim();
      const [paterno = '', ...resto] = (f.apellidos ?? '').trim().split(/\s+/);
      if (!nombres || !paterno) return f;
      return {
        ...f,
        username: f.username || generateUsername(nombres, paterno, resto.join(' ')).replace(/\.$/, ''),
        email:    f.email    || generateEmail(nombres, paterno),
        password: f.password || generatePassword(nombres, paterno),
      };
    });
  }

  const faltanDatos = aMano && !((nueva || form.cargoAutoridad?.trim()) && form.nombres?.trim() && form.apellidos?.trim() && form.username && form.email);

  async function handleSubmit() {
    try {
      if (editing) {
        const { password, cargoAutoridad, ...rest } = form;
        await updateMutation.mutateAsync({ id: editing.id, ...rest, ...(editing.dni || !esAdmin ? {} : { cargoAutoridad: autoridad ? cargoAutoridad : null }), ...(persona ? { dni: persona.dni } : nueva ? { dniPendiente: dni } : {}), ...(password ? { password } : {}) });
        toast.success('Usuario actualizado');
      } else {
        // Con DNI, el backend toma los nombres de Gestionate
        const { nombres, apellidos, ...dto } = form;
        await createMutation.mutateAsync(autoridad ? form : nueva ? { ...form, dniPendiente: dni } : dto);
        toast.success('Usuario creado');
      }
      setOpen(false);
    } catch (e: any) {
      const msg = e?.response?.data?.message;
      toast.error(typeof msg === 'string' ? msg : 'Error al guardar');
    }
  }

  const readonlyInputClass = 'bg-gray-100 dark:bg-gray-700/50 text-gray-600 dark:text-gray-300 cursor-default';

  // ── render ──────────────────────────────────────────────────────────────────
  return (
    <div className="h-full flex flex-col gap-3">

      {/* Barra: búsqueda + acciones */}
      <BarraHerramientas
        acciones={
        <>
          <Button onClick={openCreate} className="bg-green-600 hover:bg-green-700">
            <Plus className="h-4 w-4 mr-1.5" /> Nuevo usuario
          </Button>
        </>
        }
      >
        <div className="relative flex-1 max-w-sm">
          <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-gray-400" />
          <Input
            placeholder="Buscar por nombre, usuario, DNI o email..."
            className="pl-9 h-9 text-sm"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
          />
        </div>
        <select aria-label="Filtrar por rol" value={rol} disabled={estado === 'sin_rol'} onChange={(e) => { setRol(e.target.value); setPage(1); }} className="h-9 text-sm border border-gray-300 dark:border-gray-600 rounded-md px-2 bg-white dark:bg-gray-800 dark:text-gray-200 focus:outline-none focus:ring-2 focus:ring-green-500">
          <option value="">Todos los roles</option>
          {roles.map((r) => <option key={r.id} value={r.nombre}>{rolVisible([r.nombre])}</option>)}
        </select>
        <select aria-label="Filtrar por estado" value={estado} onChange={(e) => { setEstado(e.target.value); if (e.target.value === 'sin_rol') setRol(''); setPage(1); }} className="h-9 text-sm border border-gray-300 dark:border-gray-600 rounded-md px-2 bg-white dark:bg-gray-800 dark:text-gray-200 focus:outline-none focus:ring-2 focus:ring-green-500">
          <option value="">Todos los estados</option>
          <option value="en_linea">En línea ahora</option>
          <option value="con_acceso">Pueden ingresar</option>
          <option value="sin_acceso">No pueden ingresar</option>
          <option value="por_vincular">Por vincular</option>
          <option value="sin_rol">Sin rol</option>
        </select>
        <button
          type="button"
          aria-pressed={estado === 'en_linea'}
          title="Ver solo a quienes tienen CECOM abierto"
          onClick={() => { setEstado(estado === 'en_linea' ? '' : 'en_linea'); setPage(1); }}
          className={`inline-flex h-9 items-center gap-2 rounded-md border px-3 text-sm whitespace-nowrap transition-colors dark:text-gray-200 ${
            estado === 'en_linea' ? 'border-green-600 bg-green-50 dark:bg-green-900/20' : 'border-gray-300 dark:border-gray-600 hover:border-green-500'
          }`}
        >
          <span className="h-2.5 w-2.5 rounded-full bg-green-500" />
          {enLinea} en línea
        </button>
      </BarraHerramientas>

      {/* Tabla */}
      <div className="flex-1 min-h-0 border border-gray-200 dark:border-gray-700 rounded-lg shadow-sm flex flex-col dark:bg-gray-900">
        <div className="flex-1 min-h-0 flex flex-col overflow-x-auto rounded-t-lg">
          <div className="flex-1 min-h-0 overflow-y-auto min-w-[700px]">
            <Table>
              <TableHeader className="sticky top-0 z-10">
                <TableRow className="bg-green-600 hover:bg-green-600">
                  {[
                    { label: 'Usuario',         cls: 'min-w-[130px]' },
                    { label: 'Nombre completo', cls: 'min-w-[200px]' },
                    { label: 'Área',            cls: 'min-w-[120px]' },
                    { label: 'Roles',           cls: 'min-w-[160px]' },
                    { label: 'Estado',          cls: 'min-w-[90px]'  },
                    { label: 'Conexión',        cls: 'min-w-[170px]' },
                    { label: 'Acciones',        cls: 'min-w-[80px]'  },
                  ].map(({ label, cls }) => (
                    <TableHead key={label} className={`text-white font-semibold text-sm whitespace-nowrap bg-green-600 ${cls}`}>
                      {label}
                    </TableHead>
                  ))}
                </TableRow>
              </TableHeader>
              <TableBody>
                {isLoading ? (
                  Array.from({ length: 8 }).map((_, i) => (
                    <TableRow key={i} className={i % 2 === 0 ? 'bg-white dark:bg-gray-900' : 'bg-gray-50 dark:bg-gray-800/40'}>
                      {[1,2,3,4,5,6,7].map((j) => (
                        <TableCell key={j}><div className="h-4 bg-gray-200 dark:bg-gray-700 rounded animate-pulse" /></TableCell>
                      ))}
                    </TableRow>
                  ))
                ) : usuarios.length === 0 ? (
                  <TableRow>
                    <TableCell colSpan={7} className="text-center py-12 text-gray-400 dark:text-gray-500 text-sm">
                      {search || rol || estado ? 'No hay resultados para la búsqueda.' : 'Sin usuarios registrados.'}
                    </TableCell>
                  </TableRow>
                ) : (
                  usuarios.map((u: Usuario, idx: number) => (
                    <TableRow
                      key={u.id}
                      className={`transition-colors hover:bg-green-50 dark:hover:bg-green-900/15 ${idx % 2 === 0 ? 'bg-white dark:bg-gray-900' : 'bg-gray-50/60 dark:bg-gray-800/40'}`}
                    >
                      <TableCell className="py-2.5 font-medium text-sm text-gray-800 dark:text-gray-100">{u.username}</TableCell>
                      <TableCell className="py-2.5 text-sm text-gray-700 dark:text-gray-200">
                        {[u.nombres, u.apellidos].filter(Boolean).join(' ') || '-'}
                        <span className="block text-xs text-gray-500 dark:text-gray-400">{u.email}</span>
                      </TableCell>
                      <TableCell className="py-2.5 text-sm text-gray-700 dark:text-gray-200">{u.area?.nombre ?? '-'}</TableCell>
                      <TableCell className="py-2.5">
                        <div className="flex flex-wrap gap-1">
                          {!u.roles?.length && <span className="text-xs text-amber-600 dark:text-amber-400">Sin rol</span>}
                          {(u.roles || []).map((r) => (
                            <span key={r.rol.nombre} className="text-xs bg-green-100 dark:bg-green-900/30 text-green-700 dark:text-green-400 px-1.5 py-0.5 rounded">
                              {rolVisible([r.rol.nombre])}
                            </span>
                          ))}
                        </div>
                      </TableCell>
                      <TableCell className="py-2.5">
                        <EstadoCuenta u={u} />
                      </TableCell>
                      <TableCell className="py-2.5">
                        <Conexion u={u} />
                      </TableCell>
                      <TableCell className="py-2.5">
                        <button
                          title={!esAdmin && u.roles?.some((r) => r.rol.nombre === 'admin') ? 'Solo un administrador puede editar esta cuenta' : 'Editar'}
                          disabled={!esAdmin && u.roles?.some((r) => r.rol.nombre === 'admin')}
                          onClick={() => openEdit(u)}
                          className="inline-flex items-center justify-center w-8 h-8 rounded text-blue-600 dark:text-blue-400 hover:bg-blue-50 dark:hover:bg-blue-900/20 transition-colors disabled:opacity-30 disabled:cursor-not-allowed"
                        >
                          <Pencil className="h-4 w-4" />
                        </button>
                      </TableCell>
                    </TableRow>
                  ))
                )}
              </TableBody>
            </Table>
          </div>
        </div>

        {/* Paginación */}
        {!isLoading && total > 0 && (
          <div className="flex items-center justify-end gap-4 px-4 py-2 border-t border-gray-200 dark:border-gray-700 bg-white dark:bg-gray-900">
            <div className="flex items-center gap-2">
              <span className="text-sm text-gray-500 dark:text-gray-400 whitespace-nowrap">Filas por página:</span>
              <select
                value={limit}
                onChange={(e) => { setLimit(Number(e.target.value)); setPage(1); }}
                className="h-7 text-sm border border-gray-300 dark:border-gray-600 rounded px-1 bg-white dark:bg-gray-800 dark:text-gray-300 focus:outline-none"
              >
                {PAGE_SIZES.map((s) => <option key={s} value={s}>{s}</option>)}
              </select>
            </div>
            <span className="text-sm text-gray-500 dark:text-gray-400 whitespace-nowrap">{startRow}–{endRow} de {total}</span>
            <div className="flex items-center gap-0.5">
              <button disabled={page <= 1} onClick={() => setPage(1)}
                className="w-7 h-7 flex items-center justify-center rounded hover:bg-gray-100 dark:hover:bg-gray-800 dark:text-gray-400 disabled:opacity-30 disabled:cursor-not-allowed">
                <ChevronsLeft className="h-4 w-4" />
              </button>
              <button disabled={page <= 1} onClick={() => setPage((p) => p - 1)}
                className="w-7 h-7 flex items-center justify-center rounded hover:bg-gray-100 dark:hover:bg-gray-800 dark:text-gray-400 disabled:opacity-30 disabled:cursor-not-allowed">
                <ChevronLeft className="h-4 w-4" />
              </button>
              <button disabled={page >= totalPages} onClick={() => setPage((p) => p + 1)}
                className="w-7 h-7 flex items-center justify-center rounded hover:bg-gray-100 dark:hover:bg-gray-800 dark:text-gray-400 disabled:opacity-30 disabled:cursor-not-allowed">
                <ChevronRight className="h-4 w-4" />
              </button>
              <button disabled={page >= totalPages} onClick={() => setPage(totalPages)}
                className="w-7 h-7 flex items-center justify-center rounded hover:bg-gray-100 dark:hover:bg-gray-800 dark:text-gray-400 disabled:opacity-30 disabled:cursor-not-allowed">
                <ChevronsRight className="h-4 w-4" />
              </button>
            </div>
          </div>
        )}
      </div>

      {/* Modal crear/editar usuario */}
      <Dialog open={open} onOpenChange={setOpen}>
        <DialogContent className="max-w-md max-h-[90vh] flex flex-col">
          <DialogHeader>
            <DialogTitle>{editing ? 'Editar Usuario' : 'Nuevo Usuario'}</DialogTitle>
          </DialogHeader>

          <div className="space-y-3 py-2 overflow-y-auto flex-1 pr-1">
            {/* Cuenta ya vinculada */}
            {editing?.dni && (
              <p className="text-sm text-gray-600 dark:text-gray-300">
                DNI {editing.dni} · {editing.personal?.cargo} · {editing.personal?.subgerencia}
              </p>
            )}

            {/* Con DNI, o autoridad que no está en Gestionate */}
            {esAdmin && !editing?.dni && editing?.username !== 'admin' && (
              <div role="radiogroup" aria-label="Tipo de cuenta" className="grid grid-cols-2 gap-1 rounded-lg bg-gray-100 dark:bg-gray-800 p-1">
                {[{ valor: false, texto: 'Personal (DNI)' }, { valor: true, texto: 'Autoridad (sin DNI)' }].map((t) => (
                  <button
                    key={t.texto}
                    type="button"
                    role="radio"
                    aria-checked={autoridad === t.valor}
                    onClick={() => autoridad !== t.valor && cambiarTipo(t.valor)}
                    className={`h-8 rounded-md text-sm font-medium transition-colors ${
                      autoridad === t.valor
                        ? 'bg-white dark:bg-gray-700 text-green-700 dark:text-green-400 shadow-sm'
                        : 'text-gray-500 dark:text-gray-400 hover:text-gray-800 dark:hover:text-gray-200'
                    }`}
                  >
                    {t.texto}
                  </button>
                ))}
              </div>
            )}

            {autoridad && (
              <div className="space-y-1">
                <Label htmlFor="usuario-cargo">Cargo <span className="text-red-500">*</span></Label>
                <Input
                  id="usuario-cargo"
                  value={form.cargoAutoridad || ''}
                  maxLength={120}
                  readOnly={!esAdmin}
                  placeholder="Ej.: Subgerente de Serenazgo"
                  onChange={(e) => setForm((f) => ({ ...f, cargoAutoridad: e.target.value }))}
                />
              </div>
            )}

            {/* Crear cuenta, o vincular una sin DNI */}
            {!autoridad && (!editing || (!editing.dni && esAdmin)) && (
              <div className="space-y-1">
                <Label htmlFor="usuario-dni">{editing ? 'Vincular con Gestionate (DNI)' : <>DNI <span className="text-red-500">*</span></>}</Label>
                <div className="flex gap-2">
                  <Input
                    id="usuario-dni"
                    value={dni}
                    onChange={handleDniChange}
                    onKeyDown={(e) => e.key === 'Enter' && dni.length === 8 && handleDniSearch()}
                    maxLength={8}
                    placeholder="Ingrese 8 dígitos"
                    className="flex-1"
                  />
                  <Button
                    type="button"
                    onClick={handleDniSearch}
                    disabled={dni.length !== 8 || searching}
                    className="bg-green-600 hover:bg-green-700 shrink-0"
                  >
                    {searching ? <Loader2 className="h-4 w-4 animate-spin" /> : 'Buscar'}
                  </Button>
                </div>
                {nueva
                  ? <p className="text-xs text-amber-600 dark:text-amber-400">Podrá ingresar. Te quedará un aviso en la campana para vincularla.</p>
                  : dniError && <p className="text-xs text-red-500">{dniError}</p>}
                {noExiste && !nueva && esAdmin && dni !== editing?.dniPendiente && (
                  <Button type="button" variant="outline" size="sm" onClick={() => { setNueva(true); if (!editing) setShowPassword(true); }}>
                    Es personal nuevo: {editing ? 'dejarlo' : 'crearlo'} sin vincular
                  </Button>
                )}
                {persona && (
                  <p className="text-xs text-green-600">
                    {persona.nombres} {persona.apellidos} · {persona.cargo} · {persona.subgerencia}
                  </p>
                )}
              </div>
            )}

            {/* Datos readonly (solo creación) */}
            {!editing && persona && (
              <>
                <div className="grid grid-cols-2 gap-3">
                  <div className="space-y-1">
                    <Label>Nombres</Label>
                    <Input value={form.nombres || ''} readOnly className={readonlyInputClass} />
                  </div>
                  <div className="space-y-1">
                    <Label>Apellidos</Label>
                    <Input value={form.apellidos || ''} readOnly className={readonlyInputClass} />
                  </div>
                </div>
                <div className="grid grid-cols-2 gap-3">
                  <div className="space-y-1">
                    <Label>Usuario generado</Label>
                    <Input value={form.username} readOnly className={readonlyInputClass} />
                  </div>
                  <div className="space-y-1">
                    <Label>Email generado</Label>
                    <Input value={form.email} readOnly className={readonlyInputClass} />
                  </div>
                </div>
                <div className="space-y-1">
                  <Label>Contraseña generada</Label>
                  <div className="relative">
                    <Input
                      type={showPassword ? 'text' : 'password'}
                      value={form.password}
                      readOnly
                      className={readonlyInputClass}
                    />
                    <button
                      type="button"
                      onClick={() => setShowPassword((v) => !v)}
                      className="absolute right-2 top-1/2 -translate-y-1/2 text-gray-500 dark:text-gray-400 hover:text-gray-700 dark:hover:text-gray-200"
                    >
                      {showPassword ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                    </button>
                  </div>
                </div>
              </>
            )}

            {/* Campos editables: al editar, o al crear a quien no está en Gestionate */}
            {(editing || aMano) && (
              <>
                <div className="grid grid-cols-2 gap-3">
                  <div className="space-y-1">
                    <Label>Nombres</Label>
                    <Input id="usuario-nombres" value={form.nombres || ''} readOnly={!!editing?.dni} className={editing?.dni ? readonlyInputClass : ''} onBlur={proponerAcceso} onChange={(e) => setForm((f) => ({ ...f, nombres: e.target.value }))} />
                  </div>
                  <div className="space-y-1">
                    <Label>Apellidos</Label>
                    <Input id="usuario-apellidos" value={form.apellidos || ''} readOnly={!!editing?.dni} className={editing?.dni ? readonlyInputClass : ''} onBlur={proponerAcceso} onChange={(e) => setForm((f) => ({ ...f, apellidos: e.target.value }))} />
                  </div>
                </div>
                <div className="grid grid-cols-2 gap-3">
                  <div className="space-y-1">
                    <Label>Usuario</Label>
                    <Input value={form.username} onChange={(e) => setForm((f) => ({ ...f, username: e.target.value }))} />
                  </div>
                  <div className="space-y-1">
                    <Label>Email</Label>
                    <Input type="email" value={form.email} onChange={(e) => setForm((f) => ({ ...f, email: e.target.value }))} />
                  </div>
                </div>
                <div className="space-y-1">
                  <Label>{editing ? 'Nueva contraseña (opcional)' : 'Contraseña'}</Label>
                  <Input type={editing ? 'password' : 'text'} value={form.password} onChange={(e) => setForm((f) => ({ ...f, password: e.target.value }))} />
                </div>
              </>
            )}

            {/* Área: define qué incidencias ve */}
            {(editing || persona || aMano) && esAdmin && (
              <div className="space-y-1">
                <Label htmlFor="usuario-area">Área</Label>
                <select
                  id="usuario-area"
                  value={form.areaId ?? areas[0]?.id ?? ''}
                  onChange={(e) => setForm((f) => ({ ...f, areaId: Number(e.target.value) }))}
                  className="w-full h-10 text-sm border border-gray-300 dark:border-gray-600 rounded-md px-3 bg-white dark:bg-gray-800 dark:text-gray-200 focus:outline-none focus:ring-2 focus:ring-green-500"
                >
                  {areas.map((a) => <option key={a.id} value={a.id}>{a.nombre}</option>)}
                </select>
                <p className="text-xs text-gray-400 dark:text-gray-500">
                  Solo verá las incidencias de esta área. El rol admin ve todas.
                </p>
              </div>
            )}

            {/* Roles */}
            {(editing || persona || aMano) && (
              <div className="space-y-2">
                <Label>Rol <span className="text-red-500">*</span></Label>
                {editing?.id === miId && (
                  <p className="text-xs text-gray-400 dark:text-gray-500">No puedes cambiar tus propios roles.</p>
                )}
                <div className="space-y-2">
                  {roles.map((r) => {
                    const activo = !!form.roles?.includes(r.nombre);
                    const bloqueado = editing?.id === miId || (!activo && !puedeAsignar(r));
                    return (
                      <label
                        key={r.id}
                        className={`flex gap-3 rounded-lg border px-3 py-2 transition-colors ${
                          activo ? 'border-green-600 bg-green-50 dark:bg-green-900/20' : 'border-gray-300 dark:border-gray-600'
                        } ${bloqueado ? 'opacity-50 cursor-not-allowed' : 'cursor-pointer hover:border-green-500'}`}
                      >
                        <input type="checkbox" checked={activo} disabled={bloqueado} onChange={() => toggleRole(r.nombre)} className="mt-1 accent-green-600" />
                        <span className="min-w-0">
                          <span className="block text-sm font-medium text-gray-800 dark:text-gray-100">{rolVisible([r.nombre])}</span>
                          <span className="block text-xs text-gray-500 dark:text-gray-400">
                            {r.permisos.map((rp: any) => rp.permiso.nombre).sort((a: string, b: string) => ordenModulo(a) - ordenModulo(b)).map(etiquetaModulo).join(' · ') || 'Sin módulos'}
                          </span>
                        </span>
                      </label>
                    );
                  })}
                </div>
              </div>
            )}

            {editing && editing.id !== miId && (
              <label className="flex items-center gap-2 text-sm text-gray-700 dark:text-gray-200 cursor-pointer">
                <input type="checkbox" checked={form.habilitado !== false} onChange={(e) => setForm((f) => ({ ...f, habilitado: e.target.checked }))} className="accent-green-600" />
                Cuenta habilitada
              </label>
            )}

          </div>

          <DialogFooter>
            <Button variant="outline" onClick={() => setOpen(false)}>Cancelar</Button>
            <Button
              onClick={handleSubmit}
              disabled={isSaving || (!editing && !persona && !aMano) || faltanDatos || (aMano && !editing && form.password.length < 6) || !form.roles?.length}
              className="bg-green-600 hover:bg-green-700 disabled:opacity-50"
            >
              {isSaving ? 'Guardando...' : editing ? 'Actualizar' : 'Crear'}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

    </div>
  );
}

const PESTANAS = [
  { id: 'cecom',        label: 'Usuarios de CECOM' },
  { id: 'trabajadores', label: 'App del trabajador' },
  { id: 'vecinos',      label: 'App del vecino' },
] as const;

export default function UsuariosPage() {
  return <Suspense><Pestanas /></Suspense>;
}

/** La pestaña va en la dirección: los avisos pueden llevar directo a una. */
function Pestanas() {
  const router = useRouter();
  const veVecinos = useAuthStore((s) => s.modulosPermitidos.includes('alertas'));
  const pedida = useSearchParams().get('pestana');
  const pestana = pedida === 'trabajadores' || (pedida === 'vecinos' && veVecinos) ? pedida : 'cecom';

  return (
    <div className="h-full flex flex-col gap-3">
      <div role="tablist" className="flex shrink-0 gap-1 border-b border-gray-200 dark:border-gray-700">
        {PESTANAS.filter((p) => p.id !== 'vecinos' || veVecinos).map((p) => (
          <button
            key={p.id}
            role="tab"
            aria-selected={pestana === p.id}
            onClick={() => router.replace(`/usuarios?pestana=${p.id}`)}
            className={`px-4 py-2 text-sm font-semibold border-b-2 -mb-px transition-colors ${
              pestana === p.id
                ? 'border-green-600 text-green-700 dark:text-green-400'
                : 'border-transparent text-gray-500 dark:text-gray-400 hover:text-gray-800 dark:hover:text-gray-200'
            }`}
          >
            {p.label}
          </button>
        ))}
      </div>
      <div className="flex-1 min-h-0 overflow-y-auto">
        {pestana === 'cecom' ? <UsuariosCecom /> : pestana === 'trabajadores' ? <TrabajadoresApp /> : <VecinosApp />}
      </div>
    </div>
  );
}
