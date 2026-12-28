import {
  ShieldAlert, AlertTriangle, Leaf, VenetianMask, Bandage, CarFront, Flame, Ambulance, UserSearch,
  Wine, Volume2, Glasses, Swords, CircleParking, Dog, ShoppingCart, Construction, Trash2,
  UtilityPole, Droplets, LightbulbOff, HeartHandshake, FileText, CircleHelp, type LucideIcon,
} from 'lucide-react';
import type { CategoriaReporte } from '@/hooks/useReportesApp';

/** Categorías de las dos apps. El trabajador indica la urgencia y el vecino toca el caso en su lista. */
export const CATEGORIAS: Record<CategoriaReporte, {
  label: string;
  descripcion: string;
  icono: LucideIcon;
  color: { borde: string; fondo: string; texto: string; activo: string; chip: string };
}> = {
  emergencia: {
    label: 'Emergencias',
    descripcion: 'Riesgo inmediato para la vida o los bienes',
    icono: ShieldAlert,
    color: {
      borde: 'border-red-200 dark:border-red-900', fondo: 'bg-red-50 dark:bg-red-950/30', texto: 'text-red-600 dark:text-red-400',
      activo: 'ring-2 ring-red-500 border-red-400', chip: 'bg-red-600 border-red-600 text-white',
    },
  },
  incidente: {
    label: 'Urgencias',
    descripcion: 'Requiere atención pronta, sin riesgo para la vida',
    icono: AlertTriangle,
    color: {
      borde: 'border-orange-200 dark:border-orange-900', fondo: 'bg-orange-50 dark:bg-orange-950/30', texto: 'text-orange-600 dark:text-orange-400',
      activo: 'ring-2 ring-orange-500 border-orange-400', chip: 'bg-orange-500 border-orange-500 text-white',
    },
  },
  otros: {
    label: 'Otros reportes',
    descripcion: 'Problemas de la vía pública y servicios',
    icono: Leaf,
    color: {
      borde: 'border-green-200 dark:border-green-900', fondo: 'bg-green-50 dark:bg-green-950/30', texto: 'text-green-700 dark:text-green-400',
      activo: 'ring-2 ring-green-600 border-green-500', chip: 'bg-green-600 border-green-600 text-white',
    },
  },
};

export const ORDEN_CATEGORIAS: CategoriaReporte[] = ['emergencia', 'incidente', 'otros'];

/** Nombre corto por inicio del subtipo oficial, que es el texto que envía la app. */
const SUBTIPOS: [inicio: string, label: string, icono: LucideIcon][] = [
  ['Presunto robo a personas', 'Robo', VenetianMask],
  ['Presuntas lesiones', 'Agresión con heridos', Bandage],
  ['Presunto choque', 'Accidente de tránsito', CarFront],
  ['Incendios', 'Incendio', Flame],
  ['Rescate y auxilio', 'Rescate de personas', Ambulance],
  ['Personas extraviadas', 'Persona desaparecida', UserSearch],
  ['Presunto consumo de alcohol', 'Consumo de alcohol o drogas', Wine],
  ['Ruidos molestos', 'Ruidos molestos', Volume2],
  ['Presuntas personas en actitud', 'Persona sospechosa', Glasses],
  ['Presuntas peleas', 'Pelea callejera', Swords],
  ['Presunta mordedura', 'Animal agresivo', Dog],
  ['Caída de postes', 'Poste, cable o árbol caído', UtilityPole],
  ['Comercio en vía pública', 'Comercio ambulatorio', ShoppingCart],
  ['Obstrucción de calzada', 'Vereda o pista obstruida', Construction],
  ['Vehículos estacionados', 'Vehículo mal estacionado', CircleParking],
  ['Arrojo de basura', 'Basura o quema de basura', Trash2],
  ['Aniegos', 'Aniego o desagüe', Droplets],
  ['Parques y calles sin', 'Parque o calle sin luz', LightbulbOff],
  ['Apoyo al vecino', 'Apoyo al vecino', HeartHandshake],
  ['Por definir', 'Sin clasificar', CircleHelp],
];

/** Las áreas sin tipos no clasifican: su caso se nombra por el área. */
export const infoReporte = (r: { subtipo: string; esPersonal: boolean; area?: string | null }) => {
  const info = infoSubtipo(r.subtipo);
  return r.esPersonal && r.area && normalizar(r.subtipo) === 'POR DEFINIR' ? { ...info, label: `Reporte de ${r.area}` } : info;
};

const normalizar = (s: string) =>
  s.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toUpperCase().replace(/[^A-Z0-9]+/g, ' ').trim();

export function infoSubtipo(subtipo: string): { label: string; icono: LucideIcon } {
  const clave = normalizar(subtipo);
  const s = SUBTIPOS.find(([inicio]) => clave.startsWith(normalizar(inicio)));
  if (s) return { label: s[1], icono: s[2] };
  // El personal elige del catálogo oficial, que está en mayúsculas
  const texto = subtipo.replace(/\s+/g, ' ').trim().toLowerCase();
  return { label: texto.charAt(0).toUpperCase() + texto.slice(1), icono: FileText };
}
