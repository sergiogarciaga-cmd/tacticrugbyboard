import type { Jugada } from './jugada';
import type { Punto } from './tipos';

/**
 * Acciones de una jugada. Cada tipo se registra en CATALOGO_ACCIONES con su nombre y estilo
 * de trazo; para agregar un tipo nuevo se añade su interfaz a `Accion` y su entrada al catálogo.
 */

interface AccionBase {
  id: string;
  /** Jugador que realiza la acción. */
  actorId: string;
}

/**
 * Carrera: el jugador recorre la trayectoria. El punto de partida no se guarda: es la posición
 * del jugador al iniciar la fase, así la carrera sigue al jugador si se cambia su posición previa.
 */
export interface AccionCarrera extends AccionBase {
  tipo: 'carrera';
  /** Puntos por los que pasa después de su posición inicial; el último es el destino. */
  trayectoria: Punto[];
}

/**
 * Pase: el balón viaja del actor al receptor. La geometría no se guarda: se calcula desde
 * dónde están ambos jugadores al final de sus carreras en la fase.
 */
export interface AccionPase extends AccionBase {
  tipo: 'pase';
  receptorId: string;
}

export type Accion = AccionCarrera | AccionPase;
export type TipoAccion = Accion['tipo'];

export interface DefinicionAccion {
  nombre: string;
  trazo: 'continuo' | 'discontinuo';
}

export const CATALOGO_ACCIONES: Record<TipoAccion, DefinicionAccion> = {
  carrera: { nombre: 'Carrera', trazo: 'continuo' },
  pase: { nombre: 'Pase', trazo: 'discontinuo' },
};

export interface Fase {
  id: string;
  nombre: string;
  acciones: Accion[];
}

/** Longitud mínima (m) para que un trazo cuente como carrera. */
export const LARGO_MINIMO_CARRERA = 1;
/** Tolerancia (m) al simplificar el trazo a mano alzada. */
export const TOLERANCIA_TRAZO = 0.3;

export function crearFase(numero: number): Fase {
  return { id: `fase-${numero}`, nombre: `Fase ${numero}`, acciones: [] };
}

/** Jugadores que intervienen en una acción. */
export function jugadoresDeAccion(a: Accion): string[] {
  return a.tipo === 'pase' ? [a.actorId, a.receptorId] : [a.actorId];
}

export function largoTrayectoria(puntos: Punto[]): number {
  let total = 0;
  for (let i = 1; i < puntos.length; i++) {
    total += Math.hypot(puntos[i].x - puntos[i - 1].x, puntos[i].y - puntos[i - 1].y);
  }
  return total;
}

function distanciaASegmento(p: Punto, a: Punto, b: Punto): number {
  const dx = b.x - a.x;
  const dy = b.y - a.y;
  const largo2 = dx * dx + dy * dy;
  if (largo2 === 0) return Math.hypot(p.x - a.x, p.y - a.y);
  const t = Math.max(0, Math.min(1, ((p.x - a.x) * dx + (p.y - a.y) * dy) / largo2));
  return Math.hypot(p.x - (a.x + t * dx), p.y - (a.y + t * dy));
}

/** Simplifica un trazo a mano alzada (Ramer-Douglas-Peucker), conservando inicio y fin. */
export function simplificarTrazo(puntos: Punto[], tolerancia = TOLERANCIA_TRAZO): Punto[] {
  if (puntos.length <= 2) return puntos.slice();
  const a = puntos[0];
  const b = puntos[puntos.length - 1];
  let maxDist = 0;
  let indice = 0;
  for (let i = 1; i < puntos.length - 1; i++) {
    const d = distanciaASegmento(puntos[i], a, b);
    if (d > maxDist) {
      maxDist = d;
      indice = i;
    }
  }
  if (maxDist <= tolerancia) return [a, b];
  const izquierda = simplificarTrazo(puntos.slice(0, indice + 1), tolerancia);
  const derecha = simplificarTrazo(puntos.slice(indice), tolerancia);
  return [...izquierda.slice(0, -1), ...derecha];
}

/** Posiciones de cada jugador al empezar la fase indicada (fin de las carreras de las fases anteriores). */
export function posicionesAlInicioDeFase(jugada: Jugada, indiceFase: number): Map<string, Punto> {
  const pos = new Map(jugada.jugadores.map((j) => [j.id, j.pos]));
  for (let i = 0; i < indiceFase && i < jugada.fases.length; i++) {
    for (const a of jugada.fases[i].acciones) {
      if (a.tipo === 'carrera') pos.set(a.actorId, a.trayectoria[a.trayectoria.length - 1]);
    }
  }
  return pos;
}

/** Posiciones de cada jugador al terminar la fase indicada. */
export function posicionesAlFinalDeFase(jugada: Jugada, indiceFase: number): Map<string, Punto> {
  return posicionesAlInicioDeFase(jugada, indiceFase + 1);
}

function reemplazarFase(jugada: Jugada, indiceFase: number, fase: Fase): Jugada {
  return { ...jugada, fases: jugada.fases.map((f, i) => (i === indiceFase ? fase : f)) };
}

function nuevoId(fase: Fase, tipo: TipoAccion): string {
  let n = fase.acciones.length + 1;
  const usados = new Set(fase.acciones.map((a) => a.id));
  while (usados.has(`${fase.id}-${tipo}-${n}`)) n++;
  return `${fase.id}-${tipo}-${n}`;
}

/**
 * Agrega la carrera de un jugador en una fase. El trazo se simplifica y empieza siempre en la
 * posición del jugador al inicio de la fase. Si el jugador ya tenía una carrera en esa fase,
 * se reemplaza. Un trazo demasiado corto no crea nada.
 */
export function agregarCarrera(jugada: Jugada, indiceFase: number, actorId: string, trazo: Punto[]): Jugada {
  const fase = jugada.fases[indiceFase];
  const inicio = posicionesAlInicioDeFase(jugada, indiceFase).get(actorId);
  if (!fase || !inicio || trazo.length === 0) return jugada;
  const completa = simplificarTrazo([inicio, ...trazo]);
  if (largoTrayectoria(completa) < LARGO_MINIMO_CARRERA) return jugada;
  const trayectoria = completa.slice(1);
  const existente = fase.acciones.find((a) => a.tipo === 'carrera' && a.actorId === actorId);
  const accion: AccionCarrera = {
    id: existente?.id ?? nuevoId(fase, 'carrera'),
    tipo: 'carrera',
    actorId,
    trayectoria,
  };
  const acciones = existente
    ? fase.acciones.map((a) => (a === existente ? accion : a))
    : [...fase.acciones, accion];
  return reemplazarFase(jugada, indiceFase, { ...fase, acciones });
}

/**
 * Agrega un pase entre dos jugadores del mismo equipo en una fase. Un pase repetido
 * (mismo pasador y receptor) no se duplica.
 */
export function agregarPase(jugada: Jugada, indiceFase: number, actorId: string, receptorId: string): Jugada {
  const fase = jugada.fases[indiceFase];
  const actor = jugada.jugadores.find((j) => j.id === actorId);
  const receptor = jugada.jugadores.find((j) => j.id === receptorId);
  if (!fase || !actor || !receptor || actor.id === receptor.id) return jugada;
  if (actor.equipo !== receptor.equipo) return jugada;
  const repetido = fase.acciones.some(
    (a) => a.tipo === 'pase' && a.actorId === actorId && a.receptorId === receptorId,
  );
  if (repetido) return jugada;
  const accion: AccionPase = { id: nuevoId(fase, 'pase'), tipo: 'pase', actorId, receptorId };
  return reemplazarFase(jugada, indiceFase, { ...fase, acciones: [...fase.acciones, accion] });
}

export function eliminarAccion(jugada: Jugada, indiceFase: number, accionId: string): Jugada {
  const fase = jugada.fases[indiceFase];
  if (!fase || !fase.acciones.some((a) => a.id === accionId)) return jugada;
  return reemplazarFase(jugada, indiceFase, {
    ...fase,
    acciones: fase.acciones.filter((a) => a.id !== accionId),
  });
}

/** Elimina todas las acciones de una fase. */
export function limpiarFase(jugada: Jugada, indiceFase: number): Jugada {
  const fase = jugada.fases[indiceFase];
  if (!fase) return jugada;
  return reemplazarFase(jugada, indiceFase, { ...fase, acciones: [] });
}

/** Trayectoria completa de una carrera, incluido el punto de partida. */
export function trayectoriaCompleta(jugada: Jugada, indiceFase: number, carrera: AccionCarrera): Punto[] {
  const inicio = posicionesAlInicioDeFase(jugada, indiceFase).get(carrera.actorId);
  return inicio ? [inicio, ...carrera.trayectoria] : carrera.trayectoria.slice();
}

/** Geometría de un pase: del final de la carrera del pasador al final de la del receptor. */
export function segmentoPase(jugada: Jugada, indiceFase: number, pase: AccionPase): [Punto, Punto] | undefined {
  const pos = posicionesAlFinalDeFase(jugada, indiceFase);
  const a = pos.get(pase.actorId);
  const b = pos.get(pase.receptorId);
  return a && b ? [a, b] : undefined;
}

/** Agrega una fase vacía al final, con un id que no se repite. */
export function agregarFase(jugada: Jugada): Jugada {
  const numeros = jugada.fases.map((f) => Number(f.id.replace('fase-', '')) || 0);
  const siguiente = Math.max(0, ...numeros) + 1;
  const fase = { ...crearFase(siguiente), nombre: `Fase ${jugada.fases.length + 1}` };
  return { ...jugada, fases: [...jugada.fases, fase] };
}

/** Elimina una fase y renumera los nombres. Siempre queda al menos una fase. */
export function eliminarFase(jugada: Jugada, indiceFase: number): Jugada {
  if (jugada.fases.length <= 1 || !jugada.fases[indiceFase]) return jugada;
  const fases = jugada.fases
    .filter((_, i) => i !== indiceFase)
    .map((f, i) => ({ ...f, nombre: `Fase ${i + 1}` }));
  return { ...jugada, fases };
}
