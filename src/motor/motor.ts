import {
  posicionesAlInicioDeFase,
  trayectoriaCompleta,
  type AccionCarrera,
  type AccionPase,
} from '../modelo/acciones';
import { DESPLAZAMIENTO_BALON, distancia, type Jugada } from '../modelo/jugada';
import type { Punto } from '../modelo/tipos';

/**
 * Motor de animación. Todo es puro: a partir de la jugada se calcula una línea de tiempo,
 * y `estadoEn(linea, t)` devuelve dónde está cada jugador y el balón en el instante t.
 */

/** Velocidad de carrera por defecto (m/s). */
export const VELOCIDAD_CARRERA = 6;
/** Velocidad del balón en un pase (m/s). */
export const VELOCIDAD_PASE = 12;
/** Pausa al final de cada fase (s), para que se lea el resultado antes de la siguiente. */
export const PAUSA_FIN_DE_FASE = 0.6;

export interface TramoCarrera {
  accionId: string;
  actorId: string;
  puntos: Punto[];
  /** Tiempos absolutos de inicio y fin (s). */
  inicio: number;
  fin: number;
}

export interface TramoPase {
  accionId: string;
  actorId: string;
  receptorId: string;
  inicio: number;
  fin: number;
}

export interface FaseTemporal {
  indice: number;
  inicio: number;
  fin: number;
  carreras: TramoCarrera[];
  pases: TramoPase[];
  /** Posiciones al iniciar la fase. */
  posicionesIniciales: Map<string, Punto>;
  /** Balón al iniciar la fase. */
  balonInicial: EstadoBalonFijo;
}

export type EstadoBalonFijo = { portadorId: string } | { pos: Punto };

export interface LineaDeTiempo {
  fases: FaseTemporal[];
  duracion: number;
}

export interface EstadoAnimado {
  t: number;
  indiceFase: number;
  jugadores: Map<string, Punto>;
  balon: { pos: Punto; portadorId?: string; enVuelo: boolean };
}

function largo(puntos: Punto[]): number {
  let total = 0;
  for (let i = 1; i < puntos.length; i++) total += distancia(puntos[i - 1], puntos[i]);
  return total;
}

/** Punto a una fracción u (0..1) del recorrido de una polilínea, por distancia recorrida. */
export function puntoEnRecorrido(puntos: Punto[], u: number): Punto {
  if (puntos.length === 0) return { x: 0, y: 0 };
  if (puntos.length === 1 || u <= 0) return puntos[0];
  if (u >= 1) return puntos[puntos.length - 1];
  let objetivo = largo(puntos) * u;
  for (let i = 1; i < puntos.length; i++) {
    const tramo = distancia(puntos[i - 1], puntos[i]);
    if (objetivo <= tramo && tramo > 0) {
      const f = objetivo / tramo;
      return {
        x: puntos[i - 1].x + (puntos[i].x - puntos[i - 1].x) * f,
        y: puntos[i - 1].y + (puntos[i].y - puntos[i - 1].y) * f,
      };
    }
    objetivo -= tramo;
  }
  return puntos[puntos.length - 1];
}

function posicionEnFase(fase: FaseTemporal, id: string, t: number): Punto | undefined {
  const carrera = fase.carreras.find((c) => c.actorId === id);
  if (carrera) {
    const dur = carrera.fin - carrera.inicio;
    const u = dur > 0 ? (t - carrera.inicio) / dur : 1;
    return puntoEnRecorrido(carrera.puntos, Math.min(1, Math.max(0, u)));
  }
  return fase.posicionesIniciales.get(id);
}

/**
 * Calcula los tiempos de todas las acciones.
 * - Las carreras empiezan al iniciar la fase y duran largo / velocidad.
 * - Un pase se lanza para que llegue cuando el receptor termina su carrera, pero nunca antes de
 *   que el pasador tenga el balón. Los pases se encadenan en el orden en que el balón llega.
 * - Un pase cuyo pasador nunca recibe el balón en esa fase se ignora.
 */
export function calcularLineaDeTiempo(jugada: Jugada): LineaDeTiempo {
  const fases: FaseTemporal[] = [];
  let t0 = 0;
  let balon: EstadoBalonFijo = jugada.balon;

  jugada.fases.forEach((fase, indice) => {
    const posicionesIniciales = posicionesAlInicioDeFase(jugada, indice);
    const carreras: TramoCarrera[] = fase.acciones
      .filter((a): a is AccionCarrera => a.tipo === 'carrera')
      .map((a) => {
        const puntos = trayectoriaCompleta(jugada, indice, a);
        return { accionId: a.id, actorId: a.actorId, puntos, inicio: t0, fin: t0 + largo(puntos) / VELOCIDAD_CARRERA };
      });
    const temporal: FaseTemporal = {
      indice,
      inicio: t0,
      fin: t0,
      carreras,
      pases: [],
      posicionesIniciales,
      balonInicial: balon,
    };

    // Encadenar pases: en cada paso se elige, entre los pases del portador actual,
    // el que llegaría antes.
    const pendientes = fase.acciones.filter((a): a is AccionPase => a.tipo === 'pase');
    let portador = 'portadorId' in balon ? balon.portadorId : undefined;
    let tieneBalonDesde = t0;
    while (portador) {
      const candidatos = pendientes
        .filter((p) => p.actorId === portador)
        .map((p) => {
          const llegadaReceptor = temporal.carreras.find((c) => c.actorId === p.receptorId)?.fin ?? t0;
          const desde = posicionEnFase(temporal, p.actorId, llegadaReceptor)!;
          const hasta = posicionEnFase(temporal, p.receptorId, llegadaReceptor)!;
          const vuelo = distancia(desde, hasta) / VELOCIDAD_PASE;
          const inicio = Math.max(tieneBalonDesde, llegadaReceptor - vuelo);
          return { pase: p, inicio, fin: inicio + vuelo };
        })
        .sort((a, b) => a.fin - b.fin);
      const elegido = candidatos[0];
      if (!elegido) break;
      temporal.pases.push({
        accionId: elegido.pase.id,
        actorId: elegido.pase.actorId,
        receptorId: elegido.pase.receptorId,
        inicio: elegido.inicio,
        fin: elegido.fin,
      });
      pendientes.splice(pendientes.indexOf(elegido.pase), 1);
      portador = elegido.pase.receptorId;
      tieneBalonDesde = elegido.fin;
    }

    const finAcciones = Math.max(t0, ...carreras.map((c) => c.fin), ...temporal.pases.map((p) => p.fin));
    temporal.fin = finAcciones + PAUSA_FIN_DE_FASE;
    fases.push(temporal);

    const ultimoPase = temporal.pases[temporal.pases.length - 1];
    if (ultimoPase) balon = { portadorId: ultimoPase.receptorId };
    t0 = temporal.fin;
  });

  return { fases, duracion: t0 };
}

/** Índice de la fase que está en curso en el instante t. */
export function faseEn(linea: LineaDeTiempo, t: number): number {
  if (linea.fases.length === 0) return 0;
  const i = linea.fases.findIndex((f) => t < f.fin);
  return i === -1 ? linea.fases.length - 1 : i;
}

function conBalon(p: Punto): Punto {
  return { x: p.x + DESPLAZAMIENTO_BALON.x, y: p.y + DESPLAZAMIENTO_BALON.y };
}

/** Estado de jugadores y balón en el instante t (se limita al rango de la jugada). */
export function estadoEn(linea: LineaDeTiempo, t: number): EstadoAnimado {
  const tt = Math.min(Math.max(t, 0), linea.duracion);
  const indiceFase = faseEn(linea, tt);
  const fase = linea.fases[indiceFase];
  const jugadores = new Map<string, Punto>();
  if (!fase) return { t: tt, indiceFase, jugadores, balon: { pos: { x: 0, y: 0 }, enVuelo: false } };

  for (const id of fase.posicionesIniciales.keys()) {
    jugadores.set(id, posicionEnFase(fase, id, tt)!);
  }

  let portadorId = 'portadorId' in fase.balonInicial ? fase.balonInicial.portadorId : undefined;
  for (const pase of fase.pases) {
    if (tt < pase.inicio) break;
    if (tt < pase.fin) {
      const desde = conBalon(posicionEnFase(fase, pase.actorId, pase.inicio)!);
      const hasta = conBalon(posicionEnFase(fase, pase.receptorId, pase.fin)!);
      const u = (tt - pase.inicio) / (pase.fin - pase.inicio);
      return {
        t: tt,
        indiceFase,
        jugadores,
        balon: { pos: puntoEnRecorrido([desde, hasta], u), enVuelo: true },
      };
    }
    portadorId = pase.receptorId;
  }

  if (portadorId) {
    const p = jugadores.get(portadorId);
    if (p) return { t: tt, indiceFase, jugadores, balon: { pos: conBalon(p), portadorId, enVuelo: false } };
  }
  const suelto = 'pos' in fase.balonInicial ? fase.balonInicial.pos : { x: 0, y: 0 };
  return { t: tt, indiceFase, jugadores, balon: { pos: suelto, enVuelo: false } };
}
