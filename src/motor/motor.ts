import {
  esMovimiento,
  posicionesAlInicioDeFase,
  trayectoriaCompleta,
  type AccionPase,
  type AccionPatada,
  type AccionTackle,
  type TipoMovimiento,
  type VariantePatada,
} from '../modelo/acciones';
import { DESPLAZAMIENTO_BALON, distancia, RADIO_RECEPCION, type Jugada } from '../modelo/jugada';
import type { Punto } from '../modelo/tipos';

/**
 * Motor de animación. Todo es puro: a partir de la jugada se calcula una línea de tiempo,
 * y `estadoEn(linea, t)` devuelve dónde está cada jugador y el balón en el instante t.
 */

/** Velocidad de carrera por defecto (m/s). */
export const VELOCIDAD_CARRERA = 6;
/** Velocidad del placador al ir al tackle (m/s). */
export const VELOCIDAD_TACKLE = 7;
/** Velocidad del balón en un pase (m/s). */
export const VELOCIDAD_PASE = 12;
/** Pausa al final de cada fase (s), para que se lea el resultado antes de la siguiente. */
export const PAUSA_FIN_DE_FASE = 0.6;

/** Duración del vuelo de cada tipo de patada según la distancia (s) y altura máxima (m). */
export const PATADAS: Record<VariantePatada, { vuelo: (d: number) => number; altura: number }> = {
  grubber: { vuelo: (d) => d / 10, altura: 0 },
  box: { vuelo: (d) => Math.max(1.8, d / 12), altura: 12 },
  cruzada: { vuelo: (d) => 0.6 + d / 16, altura: 7 },
};

export interface TramoCarrera {
  accionId: string;
  actorId: string;
  tipo: TipoMovimiento | 'tackle';
  puntos: Punto[];
  /** Tiempos absolutos de inicio y fin (s). */
  inicio: number;
  fin: number;
}

export interface TramoPase {
  tipo: 'pase';
  accionId: string;
  actorId: string;
  receptorId: string;
  inicio: number;
  fin: number;
}

export interface TramoPatada {
  tipo: 'patada';
  accionId: string;
  actorId: string;
  variante: VariantePatada;
  destino: Punto;
  /** Quien recibe el balón al caer, si alguien termina la fase cerca del destino. */
  receptorId?: string;
  inicio: number;
  fin: number;
}

export type EventoBalon = TramoPase | TramoPatada;

export interface Placaje {
  accionId: string;
  actorId: string;
  objetivoId: string;
  punto: Punto;
  /** Instante del contacto. */
  fin: number;
}

export type EstadoBalonFijo = { portadorId: string } | { pos: Punto };

export interface FaseTemporal {
  indice: number;
  inicio: number;
  fin: number;
  carreras: TramoCarrera[];
  /** Pases y patadas en el orden en que se mueve el balón. */
  eventosBalon: EventoBalon[];
  placajes: Placaje[];
  /** Posiciones al iniciar la fase. */
  posicionesIniciales: Map<string, Punto>;
  /** Balón al iniciar la fase. */
  balonInicial: EstadoBalonFijo;
}

export interface LineaDeTiempo {
  fases: FaseTemporal[];
  duracion: number;
}

export interface EstadoAnimado {
  t: number;
  indiceFase: number;
  jugadores: Map<string, Punto>;
  balon: { pos: Punto; portadorId?: string; enVuelo: boolean; altura: number };
  /** Tackles que ya se produjeron en la fase en curso. */
  placajes: Placaje[];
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

function finDeMovimiento(fase: FaseTemporal, id: string): number {
  return fase.carreras.find((c) => c.actorId === id)?.fin ?? fase.inicio;
}

interface Candidato {
  evento: EventoBalon;
  accion: AccionPase | AccionPatada;
}

/**
 * Calcula los tiempos de todas las acciones.
 * - Carreras y fintas empiezan al iniciar la fase y duran largo / velocidad.
 * - El placador sale para llegar al objetivo cuando este termina su recorrido (o lo antes posible).
 * - Un pase se lanza para que llegue cuando el receptor termina su carrera, nunca antes de que el
 *   pasador tenga el balón. Las patadas siguen la misma regla con quien las recibe; si nadie,
 *   salen en cuanto el pateador tiene el balón y este queda suelto donde cae.
 * - Los pases y patadas se encadenan en el orden en que llega el balón; los que nunca
 *   alcanzan al portador se ignoran.
 */
export function calcularLineaDeTiempo(jugada: Jugada): LineaDeTiempo {
  const fases: FaseTemporal[] = [];
  let t0 = 0;
  let balon: EstadoBalonFijo = jugada.balon;

  jugada.fases.forEach((fase, indice) => {
    const posicionesIniciales = posicionesAlInicioDeFase(jugada, indice);
    const temporal: FaseTemporal = {
      indice,
      inicio: t0,
      fin: t0,
      carreras: [],
      eventosBalon: [],
      placajes: [],
      posicionesIniciales,
      balonInicial: balon,
    };

    for (const a of fase.acciones) {
      if (!esMovimiento(a)) continue;
      const puntos = trayectoriaCompleta(jugada, indice, a);
      temporal.carreras.push({
        accionId: a.id,
        actorId: a.actorId,
        tipo: a.tipo,
        puntos,
        inicio: t0,
        fin: t0 + largo(puntos) / VELOCIDAD_CARRERA,
      });
    }

    // Tackles: después de las carreras, porque dependen de dónde termina el objetivo.
    for (const a of fase.acciones.filter((x): x is AccionTackle => x.tipo === 'tackle')) {
      const desde = posicionesIniciales.get(a.actorId);
      const objetivo = temporal.carreras.find((c) => c.actorId === a.objetivoId);
      const punto = objetivo ? objetivo.puntos[objetivo.puntos.length - 1] : posicionesIniciales.get(a.objetivoId);
      if (!desde || !punto) continue;
      const dur = distancia(desde, punto) / VELOCIDAD_TACKLE;
      const fin = Math.max(t0 + dur, objetivo?.fin ?? t0);
      temporal.carreras.push({ accionId: a.id, actorId: a.actorId, tipo: 'tackle', puntos: [desde, punto], inicio: fin - dur, fin });
      temporal.placajes.push({ accionId: a.id, actorId: a.actorId, objetivoId: a.objetivoId, punto, fin });
    }

    const finales = new Map([...posicionesIniciales.keys()].map((id) => [id, posicionEnFase(temporal, id, Infinity)!]));

    // Encadenar pases y patadas: en cada paso se elige, entre las acciones del portador actual,
    // la que haría llegar antes el balón.
    const pendientes = fase.acciones.filter(
      (a): a is AccionPase | AccionPatada => a.tipo === 'pase' || a.tipo === 'patada',
    );
    let portador = 'portadorId' in balon ? balon.portadorId : undefined;
    let tieneBalonDesde = t0;
    let balonFinal: EstadoBalonFijo = balon;
    while (portador) {
      const candidatos: Candidato[] = [];
      for (const a of pendientes) {
        if (a.actorId !== portador) continue;
        if (a.tipo === 'pase') {
          const llegada = finDeMovimiento(temporal, a.receptorId);
          const desde = posicionEnFase(temporal, a.actorId, llegada)!;
          const hasta = finales.get(a.receptorId)!;
          const vuelo = distancia(desde, hasta) / VELOCIDAD_PASE;
          const inicio = Math.max(tieneBalonDesde, llegada - vuelo);
          candidatos.push({
            accion: a,
            evento: { tipo: 'pase', accionId: a.id, actorId: a.actorId, receptorId: a.receptorId, inicio, fin: inicio + vuelo },
          });
        } else {
          let receptorId: string | undefined;
          let mejor = RADIO_RECEPCION * 1.5;
          for (const [id, p] of finales) {
            const d = distancia(p, a.destino);
            if (id !== a.actorId && d <= mejor) {
              receptorId = id;
              mejor = d;
            }
          }
          const desde = posicionEnFase(temporal, a.actorId, tieneBalonDesde)!;
          const vuelo = PATADAS[a.variante].vuelo(distancia(desde, a.destino));
          const llegada = receptorId ? finDeMovimiento(temporal, receptorId) : tieneBalonDesde;
          const inicio = Math.max(tieneBalonDesde, llegada - vuelo);
          candidatos.push({
            accion: a,
            evento: {
              tipo: 'patada',
              accionId: a.id,
              actorId: a.actorId,
              variante: a.variante,
              destino: a.destino,
              receptorId,
              inicio,
              fin: inicio + vuelo,
            },
          });
        }
      }
      candidatos.sort((x, y) => x.evento.fin - y.evento.fin);
      const elegido = candidatos[0];
      if (!elegido) break;
      temporal.eventosBalon.push(elegido.evento);
      pendientes.splice(pendientes.indexOf(elegido.accion), 1);
      tieneBalonDesde = elegido.evento.fin;
      portador = elegido.evento.receptorId;
      balonFinal = portador ? { portadorId: portador } : { pos: (elegido.evento as TramoPatada).destino };
    }

    const finAcciones = Math.max(
      t0,
      ...temporal.carreras.map((c) => c.fin),
      ...temporal.eventosBalon.map((e) => e.fin),
    );
    temporal.fin = finAcciones + PAUSA_FIN_DE_FASE;
    fases.push(temporal);
    balon = balonFinal;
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
  if (!fase) {
    return { t: tt, indiceFase, jugadores, balon: { pos: { x: 0, y: 0 }, enVuelo: false, altura: 0 }, placajes: [] };
  }

  for (const id of fase.posicionesIniciales.keys()) {
    jugadores.set(id, posicionEnFase(fase, id, tt)!);
  }
  const placajes = fase.placajes.filter((p) => tt >= p.fin);
  const base = { t: tt, indiceFase, jugadores, placajes };

  let balon: EstadoBalonFijo = fase.balonInicial;
  for (const ev of fase.eventosBalon) {
    if (tt < ev.inicio) break;
    if (tt < ev.fin) {
      const u = (tt - ev.inicio) / (ev.fin - ev.inicio);
      const desde = conBalon(posicionEnFase(fase, ev.actorId, ev.inicio)!);
      if (ev.tipo === 'pase') {
        const hasta = conBalon(posicionEnFase(fase, ev.receptorId, ev.fin)!);
        return { ...base, balon: { pos: puntoEnRecorrido([desde, hasta], u), enVuelo: true, altura: 0 } };
      }
      const altura = 4 * PATADAS[ev.variante].altura * u * (1 - u);
      return { ...base, balon: { pos: puntoEnRecorrido([desde, ev.destino], u), enVuelo: true, altura } };
    }
    balon = ev.receptorId ? { portadorId: ev.receptorId } : { pos: (ev as TramoPatada).destino };
  }

  if ('portadorId' in balon) {
    const p = jugadores.get(balon.portadorId);
    if (p) return { ...base, balon: { pos: conBalon(p), portadorId: balon.portadorId, enVuelo: false, altura: 0 } };
    return { ...base, balon: { pos: { x: 0, y: 0 }, enVuelo: false, altura: 0 } };
  }
  return { ...base, balon: { pos: balon.pos, enVuelo: false, altura: 0 } };
}
