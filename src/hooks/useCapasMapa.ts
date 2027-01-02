import { create } from 'zustand';
import { persist } from 'zustand/middleware';

interface CapasMapa {
  /** Solo lo que la persona cambió: lo demás queda como viene por defecto */
  elegidas: Record<string, boolean>;
  abiertos: Record<string, boolean>;
  poner: (capa: string, ver: boolean) => void;
  desplegar: (grupo: string, abierto: boolean) => void;
}

/** Qué capas del mapa en vivo quiere ver cada quien. Se recuerda en su navegador. */
export const useCapasMapa = create<CapasMapa>()(persist((set) => ({
  elegidas: {},
  abiertos: {},
  poner: (capa, ver) => set((s) => ({ elegidas: { ...s.elegidas, [capa]: ver } })),
  desplegar: (grupo, abierto) => set((s) => ({ abiertos: { ...s.abiertos, [grupo]: abierto } })),
}), { name: 'cecom-capas-mapa' }));
