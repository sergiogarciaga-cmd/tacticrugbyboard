import { limitarALimites } from './cancha';
import type { Jugada } from './jugada';
import type { CanchaConfig, Punto } from './tipos';

/**
 * Anotaciones de una fase: símbolos tácticos, textos y figuras libres. Se dibujan sobre la
 * cancha durante su fase, pero no mueven jugadores ni balón.
 */

export type TipoSimbolo = 'ruck' | 'maul' | 'scrum' | 'lineout' | 'contacto';

export const NOMBRES_SIMBOLO: Record<TipoSimbolo, string> = {
  ruck: 'Ruck',
  maul: 'Maul',
  scrum: 'Scrum',
  lineout: 'Line-out',
  contacto: 'Punto de encuentro',
};

export interface AnotacionSimbolo {
  id: string;
  tipo: 'simbolo';
  simbolo: TipoSimbolo;
  pos: Punto;
}

export interface AnotacionTexto {
  id: string;
  tipo: 'texto';
  pos: Punto;
  texto: string;
}

export interface AnotacionFigura {
  id: string;
  tipo: 'figura';
  /** Trazo a mano alzada, en metros. */
  puntos: Punto[];
}

export type Anotacion = AnotacionSimbolo | AnotacionTexto | AnotacionFigura;

/** Distribuye Omit sobre la unión, para crear anotaciones sin id. */
export type NuevaAnotacion = Anotacion extends infer A ? (A extends Anotacion ? Omit<A, 'id'> : never) : never;

/** Largo máximo de un texto, para que no tape la cancha. */
export const LARGO_MAXIMO_TEXTO = 60;

/** Punto de referencia de una anotación (para moverla o elegirla). */
export function anclaDe(a: Anotacion): Punto {
  return a.tipo === 'figura' ? a.puntos[0] : a.pos;
}

function conAnotaciones(jugada: Jugada, indiceFase: number, f: (actuales: Anotacion[]) => Anotacion[]): Jugada {
  const fase = jugada.fases[indiceFase];
  if (!fase) return jugada;
  const anotaciones = f(fase.anotaciones ?? []);
  return { ...jugada, fases: jugada.fases.map((x, i) => (i === indiceFase ? { ...x, anotaciones } : x)) };
}

export function agregarAnotacion(
  jugada: Jugada,
  cancha: CanchaConfig,
  indiceFase: number,
  nueva: NuevaAnotacion,
): Jugada {
  const fase = jugada.fases[indiceFase];
  if (!fase) return jugada;
  let anotacion: NuevaAnotacion;
  if (nueva.tipo === 'texto') {
    const texto = nueva.texto.trim().slice(0, LARGO_MAXIMO_TEXTO);
    if (!texto) return jugada;
    anotacion = { ...nueva, texto, pos: limitarALimites(cancha, nueva.pos) };
  } else if (nueva.tipo === 'figura') {
    if (nueva.puntos.length < 2) return jugada;
    anotacion = { ...nueva, puntos: nueva.puntos.map((p) => limitarALimites(cancha, p)) };
  } else {
    anotacion = { ...nueva, pos: limitarALimites(cancha, nueva.pos) };
  }
  const usados = new Set((fase.anotaciones ?? []).map((a) => a.id));
  let n = usados.size + 1;
  while (usados.has(`${fase.id}-nota-${n}`)) n++;
  const conId = { ...anotacion, id: `${fase.id}-nota-${n}` } as Anotacion;
  return conAnotaciones(jugada, indiceFase, (actuales) => [...actuales, conId]);
}

/** Mueve una anotación para que su ancla quede en `destino`. Una figura se desplaza entera. */
export function moverAnotacion(
  jugada: Jugada,
  cancha: CanchaConfig,
  indiceFase: number,
  id: string,
  destino: Punto,
): Jugada {
  const actual = jugada.fases[indiceFase]?.anotaciones?.find((a) => a.id === id);
  if (!actual) return jugada;
  const d = limitarALimites(cancha, destino);
  let movida: Anotacion;
  if (actual.tipo === 'figura') {
    const dx = d.x - actual.puntos[0].x;
    const dy = d.y - actual.puntos[0].y;
    movida = { ...actual, puntos: actual.puntos.map((p) => limitarALimites(cancha, { x: p.x + dx, y: p.y + dy })) };
  } else {
    movida = { ...actual, pos: d };
  }
  return conAnotaciones(jugada, indiceFase, (actuales) => actuales.map((a) => (a.id === id ? movida : a)));
}

export function eliminarAnotacion(jugada: Jugada, indiceFase: number, id: string): Jugada {
  const actuales = jugada.fases[indiceFase]?.anotaciones ?? [];
  if (!actuales.some((a) => a.id === id)) return jugada;
  return conAnotaciones(jugada, indiceFase, (xs) => xs.filter((a) => a.id !== id));
}
