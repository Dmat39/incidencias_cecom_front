'use client';

import { useEffect, useState } from 'react';
import { connectSocket, getSocket } from '@/lib/socket';

/** true mientras el socket de incidencias está conectado al backend. */
export function useSocketConectado(): boolean {
  const [conectado, setConectado] = useState(false);

  useEffect(() => {
    connectSocket();
    const socket = getSocket();
    const on = () => setConectado(true);
    const off = () => setConectado(false);
    setConectado(socket.connected);
    socket.on('connect', on);
    socket.on('disconnect', off);
    socket.on('connect_error', off);
    return () => {
      socket.off('connect', on);
      socket.off('disconnect', off);
      socket.off('connect_error', off);
    };
  }, []);

  return conectado;
}
