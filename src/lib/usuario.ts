import type { UsuarioAuth } from '@/types';

/** "Juan Pérez" si hay nombres; si no, el usuario. */
export function nombreVisible(user: UsuarioAuth | null | undefined): string {
  if (!user) return 'Usuario';
  const nombre = [user.nombres, user.apellidos].filter(Boolean).join(' ').trim();
  return nombre || user.username || 'Usuario';
}

/** "ADMIN_GENERAL" → "Admin general". Varios roles separados por coma. */
export function rolVisible(roles: string[] | undefined): string {
  if (!roles?.length) return 'Sin rol';
  return roles
    .map((r) => r.replace(/[_-]+/g, ' ').trim().toLowerCase())
    .map((r) => r.charAt(0).toUpperCase() + r.slice(1))
    .join(', ');
}

/** Iniciales para el avatar: "Juan Pérez" → "JP". */
export function iniciales(user: UsuarioAuth | null | undefined): string {
  const partes = nombreVisible(user).split(/\s+/).filter(Boolean);
  return ((partes[0]?.[0] ?? 'U') + (partes[1]?.[0] ?? '')).toUpperCase();
}
