import { create } from 'zustand';
import { persist } from 'zustand/middleware';

interface UiStore {
  /** Menú lateral contraído (solo iconos). Se recuerda entre sesiones. */
  sidebarContraido: boolean;
  toggleSidebar: () => void;
  setSidebarContraido: (v: boolean) => void;
}

export const useUiStore = create<UiStore>()(
  persist(
    (set) => ({
      sidebarContraido: false,
      toggleSidebar: () => set((s) => ({ sidebarContraido: !s.sidebarContraido })),
      setSidebarContraido: (v) => set({ sidebarContraido: v }),
    }),
    { name: 'cecom-ui' },
  ),
);
