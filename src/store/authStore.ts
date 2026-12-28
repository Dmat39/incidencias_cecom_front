import { create } from 'zustand';
import { persist } from 'zustand/middleware';
import type { Area, UsuarioAuth } from '@/types';
import { useTurnos } from '@/lib/turnos';
import { disconnectSocket } from '@/lib/socket';
import { useAvisos } from '@/lib/alarma';

interface AuthStore {
  user: UsuarioAuth | null;
  accessToken: string | null;
  refreshToken: string | null;
  isAuthenticated: boolean;
  modulosPermitidos: string[];
  /** Qué le permite hacer su rol: validar, descartar, derivar, editar, eliminar */
  acciones: string[];
  area: Area | null;
  _hasHydrated: boolean;
  login: (user: UsuarioAuth, accessToken: string, refreshToken: string) => void;
  logout: () => void;
  setTokens: (accessToken: string, refreshToken?: string) => void;
  setPermisos: (p: { modulosPermitidos: string[]; acciones?: string[]; area?: Area | null }) => void;
  setHasHydrated: (v: boolean) => void;
}

export const useAuthStore = create<AuthStore>()(
  persist(
    (set) => ({
      user: null,
      accessToken: null,
      refreshToken: null,
      isAuthenticated: false,
      modulosPermitidos: [],
      acciones: [],
      area: null,
      _hasHydrated: false,

      login: (user, accessToken, refreshToken) => {
        if (typeof window !== 'undefined') {
          localStorage.setItem('accessToken', accessToken);
          localStorage.setItem('refreshToken', refreshToken);
        }
        set({ user, accessToken, refreshToken, isAuthenticated: true });
      },

      logout: () => {
        if (typeof window !== 'undefined') {
          localStorage.removeItem('accessToken');
          localStorage.removeItem('refreshToken');
        }
        disconnectSocket();
        set({ user: null, accessToken: null, refreshToken: null, isAuthenticated: false, modulosPermitidos: [], acciones: [], area: null });
        useAvisos.setState({ avisos: [], silenciados: [], vistos: [] });
        useTurnos.setState({ turnos: {}, mios: {}, cargado: false });
      },

      setPermisos: ({ modulosPermitidos, acciones = [], area = null }) => set({ modulosPermitidos, acciones, area }),
      setHasHydrated: (v) => set({ _hasHydrated: v }),

      setTokens: (accessToken, refreshToken) => {
        if (typeof window !== 'undefined') {
          localStorage.setItem('accessToken', accessToken);
          if (refreshToken) localStorage.setItem('refreshToken', refreshToken);
        }
        set((state) => ({
          accessToken,
          refreshToken: refreshToken ?? state.refreshToken,
        }));
      },
    }),
    {
      name: 'cecom-auth',
      partialize: (state) => ({
        user: state.user,
        accessToken: state.accessToken,
        refreshToken: state.refreshToken,
        isAuthenticated: state.isAuthenticated,
        modulosPermitidos: state.modulosPermitidos,
        acciones: state.acciones,
        area: state.area,
      }),
      onRehydrateStorage: () => (state) => {
        state?.setHasHydrated(true);
      },
    }
  )
);
