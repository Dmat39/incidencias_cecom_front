/** Lo que un rol recibe en Validación general y lo que puede hacer. Los valores son los del servidor (auth/ambito.ts). */
export const RECIBE = [
  { key: 'sos', label: 'Botón SOS' },
  { key: 'emergencia', label: 'Emergencias' },
  { key: 'incidente', label: 'Urgencias' },
  { key: 'otros', label: 'Otros reportes' },
];

export const VECINOS = { key: 'VECINOS', label: 'Vecinos' };
export const OTRAS_AREAS = { key: 'OTRAS', label: 'Otras áreas' };

export const ACCIONES: { key: string; label: string; modulo: 'alertas' | 'incidencias' }[] = [
  { key: 'validar', label: 'Atender y generar código', modulo: 'alertas' },
  { key: 'descartar', label: 'Cerrar sin código', modulo: 'alertas' },
  { key: 'derivar', label: 'Derivar', modulo: 'alertas' },
  { key: 'editar', label: 'Registrar y editar incidencias', modulo: 'incidencias' },
];
/** Un rol nuevo empieza pudiendo todo lo de sus módulos. */
export const TODAS_LAS_ACCIONES = ['validar', 'descartar', 'derivar', 'editar', 'eliminar'];

/** Marcarlas todas es lo mismo que no limitar: así también entra lo que se agregue después. */
export const sinLimite = (elegidas: string[], todas: { key: string }[]) => (todas.every((o) => elegidas.includes(o.key)) ? [] : elegidas);
