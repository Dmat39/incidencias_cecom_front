'use client';

import { useCallback, useEffect, useState } from 'react';
import { Loader2, ShieldAlert } from 'lucide-react';
import { Button } from '@/components/ui/button';
import api from '@/lib/api';
import { useAuthStore } from '@/store/authStore';
import { useSviAuthStore } from '@/store/sviAuthStore';

/**
 * Login único: el backend CECOM emite el token del SVI a partir de la sesión
 * actual (POST /svi/token, exige el módulo `svi` del rol). Ya no se piden
 * credenciales propias del SVI.
 */
export default function SviLayout({ children }: { children: React.ReactNode }) {
  const userCecom = useAuthStore((s) => s.user);
  const { isAuthenticated, userId, login, checkExpiration } = useSviAuthStore();
  const [error, setError] = useState('');

  // Un token SVI de otro usuario CECOM (cambio de sesión) no sirve.
  const sesionValida = isAuthenticated && userId === userCecom?.id;

  const obtenerToken = useCallback(async () => {
    setError('');
    try {
      const { data } = await api.post('/svi/token');
      // CECOM envuelve la respuesta: { data, message, statusCode }
      const { token, userId } = data.data;
      login(token, userId);
    } catch (err: any) {
      setError(
        err?.response?.status === 403
          ? 'Tu rol no tiene acceso al módulo SVI.'
          : err?.response?.data?.message || 'No se pudo conectar con el SVI.',
      );
    }
  }, [login]);

  useEffect(() => {
    checkExpiration();
  }, [checkExpiration]);

  useEffect(() => {
    if (userCecom && !sesionValida) obtenerToken();
  }, [userCecom, sesionValida, obtenerToken]);

  if (sesionValida) return <>{children}</>;

  return (
    <div className="flex flex-col items-center justify-center gap-3 py-24 text-sm text-gray-500">
      {error ? (
        <>
          <ShieldAlert className="h-8 w-8 text-red-400" />
          <p className="text-red-600">{error}</p>
          <Button variant="outline" size="sm" onClick={obtenerToken}>
            Reintentar
          </Button>
        </>
      ) : (
        <>
          <Loader2 className="h-6 w-6 animate-spin" />
          <p>Conectando con el SVI…</p>
        </>
      )}
    </div>
  );
}
