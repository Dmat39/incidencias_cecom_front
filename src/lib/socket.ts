'use client';

import { io, Socket } from 'socket.io-client';

const WS_URL = process.env.NEXT_PUBLIC_WS_URL || 'http://localhost:3000';
const REINTENTO_MS = 5000;

let socket: Socket | null = null;

export function getSocket(): Socket {
  if (!socket) {
    const s = io(`${WS_URL}/incidencias`, {
      transports: ['websocket'],
      // Función: en cada reconexión manda el token vigente, no el del primer ingreso
      auth: (cb) => cb({ token: localStorage.getItem('accessToken') ?? '' }),
      autoConnect: false,
    });
    // Token vencido: el servidor rechaza y socket.io no reintenta solo.
    // /auth/me lo renueva (interceptor de api.ts) y se vuelve a conectar.
    s.on('connect_error', async (e) => {
      if (e.message !== 'no-autorizado') return;
      const { default: api } = await import('./api');
      await api.get('/auth/me').catch(() => {});
      setTimeout(() => {
        if (socket === s && localStorage.getItem('accessToken')) s.connect();
      }, REINTENTO_MS);
    });
    socket = s;
  }
  return socket;
}

export function connectSocket(): void {
  const s = getSocket();
  if (!s.connected) s.connect();
}

/** Al cerrar sesión: el siguiente usuario no debe heredar la conexión del anterior. */
export function disconnectSocket(): void {
  socket?.disconnect();
  socket = null;
}
