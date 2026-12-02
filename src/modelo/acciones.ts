import type { Anotacion } from './anotaciones';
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
 * Carrera o finta: el jugador recorre la trayectoria. El punto de partida no se guarda: es la
 * posición del jugador al iniciar la fase, así la carrera sigue al jugador si se cambia su
 * posición previa. La finta (side-step, cambio de dirección) se anima igual y se dibuja en zigzag.
 */
export interface AccionCarrera extends AccionBase {
  tipo: 'carrera' | 'finta';
  /** Puntos por los que pasa después de su posición inicial; el último es el destino. */
  trayectoria: Punto[];
}

export type TipoMovimiento = AccionCarrera['tipo'];

/** Tackle: el actor va a placar al objetivo (un rival) en el punto donde este termina la fase. */
export interface AccionTackle extends AccionBase {
  tipo: 'tackle';
  objetivoId: string;
}

export type VariantePatada = 'grubber' | 'box' | 'cruzada';

export const NOMBRES_PATADA: Record<VariantePatada, string> = {
  grubber: 'Grubber',
  box: 'Box kick',
  cruzada: 'Cross kick',
};

/**
 * Patada: el portador patea el balón a un punto. Si un compañero o rival termina la fase cerca
 * de ese punto, recibe el balón; si no, queda suelto allí.
 */
export interface AccionPatada extends AccionBase {
  tipo: 'patada';
  variante: VariantePatada;
  destino: Punto;
}

/**
 * Pase: el balón viaja del actor al receptor. La geometría no se guarda: se calcula desde
 * dónde están ambos jugadores al final de sus carreras en la fase.
 */
export interface AccionPase extends AccionBase {
  tipo: 'pase';
  receptorId: string;
}

export type Accion = AccionCarrera | AccionPase | AccionTackle | AccionPatada;
export type TipoAccion = Accion['tipo'];

export interface DefinicionAccion {
  nombre: string;
  trazo: 'continuo' | 'discontinuo' | 'zigzag' | 'punteado';
  /** Si la acción desplaza al actor (solo una por jugador y fase). */
  mueveAlActor: boolean;
}

export const CATALOGO_ACCIONES: Record<TipoAccion, DefinicionAccion> = {
  carrera: { nombre: 'Carrera', trazo: 'continuo', mueveAlActor: true },
  finta: { nombre: 'Finta', trazo: 'zigzag', mueveAlActor: true },
  tackle: { nombre: 'Tackle', trazo: 'continuo', mueveAlActor: true },
  pase: { nombre: 'Pase', trazo: 'discontinuo', mueveAlActor: false },
  patada: { nombre: 'Patada', trazo: 'punteado', mueveAlActor: false },
};

export function esMovimiento(a: Accion): a is AccionCarrera {
  return a.tipo === 'carrera' || a.tipo === 'finta';
}

export interface Fase {
  id: string;
  nombre: string;
  acciones: Accion[];
  /** Símbolos, textos y figuras que se muestran durante la fase. No se animan. */
  anotaciones: Anotacion[];
}

/** Longitud mínima (m) para que un trazo cuente como carrera. */
export const LARGO_MINIMO_CARRERA = 1;
/** Tolerancia (m) al simplificar el trazo a mano alzada. */
export const TOLERANCIA_TRAZO = 0.3;
/** En la finta se conserva más detalle del trazo para no perder los cambios de dirección. */
export const TOLERANCIA_FINTA = 0.15;

export function crearFase(numero: number): Fase {
  return { id: `fase-${numero}`, nombre: `Fase ${numero}`, acciones: [], anotaciones: [] };
}

/** Jugadores que intervienen en una acción. */
export function jugadoresDeAccion(a: Accion): string[] {
  if (a.tipo === 'pase') return [a.actorId, a.receptorId];
  if (a.tipo === 'tackle') return [a.actorId, a.objetivoId];
  return [a.actorId];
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
    const acciones = jugada.fases[i].acciones;
    for (const a of acciones) {
      if (esMovimiento(a)) pos.set(a.actorId, a.trayectoria[a.trayectoria.length - 1]);
    }
    // Los tackles se resuelven después: el placador termina donde termina su objetivo.
    const finales = new Map(pos);
    for (const a of acciones) {
      if (a.tipo === 'tackle') {
        const p = finales.get(a.objetivoId);
        if (p) pos.set(a.actorId, p);
      }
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
export function agregarCarrera(
  jugada: Jugada,
  indiceFase: number,
  actorId: string,
  trazo: Punto[],
  tipo: TipoMovimiento = 'carrera',
): Jugada {
  const fase = jugada.fases[indiceFase];
  const inicio = posicionesAlInicioDeFase(jugada, indiceFase).get(actorId);
  if (!fase || !inicio || trazo.length === 0) return jugada;
  const tolerancia = tipo === 'finta' ? TOLERANCIA_FINTA : TOLERANCIA_TRAZO;
  const completa = simplificarTrazo([inicio, ...trazo], tolerancia);
  if (largoTrayectoria(completa) < LARGO_MINIMO_CARRERA) return jugada;
  const accion: AccionCarrera = { id: nuevoId(fase, tipo), tipo, actorId, trayectoria: completa.slice(1) };
  return reemplazarMovimiento(jugada, indiceFase, accion);
}

/** Pone la acción que desplaza al actor, quitando la que tuviera antes en esa fase. */
function reemplazarMovimiento(jugada: Jugada, indiceFase: number, accion: Accion): Jugada {
  const fase = jugada.fases[indiceFase];
  const i = fase.acciones.findIndex((a) => CATALOGO_ACCIONES[a.tipo].mueveAlActor && a.actorId === accion.actorId);
  const acciones = fase.acciones.slice();
  if (i === -1) acciones.push(accion);
  else acciones[i] = accion;
  return reemplazarFase(jugada, indiceFase, { ...fase, acciones });
}

/** El actor placa a un rival. Reemplaza cualquier otro desplazamiento del actor en la fase. */
export function agregarTackle(jugada: Jugada, indiceFase: number, actorId: string, objetivoId: string): Jugada {
  const fase = jugada.fases[indiceFase];
  const actor = jugada.jugadores.find((j) => j.id === actorId);
  const objetivo = jugada.jugadores.find((j) => j.id === objetivoId);
  if (!fase || !actor || !objetivo || actor.equipo === objetivo.equipo) return jugada;
  const accion: AccionTackle = { id: nuevoId(fase, 'tackle'), tipo: 'tackle', actorId, objetivoId };
  return reemplazarMovimiento(jugada, indiceFase, accion);
}

/** El actor patea el balón a un punto. Una patada por pateador y fase (la nueva reemplaza). */
export function agregarPatada(
  jugada: Jugada,
  indiceFase: number,
  actorId: string,
  destino: Punto,
  variante: VariantePatada,
): Jugada {
  const fase = jugada.fases[indiceFase];
  if (!fase || !jugada.jugadores.some((j) => j.id === actorId)) return jugada;
  const accion: AccionPatada = { id: nuevoId(fase, 'patada'), tipo: 'patada', actorId, destino, variante };
  const acciones = fase.acciones.filter((a) => !(a.tipo === 'patada' && a.actorId === actorId));
  return reemplazarFase(jugada, indiceFase, { ...fase, acciones: [...acciones, accion] });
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
