import { create } from 'zustand';
import { persist } from 'zustand/middleware';

/** Algo que llegó y esta persona todavía no abre. */
export interface AvisoCaso {
  /** sos-12, reporte-34 o incidencia-56 */
  id: string;
  titulo: string;
  detalle: string;
  href: string;
  /** Suena hasta que se abra, se silencie o alguien lo atienda */
  urgente: boolean;
  llego: number;
}

const MAX_AVISOS = 30;
const MAX_VISTOS = 500;

interface Estado {
  avisos: AvisoCaso[];
  silenciados: string[];
  /** De los que ya se avisó en este navegador: no se repiten al recargar */
  vistos: string[];
  sonido: boolean;
  /** El navegador no deja sonar hasta el primer clic en la página */
  bloqueado: boolean;
  agregar: (a: AvisoCaso) => void;
  quitar: (id: string) => void;
  /** Para que se vuelva a avisar si sigue pendiente */
  olvidar: (id: string) => void;
  dejarSolo: (sigue: (a: AvisoCaso) => boolean) => void;
  silenciar: () => void;
  vaciar: () => void;
}

export const useAvisos = create<Estado>()(persist((set) => ({
  avisos: [],
  silenciados: [],
  vistos: [],
  sonido: true,
  bloqueado: false,
  agregar: (a) => set((s) => ({
    avisos: [a, ...s.avisos.filter((x) => x.id !== a.id)].slice(0, MAX_AVISOS),
    silenciados: s.silenciados.filter((id) => id !== a.id),
    vistos: [a.id, ...s.vistos.filter((id) => id !== a.id)].slice(0, MAX_VISTOS),
  })),
  quitar: (id) => set((s) => (s.avisos.some((a) => a.id === id) ? { avisos: s.avisos.filter((a) => a.id !== id) } : s)),
  olvidar: (id) => set((s) => ({ vistos: s.vistos.filter((x) => x !== id) })),
  dejarSolo: (sigue) => set((s) => (s.avisos.every(sigue) ? s : { avisos: s.avisos.filter(sigue) })),
  silenciar: () => set((s) => ({ silenciados: s.avisos.map((a) => a.id) })),
  vaciar: () => set({ avisos: [], silenciados: [] }),
}), {
  name: 'cecom-avisos',
  partialize: ({ avisos, silenciados, vistos, sonido }) => ({ avisos, silenciados, vistos, sonido }),
}));

// Con CECOM en dos pestañas, lo que se abre o silencia en una calla en la otra
if (typeof window !== 'undefined') {
  window.addEventListener('storage', (e) => { if (e.key === 'cecom-avisos' && e.newValue) void useAvisos.persist.rehydrate(); });
}

/** Los que deben seguir sonando. Mientras alguien lo atiende calla; si lo deja sin resolver, vuelve a sonar. */
export const sonando = ({ avisos, silenciados }: Pick<Estado, 'avisos' | 'silenciados'>, turnos: Record<string, string>) =>
  avisos.filter((a) => a.urgente && !silenciados.includes(a.id) && !turnos[a.id]);

// Un solo contexto de audio: el navegador limita cuántos se crean y cada uno nace bloqueado
let ctx: AudioContext | null = null;

/** Se llama en cada clic o tecla: solo entonces el navegador permite el sonido. */
export async function permitirSonido() {
  try {
    ctx ??= new AudioContext();
    if (ctx.state !== 'running') await ctx.resume();
    if (useAvisos.getState().bloqueado) useAvisos.setState({ bloqueado: false });
  } catch {
    // Equipo sin salida de audio
  }
}

/** Al abrir la página: si el navegador no la deja sonar, hay que decirlo antes de que llegue un SOS. */
export function comprobarSonido() {
  try {
    ctx ??= new AudioContext();
    useAvisos.setState({ bloqueado: ctx.state !== 'running' });
  } catch {
    // Equipo sin salida de audio
  }
}

const TONOS: Record<'alarma' | 'aviso', [hz: number, inicio: number, dura: number][]> = {
  alarma: [[880, 0, 0.2], [1174, 0.22, 0.2], [880, 0.44, 0.2], [1174, 0.66, 0.34]],
  aviso: [[660, 0, 0.16], [880, 0.18, 0.24]],
};

export async function sonar(tono: keyof typeof TONOS) {
  if (!useAvisos.getState().sonido) return;
  try {
    ctx ??= new AudioContext();
    // Windows suspende el audio al dormir o cambiar de parlante. Bloqueado, resume() no responde nunca
    if (ctx.state !== 'running') await Promise.race([ctx.resume(), new Promise((r) => setTimeout(r, 500))]);
    const bloqueado = (ctx.state as string) !== 'running';
    if (bloqueado !== useAvisos.getState().bloqueado) useAvisos.setState({ bloqueado });
    if (bloqueado) return;
    const volumen = tono === 'alarma' ? 0.5 : 0.25;
    for (const [hz, inicio, dura] of TONOS[tono]) {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.connect(gain).connect(ctx.destination);
      osc.frequency.value = hz;
      const t = ctx.currentTime + inicio;
      gain.gain.setValueAtTime(volumen, t);
      gain.gain.exponentialRampToValueAtTime(0.001, t + dura);
      osc.start(t);
      osc.stop(t + dura);
    }
  } catch {
    // Equipo sin salida de audio
  }
}
