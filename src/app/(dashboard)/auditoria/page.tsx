'use client';

import { Fragment, useState, useEffect } from 'react';
import { useQuery } from '@tanstack/react-query';
import api from '@/lib/api';
import { Input } from '@/components/ui/input';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table';
import {
  Search, ChevronDown,
  ChevronLeft, ChevronRight, ChevronsLeft, ChevronsRight,
} from 'lucide-react';
import { formatDate } from '@/lib/date';
import { cn } from '@/lib/utils';
import BarraHerramientas from '@/components/layout/BarraHerramientas';

interface AuditoriaEntry {
  id: number;
  modulo: string;
  accion: string;
  usuarioAfectado: string;
  realizadoPor: string;
  detalles?: Record<string, unknown>;
  createdAt: string;
}

type Cambios = Record<string, { antes: unknown; despues: unknown }>;

const PAGE_SIZES = [10, 20, 50, 100];

const VERDE = 'bg-green-100 dark:bg-green-900/30 text-green-700 dark:text-green-400';
const AZUL  = 'bg-blue-100 dark:bg-blue-900/30 text-blue-700 dark:text-blue-400';
const ROJO  = 'bg-red-100 dark:bg-red-900/30 text-red-700 dark:text-red-400';
const AMBAR = 'bg-amber-100 dark:bg-amber-900/30 text-amber-700 dark:text-amber-400';
const GRIS  = 'bg-gray-100 dark:bg-gray-700/50 text-gray-700 dark:text-gray-300';

const ACCIONES: Record<string, { label: string; badge: string }> = {
  CREAR:          { label: 'Crear',            badge: VERDE },
  EDITAR:         { label: 'Editar',           badge: AZUL },
  ELIMINAR:       { label: 'Eliminar',         badge: ROJO },
  CAMBIAR_ESTADO: { label: 'Cambiar estado',   badge: AZUL },
  ASIGNAR:        { label: 'Asignar',          badge: AZUL },
  LOGIN:          { label: 'Inicio de sesión', badge: GRIS },
  LOGIN_FALLIDO:  { label: 'Login fallido',    badge: AMBAR },
  LOGOUT:         { label: 'Cierre de sesión', badge: GRIS },
  INGRESO_SVI:    { label: 'Ingreso al SVI',   badge: GRIS },
  // Validación de pre-incidencias (SVI)
  SELECCIONAR:         { label: 'Tomar (SVI)',                 badge: AMBAR },
  CANCELAR:            { label: 'Devolver (SVI)',              badge: GRIS },
  LIBERAR_DESCONEXION: { label: 'Liberada por desconexión',    badge: AMBAR },
  LIBERAR_REINICIO:    { label: 'Liberada por reinicio',       badge: AMBAR },
  APROBAR:             { label: 'Aprobar (SVI)',               badge: VERDE },
  ERROR_APROBAR:       { label: 'Error al aprobar (SVI)',      badge: ROJO },
  RECHAZAR:            { label: 'Rechazar (SVI)',              badge: ROJO },
  EXPORTAR:       { label: 'Exportar',         badge: GRIS },
  BLOQUEAR:       { label: 'Bloquear',         badge: ROJO },
  DESBLOQUEAR:    { label: 'Desbloquear',      badge: VERDE },
  RESTABLECER_CLAVE: { label: 'Restablecer clave', badge: VERDE },
  CERRAR_SESION:  { label: 'Cerrar sesión de la app', badge: AMBAR },
  QUITAR_ACCESO:  { label: 'Quitar acceso a la app', badge: ROJO },
  DERIVAR:         { label: 'Derivar caso', badge: VERDE },
  ABRIR_CASO:      { label: 'Abrir caso', badge: GRIS },
  CORREGIR_TEXTO:  { label: 'Corregir texto', badge: AMBAR },
  PEDIR_CORREO:    { label: 'Pidió cambiar correo', badge: AMBAR },
  APROBAR_CORREO:  { label: 'Aprobar correo nuevo', badge: VERDE },
  RECHAZAR_CORREO: { label: 'Rechazar correo nuevo', badge: ROJO },
  GENERAR_CODIGO: { label: 'Código para la app', badge: VERDE },
  SINCRONIZAR:    { label: 'Sincronizar',      badge: GRIS },
};

const MODULOS_FILTRO = [
  { key: '',                label: 'Todos'           },
  { key: 'Sesión',          label: 'Sesión'          },
  { key: 'Validación general', label: 'Validación general' },
  { key: 'Incidencias',     label: 'Registro general' },
  { key: 'SVI',             label: 'SVI'             },
  { key: 'Botón de pánico', label: 'Botón de pánico' },
  { key: 'Usuarios',        label: 'Usuarios'        },
  { key: 'Roles',           label: 'Roles'           },
  { key: 'Personal',        label: 'Personal'        },
  { key: 'Serenos',         label: 'Serenos'         },
  { key: 'Catálogos',       label: 'Catálogos'       },
  { key: 'Evidencias',      label: 'Evidencias'      },
  { key: 'Reportes',        label: 'Reportes'        },
];

// Nombres legibles de los campos que se guardan en "cambios" y "datos"
const CAMPOS: Record<string, string> = {
  codigoIncidencia: 'Código', unidadId: 'Unidad', tipoCasoId: 'Tipo de caso',
  subTipoCasoId: 'Subtipo', tipoReportanteId: 'Tipo de reportante',
  nombreReportante: 'Reportante', telefonoReportante: 'Teléfono', direccion: 'Dirección',
  latitud: 'Latitud', longitud: 'Longitud', descripcion: 'Descripción',
  descripcionIntervencion: 'Intervención', ocurridoEn: 'Ocurrido', registradoEn: 'Registrado',
  atendidoEn: 'Atendido', doneAt: 'Ocurrido', severidadId: 'Severidad',
  jurisdiccionId: 'Jurisdicción', situacionId: 'Situación', medioId: 'Medio',
  operadorId: 'Operador', usuarioId: 'Registrado por', estadoProcesoId: 'Estado del proceso',
  generoAgresorId: 'Género agresor', generoVictimaId: 'Género víctima',
  severidadProcesoId: 'Severidad del proceso', nombreAgraviado: 'Agraviado',
  telefonoAgraviado: 'Teléfono agraviado', habilitado: 'Habilitado', roles: 'Roles',
  permisos: 'Permisos', jurisdicciones: 'Jurisdicciones', serenos: 'Serenos',
  nombres: 'Nombres', apellidos: 'Apellidos', username: 'Usuario', email: 'Correo', correo: 'Correo',
  correoActual: 'Correo actual', correoPedido: 'Correo pedido',
  apoyoConvenio: 'Apoyo de convenio', participacionMotorizados: 'Motorizados',
  tipoMotos: 'Tipo de motos', cargoSerenoId: 'Cargo', cargoAutoridad: 'Cargo de autoridad', dniPendiente: 'DNI por vincular', estado: 'Estado', motivo: 'Motivo',
  ip: 'IP', ruta: 'Ruta', id: 'ID', origen: 'Origen', preincidenciaId: 'Pre-incidencia',
  reporte: 'Reporte', reportante: 'Reportante', dni: 'DNI', tipo: 'Tipo',
  rol: 'Rol', error: 'Error', estado_anterior: 'Estado anterior',
  nombre_reportante: 'Sereno', sereno_id: 'ID sereno', token_sub: 'ID de sesión del sereno',
};

// Por qué se devolvió una pre-incidencia en el SVI
const ORIGENES: Record<string, string> = {
  cerro_detalle:    'Cerró el detalle',
  cerro_formulario: 'Cerró el formulario',
  cerro_pagina:     'Cerró o recargó la página',
};

const ISO = /^\d{4}-\d{2}-\d{2}T/;

function valor(v: unknown): string {
  if (v === null || v === undefined || v === '') return '—';
  if (Array.isArray(v)) return v.length ? v.join(', ') : '(ninguno)';
  if (typeof v === 'boolean') return v ? 'Sí' : 'No';
  if (typeof v === 'string' && ISO.test(v)) return formatDate(v, 'dd/MM/yyyy HH:mm');
  if (typeof v === 'object') return JSON.stringify(v);
  return String(v);
}

const campo = (k: string) => CAMPOS[k] ?? k;

/** Resumen de una línea; el detalle completo se ve al expandir la fila. */
function formatDetalles(entry: AuditoriaEntry): string {
  const d = entry.detalles as Record<string, any> | undefined;
  if (!d) return '—';
  if (d.cambios) {
    return Object.entries(d.cambios as Cambios)
      .map(([k, x]) => `${campo(k)}: ${valor(x.antes)} → ${valor(x.despues)}`)
      .join(' · ') || 'Sin cambios';
  }
  if (d.motivo) return `Motivo: ${d.motivo}`;
  if (d.error) return `Error: ${d.error}`;
  if (d.origen && ORIGENES[d.origen]) return ORIGENES[d.origen];
  if (d.origen === 'SVI' && d.reportante) return `Sereno: ${d.reportante}`;
  if (d.origen === 'SVI' && d.nombre_reportante) return `Sereno: ${d.nombre_reportante}`;
  if (d.eliminado) return 'Ver datos eliminados';
  if (d.datos) {
    return Object.entries(d.datos as Record<string, unknown>)
      .slice(0, 4).map(([k, v]) => `${campo(k)}: ${valor(v)}`).join(' · ');
  }
  if (d.ip && !d.codigoIncidencia) return `IP ${d.ip}`;

  // Registros anteriores a este formato
  const parts: string[] = [];
  if (d.codigoIncidencia) parts.push(`Cód: ${d.codigoIncidencia}`);
  if (d.direccion)        parts.push(`Dir: ${d.direccion}`);
  if (d.id && !d.codigoIncidencia) parts.push(`ID: ${d.id}`);
  if (d.username)         parts.push(`Usuario: ${d.username}`);
  if (d.nombres)          parts.push(`Nombre: ${d.nombres} ${d.apellidos ?? ''}`);
  if (d.nombre)           parts.push(String(d.nombre));
  if (d.descripcion && !d.codigoIncidencia) parts.push(String(d.descripcion).slice(0, 60));

  return parts.length ? parts.join(' · ') : JSON.stringify(d).slice(0, 120);
}

function DetalleCompleto({ entry }: { entry: AuditoriaEntry }) {
  const d = (entry.detalles ?? {}) as Record<string, any>;
  const cambios = d.cambios as Cambios | undefined;
  const datos = (d.datos ?? d.eliminado) as Record<string, unknown> | undefined;
  const extras = Object.entries(d).filter(([k]) => !['cambios', 'datos', 'eliminado'].includes(k));
  return (
    <div className="space-y-3 text-xs">
      {cambios && Object.keys(cambios).length > 0 && (
        <table className="w-full max-w-3xl">
          <thead>
            <tr className="text-left text-gray-500">
              <th className="pr-4 pb-1 font-medium">Campo</th>
              <th className="pr-4 pb-1 font-medium">Antes</th>
              <th className="pb-1 font-medium">Después</th>
            </tr>
          </thead>
          <tbody>
            {Object.entries(cambios).map(([k, c]) => (
              <tr key={k} className="align-top">
                <td className="pr-4 py-0.5 font-medium text-gray-700 dark:text-gray-200">{campo(k)}</td>
                <td className="pr-4 py-0.5 text-red-600 dark:text-red-400 break-words">{valor(c.antes)}</td>
                <td className="py-0.5 text-green-700 dark:text-green-400 break-words">{valor(c.despues)}</td>
              </tr>
            ))}
          </tbody>
        </table>
      )}
      {datos && (
        <div>
          <p className="font-medium text-gray-600 dark:text-gray-300 mb-1">
            {d.eliminado ? 'Datos eliminados' : 'Datos registrados'}
          </p>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-x-6 gap-y-0.5 max-w-3xl">
            {Object.entries(datos).map(([k, v]) => (
              <p key={k}>
                <span className="text-gray-500">{campo(k)}:</span>{' '}
                <span className="text-gray-800 dark:text-gray-100 break-words">{valor(v)}</span>
              </p>
            ))}
          </div>
        </div>
      )}
      {extras.length > 0 && (
        <p className="text-gray-500 break-words">
          {extras
            .map(([k, v]) => `${campo(k)}: ${k === 'origen' ? (ORIGENES[String(v)] ?? valor(v)) : valor(v)}`)
            .join(' · ')}
        </p>
      )}
    </div>
  );
}

export default function AuditoriaPage() {
  const [page, setPage]     = useState(1);
  const [limit, setLimit]   = useState(20);
  const [search, setSearch] = useState('');
  const [debounced, setDebounced] = useState('');
  const [modulo, setModulo] = useState('');
  const [accion, setAccion] = useState('');
  const [desde, setDesde]   = useState('');
  const [hasta, setHasta]   = useState('');
  const [abierta, setAbierta] = useState<number | null>(null);

  useEffect(() => {
    const t = setTimeout(() => { setDebounced(search); setPage(1); }, 300);
    return () => clearTimeout(t);
  }, [search]);

  // Reset page when filters change
  useEffect(() => { setPage(1); }, [modulo, accion, desde, hasta]);

  const { data, isLoading } = useQuery({
    queryKey: ['auditoria', page, limit, modulo, debounced, accion, desde, hasta],
    queryFn: async () => {
      const params: Record<string, string> = { page: String(page), limit: String(limit) };
      if (modulo)    params.modulo = modulo;
      if (debounced) params.search = debounced;
      if (accion)    params.accion = accion;
      if (desde)     params.desde = desde;
      if (hasta)     params.hasta = hasta;
      const { data } = await api.get('/auditoria/usuarios', { params });
      return data;
    },
  });

  const entries: AuditoriaEntry[] = data?.data?.data ?? [];
  const meta       = data?.data?.meta;
  const total      = meta?.total      ?? 0;
  const totalPages = meta?.totalPages ?? 1;
  const startRow   = total === 0 ? 0 : (page - 1) * limit + 1;
  const endRow     = Math.min(page * limit, total);
  const hayFiltros = !!(search || modulo || accion || desde || hasta);

  return (
    <div className="h-full flex flex-col gap-3">

      {/* Barra: búsqueda, acción, fechas y módulo */}
      <BarraHerramientas>
        {/* Búsqueda */}
        <div className="relative flex-1 min-w-[200px] max-w-xs">
          <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-gray-400" />
          <Input
            placeholder="Buscar código, usuario..."
            className="pl-9 h-9 text-sm"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
          />
        </div>

        {/* Acción y fechas */}
        <div className="flex items-center gap-2 flex-wrap">
          <select
            value={accion}
            onChange={(e) => setAccion(e.target.value)}
            className="h-9 text-sm border border-gray-300 dark:border-gray-600 rounded-md px-2 bg-white dark:bg-gray-800 dark:text-gray-300 focus:outline-none"
          >
            <option value="">Todas las acciones</option>
            {Object.entries(ACCIONES).map(([k, a]) => <option key={k} value={k}>{a.label}</option>)}
          </select>
          <Input type="date" value={desde} onChange={(e) => setDesde(e.target.value)} className="h-9 w-36 text-sm" title="Desde" />
          <Input type="date" value={hasta} onChange={(e) => setHasta(e.target.value)} className="h-9 w-36 text-sm" title="Hasta" />
        </div>

        <p className="ml-auto text-xs text-gray-500 dark:text-gray-400">Haz clic en un registro para ver qué cambió.</p>

      {/* Módulo */}
      <div className="w-full flex items-center gap-1 flex-wrap">
        {MODULOS_FILTRO.map((m) => (
          <button
            key={m.key}
            onClick={() => setModulo(m.key)}
            className={cn(
              'text-xs px-3 py-1.5 rounded-full border font-medium transition-colors',
              modulo === m.key
                ? 'bg-green-600 text-white border-green-600'
                : 'bg-white dark:bg-gray-800 text-gray-600 dark:text-gray-300 border-gray-300 dark:border-gray-600 hover:border-green-400'
            )}
          >
            {m.label}
          </button>
        ))}
      </div>
      </BarraHerramientas>

      {/* Tabla */}
      <div className="flex-1 min-h-0 border border-gray-200 dark:border-gray-700 rounded-lg shadow-sm flex flex-col dark:bg-gray-900">
        <div className="flex-1 min-h-0 flex flex-col overflow-x-auto rounded-t-lg">
          <div className="flex-1 min-h-0 overflow-y-auto min-w-[800px]">
            <Table>
              <TableHeader className="sticky top-0 z-10">
                <TableRow className="bg-green-600 hover:bg-green-600">
                  {[
                    { label: 'Fecha',            cls: 'min-w-[160px]' },
                    { label: 'Módulo',            cls: 'min-w-[120px]' },
                    { label: 'Acción',            cls: 'min-w-[110px]' },
                    { label: 'Recurso afectado',  cls: 'min-w-[140px]' },
                    { label: 'Realizado por',     cls: 'min-w-[140px]' },
                    { label: 'Detalles',          cls: 'min-w-[260px]' },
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
                      {[1,2,3,4,5,6].map((j) => (
                        <TableCell key={j}><div className="h-4 bg-gray-200 dark:bg-gray-700 rounded animate-pulse" /></TableCell>
                      ))}
                    </TableRow>
                  ))
                ) : entries.length === 0 ? (
                  <TableRow>
                    <TableCell colSpan={6} className="text-center py-12 text-gray-400 text-sm">
                      {hayFiltros ? 'No hay resultados para los filtros aplicados.' : 'Sin registros en los logs.'}
                    </TableCell>
                  </TableRow>
                ) : (
                  entries.map((entry, idx) => (
                    <Fragment key={entry.id}>
                      <TableRow
                        onClick={() => setAbierta(abierta === entry.id ? null : entry.id)}
                        className={`cursor-pointer transition-colors hover:bg-green-50 dark:hover:bg-green-900/15 ${idx % 2 === 0 ? 'bg-white dark:bg-gray-900' : 'bg-gray-50/60 dark:bg-gray-800/40'}`}
                      >
                        <TableCell className="py-2.5 text-xs text-gray-500 dark:text-gray-400 whitespace-nowrap">
                          <ChevronDown className={cn('inline h-3.5 w-3.5 mr-1 transition-transform', abierta === entry.id && 'rotate-180')} />
                          {formatDate(entry.createdAt, 'dd/MM/yyyy HH:mm:ss')}
                        </TableCell>
                        <TableCell className="py-2.5">
                          <span className="text-xs px-2 py-0.5 rounded-full bg-gray-100 dark:bg-gray-700/50 text-gray-700 dark:text-gray-300 font-medium">
                            {entry.modulo}
                          </span>
                        </TableCell>
                        <TableCell className="py-2.5">
                          <span className={`text-xs px-2 py-0.5 rounded-full font-semibold whitespace-nowrap ${ACCIONES[entry.accion]?.badge ?? GRIS}`}>
                            {ACCIONES[entry.accion]?.label ?? entry.accion}
                          </span>
                        </TableCell>
                        <TableCell className="py-2.5 text-sm font-medium text-gray-800 dark:text-gray-100 max-w-[140px] truncate" title={entry.usuarioAfectado || ''}>
                          {entry.usuarioAfectado || '—'}
                        </TableCell>
                        <TableCell className="py-2.5">
                          <span className="text-sm font-semibold text-green-700 dark:text-green-400">
                            {entry.realizadoPor}
                          </span>
                        </TableCell>
                        <TableCell className="py-2.5 text-xs text-gray-500 dark:text-gray-400 max-w-[260px] truncate">
                          {formatDetalles(entry)}
                        </TableCell>
                      </TableRow>
                      {abierta === entry.id && (
                        <TableRow className="bg-gray-50 dark:bg-gray-800/60 hover:bg-gray-50 dark:hover:bg-gray-800/60">
                          <TableCell colSpan={6} className="py-3 px-6">
                            <DetalleCompleto entry={entry} />
                          </TableCell>
                        </TableRow>
                      )}
                    </Fragment>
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
    </div>
  );
}
