'use client';

import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { cn } from '@/lib/utils';
import { useAuthStore } from '@/store/authStore';
import { useSviAuthStore } from '@/store/sviAuthStore';
import { useUiStore } from '@/store/uiStore';
import { iniciales, nombreVisible, rolVisible } from '@/lib/usuario';
import {
  LayoutDashboard,
  AlertTriangle,
  Map,
  Shield,
  Users,
  BookOpen,
  FileBarChart,
  MonitorPlay,
  History,
  ChevronDown,
  LogOut,
  BarChart2,
  Smartphone,
  Users2,
  MapPin,
  ShieldCheck,
  ScrollText,
  PanelLeftClose,
  PanelLeftOpen,
} from 'lucide-react';
import Image from 'next/image';
import { useState } from 'react';

const navItems = [
  { href: '/dashboard',   label: 'Panel general', icon: LayoutDashboard, modulo: 'dashboard' },
  { href: '/incidencias', label: 'Registro general', icon: AlertTriangle,   modulo: 'incidencias' },
  { href: '/mapa',        label: 'Mapa en vivo',  icon: Map,             modulo: 'mapa' },
  // OCULTO-TEMPORAL: { href: '/serenos',     label: 'Serenos',       icon: Shield,          modulo: 'serenos' },
  { href: '/usuarios',    label: 'Usuarios',      icon: Users,           modulo: 'usuarios' },
  { href: '/roles',       label: 'Roles',         icon: ShieldCheck,     modulo: 'usuarios' },
  { href: '/catalogos',   label: 'Catálogos',     icon: BookOpen,        modulo: 'catalogos' },
  { href: '/reportes',    label: 'Reportes',      icon: FileBarChart,    modulo: 'reportes' },
  { href: '/metricas',    label: 'Métricas',      icon: BarChart2,       modulo: 'metricas' },
];

// Al final del menú, separado: solo lo ven los administradores del sistema
const adminItems = [
  { href: '/auditoria',   label: 'Logs',          icon: ScrollText,      modulo: 'auditoria' },
];

const sviSubItems = [
  { href: '/svi/incidencias', label: 'Incidencias', icon: MonitorPlay },
  { href: '/svi/historial',   label: 'Historial',   icon: History },
];

const alertasSubItems = [
  { href: '/alertas-sjl',      label: 'Incidencias App', icon: Smartphone },
  { href: '/vecinos-app',      label: 'Vecinos',         icon: Users2 },
  { href: '/alertas-sjl/mapa', label: 'Mapa alertas',    icon: MapPin },
];

// Logo SJL recortado: 96 px de alto
const SJL_ANCHO = 230;

const itemBase = 'flex items-center gap-3 rounded-md text-sm font-medium transition-colors';
const itemActivo = 'bg-green-50 dark:bg-green-900/25 text-green-700 dark:text-green-400 font-semibold';
const itemInactivo = 'text-gray-600 dark:text-gray-400 hover:bg-gray-50 dark:hover:bg-gray-800 hover:text-gray-900 dark:hover:text-gray-100';

export default function Sidebar() {
  const pathname = usePathname();
  const { user, logout, modulosPermitidos } = useAuthStore();
  const { isAuthenticated: sviAuth, logout: sviLogout } = useSviAuthStore();
  const { sidebarContraido: contraido, toggleSidebar, setSidebarContraido } = useUiStore();
  const [sviOpen, setSviOpen] = useState(() => pathname.startsWith('/svi'));
  const [alertasOpen, setAlertasOpen] = useState(() => pathname.startsWith('/alertas-sjl') || pathname.startsWith('/vecinos-app'));

  const sviActive = pathname.startsWith('/svi');
  const alertasActive = pathname.startsWith('/alertas-sjl') || pathname.startsWith('/vecinos-app');

  // Con el menú contraído, abrir un grupo también expande el menú
  const abrirGrupo = (set: (fn: (v: boolean) => boolean) => void) => {
    if (contraido) {
      setSidebarContraido(false);
      set(() => true);
    } else {
      set((v) => !v);
    }
  };

  const renderItem = (item: (typeof navItems)[number]) => {
    if (!modulosPermitidos.includes(item.modulo)) return null;
    const Icon = item.icon;
    const isActive = pathname === item.href || (item.href !== '/dashboard' && pathname.startsWith(item.href));
    return (
      <Link
        key={item.href}
        href={item.href}
        title={contraido ? item.label : undefined}
        className={cn(itemBase, contraido ? 'justify-center py-2.5' : 'px-3 py-2.5', isActive ? itemActivo : itemInactivo)}
      >
        <Icon className={cn('h-5 w-5 shrink-0', isActive ? 'text-green-600 dark:text-green-400' : 'text-gray-400 dark:text-gray-500')} />
        {!contraido && item.label}
      </Link>
    );
  };

  return (
    <aside
      className={cn(
        'h-screen bg-white dark:bg-gray-900 border-r border-gray-200 dark:border-gray-700/60 flex flex-col shrink-0 transition-[width] duration-200',
        contraido ? 'w-[68px]' : 'w-60',
      )}
    >
      {/* Marca: expandido → Gestión de Incidencias; contraído → SJL */}
      <div className={cn(
        'h-[73px] border-b border-gray-200 dark:border-gray-700/60 flex items-center',
        contraido ? 'justify-center px-2' : 'px-4',
      )}>
        {contraido ? (
          <Image src="/marca/sjl.png" alt="Municipalidad de San Juan de Lurigancho" width={SJL_ANCHO} height={96}
            className="h-5 w-auto shrink-0" priority />
        ) : (
          <div className="h-12">
            <Image src="/marca/incidencias-claro.png" alt="Gestión de Incidencias" width={451} height={128}
              className="h-full w-auto dark:hidden" priority />
            <Image src="/marca/incidencias-oscuro.png" alt="Gestión de Incidencias" width={451} height={128}
              className="hidden h-full w-auto dark:block" priority />
          </div>
        )}
      </div>

      {/* Navegación */}
      <nav className={cn('flex-1 min-h-0 py-4 space-y-1 overflow-y-auto', contraido ? 'px-2' : 'px-3')}>
        {navItems.map((item) => renderItem(item))}

        {/* ── Alertas SJL (desplegable) ── */}
        {modulosPermitidos.includes('alertas') && (
          <div>
            <button
              onClick={() => abrirGrupo(setAlertasOpen)}
              title={contraido ? 'Alertas SJL' : undefined}
              className={cn('w-full', itemBase, contraido ? 'justify-center py-2.5' : 'px-3 py-2.5', alertasActive ? itemActivo : itemInactivo)}
            >
              <Smartphone className={cn('h-5 w-5 shrink-0', alertasActive ? 'text-green-600 dark:text-green-400' : 'text-gray-400 dark:text-gray-500')} />
              {!contraido && (
                <>
                  <span className="flex-1 text-left">Alertas SJL</span>
                  <ChevronDown className={cn('h-4 w-4 text-gray-400 dark:text-gray-500 transition-transform', alertasOpen && 'rotate-180')} />
                </>
              )}
            </button>

            {alertasOpen && !contraido && (
              <div className="ml-4 mt-1 space-y-1 border-l border-gray-200 dark:border-gray-700 pl-3">
                {alertasSubItems.map((sub) => {
                  const Icon = sub.icon;
                  const isActive = pathname === sub.href;
                  return (
                    <Link
                      key={sub.href}
                      href={sub.href}
                      className={cn(
                        'flex items-center gap-2 px-2 py-2 rounded-md text-sm transition-colors',
                        isActive ? itemActivo : 'text-gray-500 dark:text-gray-400 hover:bg-gray-50 dark:hover:bg-gray-800 hover:text-gray-800 dark:hover:text-gray-100',
                      )}
                    >
                      <Icon className={cn('h-4 w-4', isActive ? 'text-green-600 dark:text-green-400' : 'text-gray-400 dark:text-gray-500')} />
                      {sub.label}
                    </Link>
                  );
                })}
              </div>
            )}
          </div>
        )}

        {/* ── SVI (desplegable) ── */}
        {modulosPermitidos.includes('svi') && (
          <div>
            <button
              onClick={() => abrirGrupo(setSviOpen)}
              title={contraido ? 'SVI' : undefined}
              className={cn(
                'w-full', itemBase, contraido ? 'justify-center py-2.5' : 'px-3 py-2.5',
                sviActive
                  ? 'bg-slate-50 dark:bg-slate-800/40 text-slate-700 dark:text-slate-300 font-semibold'
                  : itemInactivo,
              )}
            >
              <Shield className={cn('h-5 w-5 shrink-0', sviActive ? 'text-slate-600 dark:text-slate-400' : 'text-gray-400 dark:text-gray-500')} />
              {!contraido && (
                <>
                  <span className="flex-1 text-left">SVI</span>
                  {sviAuth && (
                    <span className="text-[10px] bg-green-100 dark:bg-green-900/40 text-green-700 dark:text-green-400 px-1.5 py-0.5 rounded-full font-semibold mr-1">
                      activo
                    </span>
                  )}
                  <ChevronDown className={cn('h-4 w-4 text-gray-400 dark:text-gray-500 transition-transform', sviOpen && 'rotate-180')} />
                </>
              )}
            </button>

            {sviOpen && !contraido && (
              <div className="ml-4 mt-1 space-y-1 border-l border-gray-200 dark:border-gray-700 pl-3">
                {sviSubItems.map((sub) => {
                  const Icon = sub.icon;
                  const isActive = pathname === sub.href || pathname.startsWith(sub.href + '/');
                  return (
                    <Link
                      key={sub.href}
                      href={sub.href}
                      className={cn(
                        'flex items-center gap-2 px-2 py-2 rounded-md text-sm transition-colors',
                        isActive
                          ? 'bg-slate-50 dark:bg-slate-800/40 text-slate-700 dark:text-slate-300 font-semibold'
                          : 'text-gray-500 dark:text-gray-400 hover:bg-gray-50 dark:hover:bg-gray-800 hover:text-gray-800 dark:hover:text-gray-100',
                      )}
                    >
                      <Icon className={cn('h-4 w-4', isActive ? 'text-slate-600 dark:text-slate-400' : 'text-gray-400 dark:text-gray-500')} />
                      {sub.label}
                    </Link>
                  );
                })}

                {sviAuth && (
                  <button
                    onClick={() => sviLogout()}
                    className="w-full flex items-center gap-2 px-2 py-2 text-xs text-red-500 hover:bg-red-50 dark:hover:bg-red-900/20 rounded-md transition-colors"
                  >
                    <LogOut className="h-3.5 w-3.5" />
                    Cerrar sesión SVI
                  </button>
                )}
              </div>
            )}
          </div>
        )}

        {/* ── Al final: Logs (solo administradores) ── */}
        {adminItems.map((item) => renderItem(item))}
      </nav>

      {/* Contraer / expandir */}
      <div className={cn('border-t border-gray-200 dark:border-gray-700/60 py-2', contraido ? 'px-2' : 'px-3')}>
        <button
          onClick={toggleSidebar}
          title={contraido ? 'Expandir menú' : 'Contraer menú'}
          className={cn(itemBase, 'w-full py-2', contraido ? 'justify-center' : 'px-3', 'text-gray-500 dark:text-gray-400 hover:bg-gray-50 dark:hover:bg-gray-800 hover:text-gray-800 dark:hover:text-gray-100')}
        >
          {contraido ? <PanelLeftOpen className="h-5 w-5" /> : <PanelLeftClose className="h-5 w-5" />}
          {!contraido && <span>Contraer menú</span>}
        </button>
      </div>

      {/* Usuario + cerrar sesión */}
      <div className={cn('py-4 border-t border-gray-200 dark:border-gray-700/60', contraido ? 'px-2' : 'px-4')}>
        <div className={cn('flex items-center mb-3', contraido ? 'justify-center' : 'gap-3')}
          title={contraido ? `${nombreVisible(user)} · ${rolVisible(user?.roles)}` : undefined}>
          <div className="w-8 h-8 shrink-0 rounded-full bg-green-100 dark:bg-green-900/40 flex items-center justify-center text-green-700 dark:text-green-400 font-bold text-xs">
            {iniciales(user)}
          </div>
          {!contraido && (
            <div className="flex-1 min-w-0">
              <p className="text-sm font-medium text-gray-800 dark:text-gray-100 truncate">{nombreVisible(user)}</p>
              <p className="text-xs text-gray-500 dark:text-gray-400 truncate">{rolVisible(user?.roles)}</p>
            </div>
          )}
        </div>
        <button
          onClick={logout}
          title={contraido ? 'Cerrar sesión' : undefined}
          className={cn(
            'w-full flex items-center gap-2 py-2 text-sm text-red-600 dark:text-red-400 hover:bg-red-50 dark:hover:bg-red-900/20 rounded-md transition-colors',
            contraido ? 'justify-center' : 'px-3',
          )}
        >
          <LogOut className="h-4 w-4" />
          {!contraido && 'Cerrar sesión'}
        </button>
      </div>
    </aside>
  );
}
