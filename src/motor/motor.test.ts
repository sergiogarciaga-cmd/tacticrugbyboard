import { describe, expect, it } from 'vitest';
import { agregarCarrera, agregarPase, agregarPatada, agregarTackle, crearFase } from '../modelo/acciones';
import { crearJugadaInicial } from '../modelo/formaciones';
import { moverJugador, type Jugada } from '../modelo/jugada';
import { RUGBY_15 } from '../modelo/modalidades';
import {
  calcularLineaDeTiempo,
  estadoEn,
  faseEn,
  PAUSA_FIN_DE_FASE,
  PATADAS,
  VELOCIDAD_TACKLE,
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
    const [pase] = linea.fases[0].eventosBalon;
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
    const [pase] = linea.fases[0].eventosBalon;
    expect(pase.fin).toBeCloseTo(llegada);
    expect(pase.inicio).toBeLessThan(llegada);
    expect(estadoEn(linea, pase.inicio - 0.01).balon.portadorId).toBe('ataque-9');
    expect(estadoEn(linea, llegada + 0.01).balon.portadorId).toBe('ataque-10');
  });

  it('se encadenan: el segundo pase no sale antes de que llegue el primero', () => {
    let j = agregarPase(escenario(), 0, 'ataque-10', 'ataque-12'); // dibujado primero a propósito
    j = agregarPase(j, 0, 'ataque-9', 'ataque-10');
    const [p1, p2] = calcularLineaDeTiempo(j).fases[0].eventosBalon;
    expect(p1.actorId).toBe('ataque-9');
    expect(p2.actorId).toBe('ataque-10');
    expect(p2.inicio).toBeGreaterThanOrEqual(p1.fin - 1e-9);
  });

  it('se ignora un pase de quien nunca tiene el balón', () => {
    const j = agregarPase(escenario(), 0, 'ataque-12', 'ataque-10');
    expect(calcularLineaDeTiempo(j).fases[0].eventosBalon).toEqual([]);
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
    expect(estadoEn(linea, 0.2).balon).toEqual({ pos: { x: 50, y: 35 }, enVuelo: false, altura: 0 });
  });
});

describe('finta', () => {
  it('se anima como una carrera siguiendo los cambios de dirección', () => {
    const j = agregarCarrera(escenario(), 0, 'ataque-10', [{ x: 13, y: 26 }, { x: 10, y: 22 }], 'finta');
    const linea = calcularLineaDeTiempo(j);
    expect(linea.fases[0].carreras[0].tipo).toBe('finta');
    const fin = linea.fases[0].carreras[0].fin;
    cerca(estadoEn(linea, fin).jugadores.get('ataque-10')!, { x: 10, y: 22 });
    cerca(estadoEn(linea, fin * 0.5).jugadores.get('ataque-10')!, { x: 13, y: 26 });
  });
});

describe('tackle', () => {
  it('el placador llega al objetivo cuando este termina su carrera', () => {
    let j = moverJugador(escenario(), cancha, 'defensa-10', { x: 10, y: 8 });
    j = agregarCarrera(j, 0, 'ataque-10', [{ x: 10, y: 18 }]); // 12 m -> 2 s
    j = agregarTackle(j, 0, 'defensa-10', 'ataque-10'); // 10 m a 7 m/s -> 1,43 s
    const linea = calcularLineaDeTiempo(j);
    const [placaje] = linea.fases[0].placajes;
    expect(placaje.fin).toBeCloseTo(2);
    expect(placaje.punto).toEqual({ x: 10, y: 18 });
    // Antes de salir sigue en su sitio; al final está sobre el objetivo.
    cerca(estadoEn(linea, 0.3).jugadores.get('defensa-10')!, { x: 10, y: 8 });
    cerca(estadoEn(linea, 2).jugadores.get('defensa-10')!, { x: 10, y: 18 });
    expect(estadoEn(linea, 1.9).placajes).toHaveLength(0);
    expect(estadoEn(linea, 2.01).placajes).toHaveLength(1);
  });

  it('si el placador está lejos, llega tarde pero llega', () => {
    let j = moverJugador(escenario(), cancha, 'defensa-10', { x: 10, y: 60 });
    j = agregarTackle(j, 0, 'defensa-10', 'ataque-10'); // objetivo quieto en (10,30)
    const [placaje] = calcularLineaDeTiempo(j).fases[0].placajes;
    expect(placaje.fin).toBeCloseTo(30 / VELOCIDAD_TACKLE);
  });

  it('en la fase siguiente el placador parte del punto del tackle', () => {
    let j = agregarTackle(escenario(), 0, 'defensa-10', 'ataque-10');
    j = { ...j, fases: [...j.fases, crearFase(2)] };
    expect(calcularLineaDeTiempo(j).fases[1].posicionesIniciales.get('defensa-10')).toEqual({ x: 10, y: 30 });
  });
});

describe('patadas', () => {
  it('sin receptor, el balón queda suelto donde cae', () => {
    const j = agregarPatada(escenario(), 0, 'ataque-9', { x: 55, y: 2 }, 'grubber');
    const linea = calcularLineaDeTiempo(j);
    const [ev] = linea.fases[0].eventosBalon;
    expect(ev.tipo).toBe('patada');
    expect(ev.inicio).toBeCloseTo(0);
    expect(ev.fin).toBeCloseTo(PATADAS.grubber.vuelo(distanciaDesdeConBalon({ x: 0, y: 30 }, { x: 55, y: 2 })));
    expect(estadoEn(linea, linea.duracion).balon).toEqual({ pos: { x: 55, y: 2 }, enVuelo: false, altura: 0 });
  });

  it('el grubber va por el suelo y el box kick sube', () => {
    const g = calcularLineaDeTiempo(agregarPatada(escenario(), 0, 'ataque-9', { x: 30, y: 30 }, 'grubber'));
    const b = calcularLineaDeTiempo(agregarPatada(escenario(), 0, 'ataque-9', { x: 30, y: 30 }, 'box'));
    const medio = (l: typeof g) => (l.fases[0].eventosBalon[0].inicio + l.fases[0].eventosBalon[0].fin) / 2;
    expect(estadoEn(g, medio(g)).balon.altura).toBe(0);
    expect(estadoEn(b, medio(b)).balon.altura).toBeCloseTo(PATADAS.box.altura);
  });

  it('cross kick: la recibe quien termina su carrera cerca del destino, al llegar', () => {
    let j = agregarCarrera(escenario(), 0, 'ataque-12', [{ x: 20, y: 6 }]); // 24 m -> 4 s
    j = agregarPatada(j, 0, 'ataque-9', { x: 20.5, y: 6.5 }, 'cruzada');
    const linea = calcularLineaDeTiempo(j);
    const [ev] = linea.fases[0].eventosBalon;
    expect(ev.tipo === 'patada' && ev.receptorId).toBe('ataque-12');
    expect(ev.fin).toBeCloseTo(4);
    expect(estadoEn(linea, linea.duracion).balon.portadorId).toBe('ataque-12');
  });

  it('se encadena después de un pase', () => {
    let j = agregarPase(escenario(), 0, 'ataque-9', 'ataque-10');
    j = agregarPatada(j, 0, 'ataque-10', { x: 50, y: 30 }, 'box');
    const [p, k] = calcularLineaDeTiempo(j).fases[0].eventosBalon;
    expect(p.tipo).toBe('pase');
    expect(k.tipo).toBe('patada');
    expect(k.inicio).toBeGreaterThanOrEqual(p.fin - 1e-9);
  });

  it('el balón suelto pasa a la fase siguiente', () => {
    let j = agregarPatada(escenario(), 0, 'ataque-9', { x: 55, y: 2 }, 'grubber');
    j = { ...j, fases: [...j.fases, crearFase(2)] };
    expect(calcularLineaDeTiempo(j).fases[1].balonInicial).toEqual({ pos: { x: 55, y: 2 } });
  });
});

function distanciaDesdeConBalon(a: { x: number; y: number }, b: { x: number; y: number }) {
  return Math.hypot(a.x - b.x, a.y - b.y);
}
