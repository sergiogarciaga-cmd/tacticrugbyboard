import { crearFase } from './acciones';
import { idJugador, type Categoria, type Jugada, type Jugador } from './jugada';
import type { Modalidad, Punto } from './tipos';

/**
 * Formación inicial de Rugby 15 para el equipo que ataca hacia la derecha (+x).
 * Delanteros agrupados cerca de la mitad y línea de tres cuartos escalonada.
 * Expresada para una cancha de 100 x 70; se escala a la cancha de la modalidad.
 */
const FORMACION_15: Record<number, Punto> = {
  1: { x: 44, y: 31 },
  2: { x: 44, y: 35 },
  3: { x: 44, y: 39 },
  4: { x: 42, y: 33 },
  5: { x: 42, y: 37 },
  6: { x: 41, y: 29 },
  7: { x: 41, y: 41 },
  8: { x: 40, y: 35 },
  9: { x: 38, y: 32 },
  10: { x: 34, y: 27 },
  11: { x: 25, y: 8 },
  12: { x: 31, y: 21 },
  13: { x: 28, y: 15 },
  14: { x: 30, y: 60 },
  15: { x: 22, y: 40 },
};

const LARGO_BASE = 100;
const ANCHO_BASE = 70;

/** Posiciones iniciales de ambos equipos. La defensa es el reflejo del ataque. */
export function formacionInicial(modalidad: Modalidad): Jugador[] {
  const { largo, ancho } = modalidad.cancha;
  const escalar = (p: Punto): Punto => ({
    x: (p.x / LARGO_BASE) * largo,
    y: (p.y / ANCHO_BASE) * ancho,
  });
  const jugadores: Jugador[] = [];
  for (const { numero } of modalidad.plantilla) {
    const base = FORMACION_15[numero];
    if (!base) throw new Error(`Sin posición inicial para el número ${numero}`);
    const p = escalar(base);
    jugadores.push({ id: idJugador('ataque', numero), equipo: 'ataque', numero, pos: p });
    jugadores.push({
      id: idJugador('defensa', numero),
      equipo: 'defensa',
      numero,
      // Reflejo en ambos ejes: la defensa mira hacia la izquierda, su wing izquierdo queda abajo.
      pos: { x: largo - p.x, y: ancho - p.y },
    });
  }
  return jugadores;
}

export function crearJugadaInicial(
  modalidad: Modalidad,
  id = 'jugada-nueva',
  nombre = 'Nueva jugada',
  categoria: Categoria = 'ataque-fases',
): Jugada {
  return {
    id,
    nombre,
    categoria,
    modalidad: modalidad.id,
    jugadores: formacionInicial(modalidad),
    balon: { portadorId: idJugador('ataque', 9) },
    fases: [crearFase(1)],
  };
}
