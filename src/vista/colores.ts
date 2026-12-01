import type { Equipo } from '../modelo/jugada';

export const COLORES_EQUIPO: Record<Equipo, { relleno: string; borde: string; texto: string; trazo: string }> = {
  ataque: { relleno: '#1d4ed8', borde: '#dbeafe', texto: '#ffffff', trazo: '#93c5fd' },
  defensa: { relleno: '#dc2626', borde: '#fee2e2', texto: '#ffffff', trazo: '#fca5a5' },
};

export const COLOR_PASE = '#fde047';
export const COLOR_PATADA = '#fdba74';
export const COLOR_TACKLE = '#ffffff';
