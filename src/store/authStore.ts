import { create } from 'zustand';
import { persist } from 'zustand/middleware';
import type { UsuarioAuth } from '@/types';
import { useSviAuthStore } from './sviAuthStore';

interface AuthStore {
  user: UsuarioAuth | null;
  accessToken: string | null;
  refreshToken: string | null;
  isAuthenticated: boolean;
  modulosPermitidos: string[];
  jurisdiccionesAsignadas: number[];
  _hasHydrated: boolean;
  login: (user: UsuarioAuth, accessToken: string, refreshToken: string) => void;
  logout: () => void;
  setTokens: (accessToken: string, refreshToken?: string) => void;
  setModulos: (modulos: string[]) => void;
  setJurisdicciones: (ids: number[]) => void;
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
      jurisdiccionesAsignadas: [],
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
          // Señal cross-app: SVI-FRONTEND detecta esta cookie y también cierra sesión
          document.cookie = 'cecom_logged_out=1; path=/; max-age=30; SameSite=Lax';
        }
        // La sesión SVI cuelga de la de CECOM: se cierra con ella.
        useSviAuthStore.getState().logout();
        set({ user: null, accessToken: null, refreshToken: null, isAuthenticated: false, modulosPermitidos: [] });
      },

      setModulos: (modulos) => set({ modulosPermitidos: modulos }),
      setJurisdicciones: (ids) => set({ jurisdiccionesAsignadas: ids }),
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
        jurisdiccionesAsignadas: state.jurisdiccionesAsignadas,
      }),
      onRehydrateStorage: () => (state) => {
        state?.setHasHydrated(true);
      },
    }
  )
);
