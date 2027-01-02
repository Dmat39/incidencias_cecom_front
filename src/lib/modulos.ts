/** Permisos que siguen en la base de datos pero ya no tienen pantalla. */
const MODULOS_RETIRADOS = ['serenos', 'svi'];

export const moduloVigente = (nombre: string) => !MODULOS_RETIRADOS.includes(nombre);

/** Nombre visible de cada módulo y qué permite, en el orden del menú. */
export const MODULOS: { key: string; label: string; detalle: string }[] = [
  { key: 'dashboard',   label: 'Dashboard',          detalle: 'Ver el resumen del día' },
  { key: 'alertas',     label: 'Validación general', detalle: 'Ver lo que llega de la app para validarlo' },
  { key: 'incidencias', label: 'Registro general',   detalle: 'Ver las incidencias de su área' },
  { key: 'mapa',        label: 'Mapa en vivo',       detalle: 'Ver el mapa' },
  { key: 'usuarios',    label: 'Usuarios',           detalle: 'Crear y editar cuentas de su área' },
  { key: 'catalogos',   label: 'Catálogos',          detalle: 'Editar tipos, subtipos y listas' },
  { key: 'reportes',    label: 'Reportes',           detalle: 'Descargar reportes' },
  { key: 'metricas',    label: 'Top vigilantes',     detalle: 'Ver el rendimiento de los operadores' },
  { key: 'auditoria',   label: 'Logs',               detalle: 'Ver quién hizo qué' },
];

export const etiquetaModulo = (nombre: string) => MODULOS.find((m) => m.key === nombre)?.label ?? nombre;

export const ordenModulo = (nombre: string) => {
  const i = MODULOS.findIndex((m) => m.key === nombre);
  return i < 0 ? MODULOS.length : i;
};
