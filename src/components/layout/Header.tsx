'use client';

import { usePathname } from 'next/navigation';
import { Bell, Sun, Moon } from 'lucide-react';
import { useAuthStore } from '@/store/authStore';
import { useTheme } from 'next-themes';
import { useEffect, useState } from 'react';
import FuentesBanner from './FuentesBanner';
import { useSocketConectado } from '@/hooks/useSocketConectado';
import { iniciales, nombreVisible, rolVisible } from '@/lib/usuario';

const routeLabels: Record<string, string> = {
  '/dashboard': 'Centro de Monitoreo',
  '/incidencias/nueva': 'Nueva incidencia',
  '/incidencias': 'Registro general de incidencias',
  '/mapa': 'Mapa en vivo',
  '/serenos': 'Serenos',
  '/usuarios': 'Usuarios',
  '/roles': 'Roles y módulos',
  '/catalogos': 'Catálogos',
  '/reportes': 'Reportes',
  '/metricas': 'Métricas de operadores',
  '/auditoria': 'Logs del sistema',
  '/alertas-sjl/mapa': 'Mapa de alertas',
  '/alertas-sjl': 'Alertas SJL: botón de pánico',
  '/vecinos-app': 'Vecinos',
  '/svi/incidencias': 'Pre-incidencias en vivo (SVI)',
  '/svi/historial': 'Historial de incidencias (SVI)',
  '/svi': 'SVI',
};

/** Título de la página actual; el detalle de una incidencia tiene el suyo. */
function tituloDeRuta(pathname: string): string {
  if (/^\/incidencias\/\d+/.test(pathname)) return 'Detalle de incidencia';
  return Object.entries(routeLabels).find(([path]) =>
    path === pathname || (path !== '/' && pathname.startsWith(path))
  )?.[1] ?? 'Centro de Monitoreo';
}

export default function Header() {
  const pathname = usePathname();
  const { user } = useAuthStore();
  const { theme, setTheme } = useTheme();
  const [mounted, setMounted] = useState(false);
  const conectado = useSocketConectado();

  useEffect(() => { setMounted(true); }, []);

  const title = tituloDeRuta(pathname);

  const isDark = theme === 'dark';

  return (
    <header className="bg-white dark:bg-gray-900 border-b border-gray-200 dark:border-gray-700/60 px-6 h-[73px] flex items-center justify-between gap-4">
      <div className="shrink-0">
        <h1 className="text-xl font-bold text-gray-800 dark:text-gray-100">{title}</h1>
        <p className="text-xs text-gray-500 dark:text-gray-400 first-letter:uppercase">
          {new Date().toLocaleDateString('es-PE', { weekday: 'long', year: 'numeric', month: 'long', day: 'numeric' })}
        </p>
      </div>

      <FuentesBanner />

      <div className="flex items-center gap-2 shrink-0">
        {/* Estado de la conexión en tiempo real */}
        {mounted && (
          <span
            className="hidden md:flex items-center gap-1.5 px-2 text-xs text-gray-500 dark:text-gray-400"
            title={conectado ? 'Conectado: las incidencias llegan en tiempo real' : 'Sin conexión en tiempo real'}
          >
            <span className="relative flex h-2.5 w-2.5">
              {conectado && <span className="absolute inline-flex h-full w-full rounded-full bg-green-400 opacity-60 animate-ping" />}
              <span className={`relative inline-flex h-2.5 w-2.5 rounded-full ${conectado ? 'bg-green-500' : 'bg-red-500'}`} />
            </span>
            {conectado ? 'En línea' : 'Sin conexión'}
          </span>
        )}
        {/* Toggle dark/light */}
        {mounted && (
          <button
            onClick={() => setTheme(isDark ? 'light' : 'dark')}
            title={isDark ? 'Cambiar a modo claro' : 'Cambiar a modo oscuro'}
            className="p-2 rounded-md text-gray-400 dark:text-gray-500 hover:text-gray-600 dark:hover:text-gray-300 hover:bg-gray-100 dark:hover:bg-gray-800 transition-colors"
          >
            {isDark ? <Sun className="h-5 w-5" /> : <Moon className="h-5 w-5" />}
          </button>
        )}
        <button className="relative p-2 text-gray-400 dark:text-gray-500 hover:text-gray-600 dark:hover:text-gray-300 rounded-md hover:bg-gray-100 dark:hover:bg-gray-800 transition-colors">
          <Bell className="h-5 w-5" />
        </button>
        <div className="flex items-center gap-2 pl-1">
          <div className="w-8 h-8 rounded-full bg-green-600 flex items-center justify-center text-white font-bold text-xs shrink-0">
            {iniciales(user)}
          </div>
          <div className="hidden sm:block leading-tight max-w-[160px]">
            <p className="text-sm font-medium text-gray-700 dark:text-gray-200 truncate">{nombreVisible(user)}</p>
            <p className="text-xs text-gray-500 dark:text-gray-400 truncate">{rolVisible(user?.roles)}</p>
          </div>
        </div>
      </div>
    </header>
  );
}
