import { describe, expect, it } from 'vitest';
import { agregarCarrera, agregarPase, crearFase } from '../modelo/acciones';
import { crearJugadaInicial } from '../modelo/formaciones';
import { moverJugador, type Jugada } from '../modelo/jugada';
import { RUGBY_15 } from '../modelo/modalidades';
import {
  calcularLineaDeTiempo,
  estadoEn,
  faseEn,
  PAUSA_FIN_DE_FASE,
  puntoEnRecorrido,
  VELOCIDAD_CARRERA,
  VELOCIDAD_PASE,
} from './motor';

const cancha = RUGBY_15.cancha;

/** Jugada controlada: 9 en (0,0), 10 en (10,0), 12 en (20,0), resto lejos. */
function escenario(): Jugada {
  let j = crearJugadaInicial(RUGBY_15);
  j = moverJugador(j, cancha, 'ataque-9', { x: 0, y: 30 });
  j = moverJugador(j, cancha, 'ataque-10', { x: 10, y: 30 });
  j = moverJugador(j, cancha, 'ataque-12', { x: 20, y: 30 });
  return j;
}

const cerca = (a: { x: number; y: number }, b: { x: number; y: number }) => {
  expect(a.x).toBeCloseTo(b.x, 5);
  expect(a.y).toBeCloseTo(b.y, 5);
};

describe('puntoEnRecorrido', () => {
  const ele = [{ x: 0, y: 0 }, { x: 10, y: 0 }, { x: 10, y: 10 }];
  it('avanza por distancia recorrida', () => {
    cerca(puntoEnRecorrido(ele, 0.25), { x: 5, y: 0 });
    cerca(puntoEnRecorrido(ele, 0.75), { x: 10, y: 5 });
  });
  it('se limita a los extremos', () => {
    expect(puntoEnRecorrido(ele, -1)).toEqual({ x: 0, y: 0 });
    expect(puntoEnRecorrido(ele, 2)).toEqual({ x: 10, y: 10 });
  });
});

describe('carreras', () => {
  const j = agregarCarrera(escenario(), 0, 'ataque-10', [{ x: 10, y: 18 }]);
  const linea = calcularLineaDeTiempo(j);
  const dur = 12 / VELOCIDAD_CARRERA;

  it('duran largo / velocidad y la fase añade una pausa final', () => {
    expect(linea.fases[0].carreras[0].fin).toBeCloseTo(dur);
    expect(linea.duracion).toBeCloseTo(dur + PAUSA_FIN_DE_FASE);
  });

  it('el jugador avanza a velocidad constante', () => {
    cerca(estadoEn(linea, 0).jugadores.get('ataque-10')!, { x: 10, y: 30 });
    cerca(estadoEn(linea, dur / 2).jugadores.get('ataque-10')!, { x: 10, y: 24 });
    cerca(estadoEn(linea, dur).jugadores.get('ataque-10')!, { x: 10, y: 18 });
    cerca(estadoEn(linea, 999).jugadores.get('ataque-10')!, { x: 10, y: 18 });
  });

  it('los jugadores sin carrera no se mueven', () => {
    cerca(estadoEn(linea, dur / 2).jugadores.get('ataque-12')!, { x: 20, y: 30 });
  });

  it('una fase vacía solo dura la pausa', () => {
    expect(calcularLineaDeTiempo(escenario()).duracion).toBeCloseTo(PAUSA_FIN_DE_FASE);
  });
});

describe('pases', () => {
  it('sin carrera del receptor, sale al iniciar la fase y el balón vuela', () => {
    const j = agregarPase(escenario(), 0, 'ataque-9', 'ataque-10');
    const linea = calcularLineaDeTiempo(j);
    const [pase] = linea.fases[0].pases;
    const vuelo = 10 / VELOCIDAD_PASE;
    expect(pase.inicio).toBeCloseTo(0);
    expect(pase.fin).toBeCloseTo(vuelo);
    const medio = estadoEn(linea, vuelo / 2);
    expect(medio.balon.enVuelo).toBe(true);
    expect(medio.balon.pos.x).toBeGreaterThan(1);
    expect(medio.balon.pos.x).toBeLessThan(10);
    const despues = estadoEn(linea, vuelo + 0.01);
    expect(despues.balon).toMatchObject({ portadorId: 'ataque-10', enVuelo: false });
  });

  it('llega cuando el receptor termina su carrera', () => {
    let j = agregarCarrera(escenario(), 0, 'ataque-10', [{ x: 10, y: 18 }]);
    j = agregarPase(j, 0, 'ataque-9', 'ataque-10');
    const linea = calcularLineaDeTiempo(j);
    const llegada = 12 / VELOCIDAD_CARRERA;
    const [pase] = linea.fases[0].pases;
    expect(pase.fin).toBeCloseTo(llegada);
    expect(pase.inicio).toBeLessThan(llegada);
    expect(estadoEn(linea, pase.inicio - 0.01).balon.portadorId).toBe('ataque-9');
    expect(estadoEn(linea, llegada + 0.01).balon.portadorId).toBe('ataque-10');
  });

  it('se encadenan: el segundo pase no sale antes de que llegue el primero', () => {
    let j = agregarPase(escenario(), 0, 'ataque-10', 'ataque-12'); // dibujado primero a propósito
    j = agregarPase(j, 0, 'ataque-9', 'ataque-10');
    const [p1, p2] = calcularLineaDeTiempo(j).fases[0].pases;
    expect(p1.actorId).toBe('ataque-9');
    expect(p2.actorId).toBe('ataque-10');
    expect(p2.inicio).toBeGreaterThanOrEqual(p1.fin - 1e-9);
  });

  it('se ignora un pase de quien nunca tiene el balón', () => {
    const j = agregarPase(escenario(), 0, 'ataque-12', 'ataque-10');
    expect(calcularLineaDeTiempo(j).fases[0].pases).toEqual([]);
  });
});

describe('varias fases', () => {
  function dosFases() {
    let j = escenario();
    j = { ...j, fases: [...j.fases, crearFase(2)] };
    j = agregarCarrera(j, 0, 'ataque-10', [{ x: 10, y: 18 }]);
    j = agregarPase(j, 0, 'ataque-9', 'ataque-10');
    j = agregarCarrera(j, 1, 'ataque-10', [{ x: 22, y: 18 }]);
    return j;
  }

  it('la segunda fase empieza donde terminó la primera', () => {
    const linea = calcularLineaDeTiempo(dosFases());
    const [f1, f2] = linea.fases;
    expect(f2.inicio).toBeCloseTo(f1.fin);
    expect(f2.carreras[0].inicio).toBeCloseTo(f1.fin);
    expect(linea.duracion).toBeCloseTo(f2.fin);
  });

  it('el balón pasa a la siguiente fase con su último receptor', () => {
    const linea = calcularLineaDeTiempo(dosFases());
    expect(linea.fases[1].balonInicial).toEqual({ portadorId: 'ataque-10' });
    const fin = estadoEn(linea, linea.duracion);
    cerca(fin.jugadores.get('ataque-10')!, { x: 22, y: 18 });
    expect(fin.balon.portadorId).toBe('ataque-10');
  });

  it('faseEn indica la fase en curso', () => {
    const linea = calcularLineaDeTiempo(dosFases());
    expect(faseEn(linea, 0)).toBe(0);
    expect(faseEn(linea, linea.fases[1].inicio + 0.01)).toBe(1);
    expect(faseEn(linea, linea.duracion + 5)).toBe(1);
  });
});

describe('balón suelto', () => {
  it('se queda en su sitio', () => {
    const j: Jugada = { ...escenario(), balon: { pos: { x: 50, y: 35 } } };
    const linea = calcularLineaDeTiempo(j);
    expect(estadoEn(linea, 0.2).balon).toEqual({ pos: { x: 50, y: 35 }, enVuelo: false });
  });
});
