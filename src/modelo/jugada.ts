import { limitarALimites } from './cancha';
import { jugadoresDeAccion, type Fase } from './acciones';
import type { CanchaConfig, ModalidadId, Punto } from './tipos';

export type Equipo = 'ataque' | 'defensa';

export interface Jugador {
  /** Identificador estable dentro de la jugada, p. ej. "ataque-10". */
  id: string;
  equipo: Equipo;
  numero: number;
  /** Posición inicial en metros. */
  pos: Punto;
}

/** El balón lo lleva un jugador o está suelto en un punto de la cancha. */
export type Balon = { portadorId: string } | { pos: Punto };

/** Documento de una jugada: estado inicial (jugadores y balón) y fases ordenadas con acciones. */
export type Categoria = 'salida' | 'lineout' | 'scrum' | 'ataque-fases' | 'defensa' | 'contraataque';

export const CATEGORIAS: Record<Categoria, string> = {
  salida: 'Salida',
  lineout: 'Line-out',
  scrum: 'Scrum',
  'ataque-fases': 'Ataque de fases',
  defensa: 'Defensa',
  contraataque: 'Contraataque',
};

export interface Jugada {
  id: string;
  nombre: string;
  categoria: Categoria;
  modalidad: ModalidadId;
  jugadores: Jugador[];
  balon: Balon;
  fases: Fase[];
}

/** Distancia (m) dentro de la cual el balón soltado queda en manos de un jugador. */
export const RADIO_RECEPCION = 2;

/** Desplazamiento del balón respecto al centro del portador, para que se vea junto a él. */
export const DESPLAZAMIENTO_BALON: Punto = { x: 0.9, y: 0.9 };

export function idJugador(equipo: Equipo, numero: number): string {
  return `${equipo}-${numero}`;
}

export function buscarJugador(jugada: Jugada, id: string): Jugador | undefined {
  return jugada.jugadores.find((j) => j.id === id);
}

export function distancia(a: Punto, b: Punto): number {
  return Math.hypot(a.x - b.x, a.y - b.y);
}

/** Mueve un jugador a un punto, sin salir de la superficie de juego. Devuelve una jugada nueva. */
export function moverJugador(jugada: Jugada, cancha: CanchaConfig, id: string, destino: Punto): Jugada {
  if (!buscarJugador(jugada, id)) return jugada;
  const pos = limitarALimites(cancha, destino);
  return {
    ...jugada,
    jugadores: jugada.jugadores.map((j) => (j.id === id ? { ...j, pos } : j)),
  };
}

/** Posición actual del balón en metros. */
export function posicionBalon(jugada: Jugada): Punto {
  const b = jugada.balon;
  if ('pos' in b) return b.pos;
  const portador = buscarJugador(jugada, b.portadorId);
  if (!portador) throw new Error(`Portador del balón inexistente: ${b.portadorId}`);
  return {
    x: portador.pos.x + DESPLAZAMIENTO_BALON.x,
    y: portador.pos.y + DESPLAZAMIENTO_BALON.y,
  };
}

/** Jugador más cercano a un punto dentro de un radio, o undefined. */
export function jugadorMasCercano(jugada: Jugada, punto: Punto, radio: number): Jugador | undefined {
  let mejor: Jugador | undefined;
  let mejorDist = radio;
  for (const j of jugada.jugadores) {
    const d = distancia(j.pos, punto);
    if (d <= mejorDist) {
      mejor = j;
      mejorDist = d;
    }
  }
  return mejor;
}

/**
 * Suelta el balón en un punto. Si cae cerca de un jugador, ese jugador pasa a llevarlo;
 * si no, queda suelto en ese punto.
 */
export function soltarBalon(jugada: Jugada, cancha: CanchaConfig, punto: Punto): Jugada {
  const pos = limitarALimites(cancha, punto);
  const receptor = jugadorMasCercano(jugada, pos, RADIO_RECEPCION);
  return { ...jugada, balon: receptor ? { portadorId: receptor.id } : { pos } };
}

/** Comprueba la coherencia de una jugada (útil al importar). Devuelve la lista de errores. */
export function validarJugada(jugada: Jugada, cancha: CanchaConfig): string[] {
  const errores: string[] = [];
  const ids = new Set<string>();
  for (const j of jugada.jugadores) {
    if (ids.has(j.id)) errores.push(`Jugador repetido: ${j.id}`);
    ids.add(j.id);
    const lim = limitarALimites(cancha, j.pos);
    if (lim.x !== j.pos.x || lim.y !== j.pos.y) errores.push(`Jugador fuera de la cancha: ${j.id}`);
  }
  if ('portadorId' in jugada.balon && !ids.has(jugada.balon.portadorId)) {
    errores.push(`El portador del balón no existe: ${jugada.balon.portadorId}`);
  }
  for (const fase of jugada.fases) {
    for (const a of fase.acciones) {
      for (const id of jugadoresDeAccion(a)) {
        if (!ids.has(id)) errores.push(`La acción ${a.id} usa un jugador inexistente: ${id}`);
      }
    }
  }
  return errores;
}
