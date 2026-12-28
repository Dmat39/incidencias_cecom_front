'use client';

import { useEffect, useState } from 'react';
import { useRouter, usePathname } from 'next/navigation';
import { useAuthStore } from '@/store/authStore';
import api from '@/lib/api';

// Mapa ruta → módulo requerido
const ROUTE_MODULO: Record<string, string> = {
  '/dashboard':   'dashboard',
  '/incidencias': 'incidencias',
  '/mapa':        'mapa',
  '/usuarios':    'usuarios',
  '/roles':       'usuarios',
  '/catalogos':   'catalogos',
  '/reportes':    'reportes',
  '/auditoria':   'auditoria',
  '/metricas':    'metricas',
  '/validacion':  'alertas',
};

function getModuloForPath(pathname: string): string | null {
  for (const [route, modulo] of Object.entries(ROUTE_MODULO)) {
    if (pathname === route || pathname.startsWith(route + '/')) return modulo;
  }
  return null;
}

export default function AuthGuard({ children }: { children: React.ReactNode }) {
  const router = useRouter();
  const pathname = usePathname();
  const { isAuthenticated, modulosPermitidos, setPermisos, logout, _hasHydrated } = useAuthStore();
  const [checked, setChecked] = useState(false);

  useEffect(() => {
    // Esperar a que Zustand rehydrate desde localStorage antes de redirigir
    if (!_hasHydrated) return;

    if (!isAuthenticated) {
      router.replace('/login');
      return;
    }

    // Fetch permisos desde el backend si aún no se han cargado
    const fetchMe = async () => {
      try {
        if (modulosPermitidos.length === 0) {
          const { data } = await api.get('/auth/me');
          const payload = data?.data ?? data ?? {};
          const modulos: string[] = payload.modulosPermitidos ?? [];
          setPermisos({ ...payload, modulosPermitidos: modulos });
          checkAccess(modulos);
        } else {
          checkAccess(modulosPermitidos);
        }
      } catch {
        logout();
        router.replace('/login');
      } finally {
        setChecked(true);
      }
    };

    const checkAccess = (modulos: string[]) => {
      const modulo = getModuloForPath(pathname);
      if (modulo && !modulos.includes(modulo)) {
        if (modulos.length === 0) {
          logout();
          router.replace('/login');
          return;
        }
        // Redirigir a la primera pantalla permitida
        const ruta = Object.keys(ROUTE_MODULO).find((r) => modulos.includes(ROUTE_MODULO[r]));
        if (ruta) router.replace(ruta);
      }
    };

    fetchMe();
  }, [isAuthenticated, pathname, _hasHydrated]);

  // Si un administrador cambia el rol, el menú se actualiza sin volver a ingresar
  useEffect(() => {
    if (!_hasHydrated || !isAuthenticated) return;
    const actualizar = async () => {
      try {
        const { data } = await api.get('/auth/me');
        const yo = data?.data ?? data;
        if (!yo?.modulosPermitidos) return;
        setPermisos(yo);
        useAuthStore.setState((s) => (s.user ? { user: { ...s.user, roles: yo.roles } } : s));
      } catch {
        // Sin conexión se conserva lo que ya había
      }
    };
    actualizar();
    const t = setInterval(actualizar, 60_000);
    return () => clearInterval(t);
  }, [_hasHydrated, isAuthenticated, setPermisos]);

  // Mientras Zustand rehydrata o hace el check, no mostrar nada
  if (!_hasHydrated) return null;
  if (!isAuthenticated) return null;
  if (!checked) return null;

  return <>{children}</>;
}
