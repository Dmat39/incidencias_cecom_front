// ─── AUTH ─────────────────────────────────────────────────────────────────────

export interface LoginDto {
  username: string;
  password: string;
}

export interface AuthTokens {
  accessToken: string;
  refreshToken: string;
}

export interface UsuarioAuth {
  id: number;
  username: string;
  email: string;
  nombres?: string;
  apellidos?: string;
  roles: string[];
}

export interface AuthState {
  user: UsuarioAuth | null;
  accessToken: string | null;
  refreshToken: string | null;
}

// ─── CATÁLOGOS BASE ───────────────────────────────────────────────────────────

export interface CatalogoBase {
  id: number;
  descripcion?: string;
  habilitado?: boolean;
  createdAt?: string;
  updatedAt?: string;
}

export interface Unidad extends CatalogoBase {
  descripcion?: string;
}

export interface TipoCaso extends CatalogoBase {
  codigo?: string;
  unidadId?: number;
  unidad?: Unidad;
}

export interface SubTipoCaso extends CatalogoBase {
  codigo?: string;
  urgencia?: string;
  tipoCasoId?: number;
  tipoCaso?: TipoCaso;
}

export interface TipoReportante extends CatalogoBase {}

export interface Severidad extends CatalogoBase {}

export interface EstadoIncidencia extends CatalogoBase {}

export interface EstadoProceso extends CatalogoBase {}

export interface CargoSereno extends CatalogoBase {}

export interface MedioReporte extends CatalogoBase {
  codigo?: string;
  numeracion?: number;
}

export interface Operador extends CatalogoBase {
  medioId?: number;
  medio?: MedioReporte;
}

export interface Jurisdiccion {
  id: number;
  nombre?: string | null;
  codigo?: string | null;
  habilitado?: boolean;
}

export interface GeneroAgresor extends CatalogoBase {}
export interface GeneroVictima extends CatalogoBase {}
export interface SeveridadProceso extends CatalogoBase {}

// ─── SERENO ───────────────────────────────────────────────────────────────────

export interface Sereno {
  id: number;
  dni?: string;
  nombres?: string;
  apellidoPaterno?: string;
  apellidoMaterno?: string;
  habilitado?: boolean;
  cargoSerenoId?: number;
  cargoSereno?: CargoSereno;
  createdAt?: string;
  updatedAt?: string;
}

export interface CreateSerenoDto {
  dni?: string;
  nombres?: string;
  apellidoPaterno?: string;
  apellidoMaterno?: string;
  habilitado?: boolean;
  cargoSerenoId?: number;
}

// ─── USUARIO ──────────────────────────────────────────────────────────────────

export interface Area {
  id: number;
  codigo: string;
  nombre: string;
  /** Clasifica con tipo y subtipo */
  usaTipos: boolean;
  /** Unidad con la que se registran sus incidencias */
  unidadId?: number | null;
}

export interface Usuario {
  id: number;
  areaId?: number;
  area?: Area;
  username?: string;
  email?: string;
  nombres?: string;
  apellidos?: string;
  habilitado?: boolean;
  /** Sin DNI: cuenta anterior a Gestionate, falta vincularla */
  dni?: string | null;
  /** Gerentes y subgerentes que no están en Gestionate: entran sin DNI */
  cargoAutoridad?: string | null;
  /** Persona nueva que aún no está en Gestionate: entra mientras se vincula */
  dniPendiente?: string | null;
  personal?: { estado: string; cargo: string; subgerencia: string } | null;
  roles?: { rol: { id: number; nombre: string } }[];
  enLinea?: boolean;
  ultimoIngreso?: string | null;
  createdAt?: string;
}

export interface CreateUsuarioDto {
  dni?: string;
  cargoAutoridad?: string | null;
  dniPendiente?: string;
  username: string;
  email: string;
  password: string;
  nombres?: string;
  apellidos?: string;
  areaId?: number;
  habilitado?: boolean;
  roles?: string[];
}

// ─── EVIDENCIA ────────────────────────────────────────────────────────────────

export interface Evidencia {
  id: number;
  nombreArchivo?: string;
  rutaArchivo?: string;
  fechaHoraRegistro?: string;
  incidenciaId: number;
  usuarioId?: number;
}

// ─── INCIDENCIA ───────────────────────────────────────────────────────────────

/** Motos de los motorizados (Hermes): NUEVAS = donadas por la Municipalidad de Lima */
export type TipoMotos = 'ANTIGUAS' | 'NUEVAS' | 'AMBAS';

export interface Incidencia {
  areaId: number;
  id: number;
  codigoIncidencia?: string;
  // Clasificación
  unidadId?: number;
  unidad?: Unidad;
  tipoCasoId?: number;
  tipoCaso?: TipoCaso;
  subTipoCasoId?: number;
  subTipoCaso?: SubTipoCaso;
  // Reportante
  tipoReportanteId?: number;
  tipoReportante?: TipoReportante;
  nombreReportante?: string;
  telefonoReportante?: string;
  // Ubicación
  direccion?: string;
  latitud?: number | string;
  longitud?: number | string;
  // Descripción
  descripcion?: string;
  // Apoyo recibido (null = registrada antes de existir estos campos)
  apoyoConvenio?: boolean | null;
  participacionMotorizados?: boolean | null;
  tipoMotos?: TipoMotos | null;
  // Temporalidad
  registradoEn?: string;
  ocurridoEn?: string;
  atendidoEn?: string;
  // Clasificación adicional
  severidadId?: number;
  severidad?: Severidad;
  jurisdiccionId?: number;
  jurisdiccion?: Jurisdiccion;
  // Estado
  situacionId?: number;
  situacion?: EstadoIncidencia;
  // Canal
  medioId?: number;
  medio?: MedioReporte;
  operadorId?: number;
  operador?: Operador;
  usuarioId?: number;
  usuario?: Usuario;
  // Atención
  descripcionIntervencion?: string;
  nombreAgraviado?: string;
  telefonoAgraviado?: string;
  // Proceso
  estadoProcesoId?: number;
  estadoProceso?: EstadoProceso;
  generoAgresorId?: number;
  generoAgresor?: GeneroAgresor;
  generoVictimaId?: number;
  generoVictima?: GeneroVictima;
  severidadProcesoId?: number;
  severidadProceso?: SeveridadProceso;
  // Relaciones
  serenos?: { sereno: Sereno }[];
  evidencias?: Evidencia[];
  createdAt?: string;
  updatedAt?: string;
}

export interface CreateIncidenciaDto {
  unidadId?: number;
  tipoCasoId?: number;
  subTipoCasoId?: number;
  tipoReportanteId?: number;
  nombreReportante?: string;
  telefonoReportante?: string;
  reportanteFuente?: 'GESTIONATE' | 'LOCAL' | 'MANUAL';
  direccion?: string;
  latitud?: number;
  longitud?: number;
  descripcion?: string;
  ocurridoEn?: string;
  severidadId?: number;
  jurisdiccionId?: number;
  situacionId?: number;
  medioId?: number;
  operadorId?: number;
  apoyoConvenio?: boolean;
  participacionMotorizados?: boolean;
  tipoMotos?: TipoMotos;
}

export interface UpdateAtencionDto {
  descripcionIntervencion?: string;
  nombreAgraviado?: string;
  telefonoAgraviado?: string;
  estadoProcesoId?: number;
  generoAgresorId?: number;
  generoVictimaId?: number;
  severidadProcesoId?: number;
  situacionId?: number;
  severidadId?: number;
  medioId?: number;
  operadorId?: number;
  atendidoEn?: string;
}

export interface FilterIncidenciaDto {
  search?: string;
  fechaInicio?: string;
  fechaFin?: string;
  situacionId?: number;
  areaId?: number;
  unidadId?: number;
  jurisdiccionId?: number;
  severidadId?: number;
  medioId?: number;
  tipoCasoId?: number;
  subTipoCasoId?: number;
  page?: number;
  limit?: number;
}

// ─── PAGINATION ───────────────────────────────────────────────────────────────

export interface PaginatedResponse<T> {
  data: T[];
  meta: {
    total: number;
    page: number;
    limit: number;
    totalPages: number;
  };
}

export interface ApiResponse<T> {
  data: T;
  message: string;
  statusCode: number;
}
