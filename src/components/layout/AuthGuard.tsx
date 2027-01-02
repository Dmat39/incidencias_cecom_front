'use client';

import { useEffect, useState } from 'react';
import { useQueryClient } from '@tanstack/react-query';
import { useRouter, usePathname } from 'next/navigation';
import { useAuthStore } from '@/store/authStore';
import api from '@/lib/api';
import { connectSocket, getSocket } from '@/lib/socket';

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

/** Archivos ya descargados: no dependen del rol */
const NO_RECARGAR = ['archivo', 'camaras-cercanas'];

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
  const qc = useQueryClient();
  const misModulos = modulosPermitidos.join();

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
    // misModulos: si le quitan el módulo que está usando, pasa a otra pantalla
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [isAuthenticated, pathname, _hasHydrated, misModulos]);

  // Si un administrador cambia su rol o su cuenta, la pantalla se actualiza al momento
  useEffect(() => {
    if (!_hasHydrated || !isAuthenticated) return;
    let ultima = 0;
    const actualizar = async (avisado = false) => {
      const vez = ++ultima;
      try {
        const { data } = await api.get('/auth/me');
        const yo = data?.data ?? data;
        if (vez !== ultima || !yo?.modulosPermitidos) return; // ya se pidió otra más nueva
        const resumen = (s: { modulosPermitidos: string[]; acciones: string[]; area: { id: number } | null }, roles: string[] = []) =>
          JSON.stringify([[...s.modulosPermitidos].sort(), [...s.acciones].sort(), s.area?.id, [...roles].sort()]);
        const antes = useAuthStore.getState();
        const cambio = resumen(antes, antes.user?.roles) !== resumen(yo, yo.roles);
        setPermisos(yo);
        const { nombres, apellidos, email, roles } = yo;
        useAuthStore.setState((s) => (s.user ? { user: { ...s.user, nombres, apellidos, email, roles } } : s));
        // Avisado por el servidor: aunque el menú sea el mismo, puede haber cambiado qué casos le tocan
        if (cambio || avisado) qc.invalidateQueries({ predicate: (q) => !NO_RECARGAR.includes(String(q.queryKey[0])) });
      } catch {
        // Sin conexión se conserva lo que ya había; si perdió el acceso, api.ts lo lleva al ingreso
      }
    };
    actualizar();
    connectSocket();
    const socket = getSocket();
    const alCambiar = () => void actualizar(true);
    const alConectar = () => void actualizar(); // lo que cambió sin conexión no llegó en vivo
    const alCortar = (motivo: string) => { if (motivo === 'io server disconnect') void actualizar(); };
    const listas = () => {
      for (const queryKey of [['usuarios'], ['roles'], ['panico', 'caso']]) void qc.invalidateQueries({ queryKey });
    };
    socket.on('sesion-cambio', alCambiar);
    socket.on('connect', alConectar);
    socket.on('disconnect', alCortar);
    socket.on('usuarios-cambio', listas);
    const t = setInterval(() => void actualizar(), 60_000);
    return () => {
      clearInterval(t);
      ultima = Infinity;
      socket.off('sesion-cambio', alCambiar);
      socket.off('connect', alConectar);
      socket.off('disconnect', alCortar);
      socket.off('usuarios-cambio', listas);
    };
  }, [_hasHydrated, isAuthenticated, setPermisos, qc]);

  // Mientras Zustand rehydrata o hace el check, no mostrar nada
  if (!_hasHydrated) return null;
  if (!isAuthenticated) return null;
  if (!checked) return null;

  return <>{children}</>;
}
