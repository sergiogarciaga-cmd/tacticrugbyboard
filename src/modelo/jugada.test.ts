import { describe, expect, it } from 'vitest';
import { crearJugadaInicial, formacionInicial } from './formaciones';
import {
  idJugador,
  moverJugador,
  posicionBalon,
  RADIO_RECEPCION,
  soltarBalon,
  validarJugada,
  DESPLAZAMIENTO_BALON,
} from './jugada';
import { RUGBY_15 } from './modalidades';

const cancha = RUGBY_15.cancha;

describe('formación inicial de Rugby 15', () => {
  const jugadores = formacionInicial(RUGBY_15);

  it('tiene 15 jugadores por equipo, numerados del 1 al 15', () => {
    for (const equipo of ['ataque', 'defensa'] as const) {
      const nums = jugadores.filter((j) => j.equipo === equipo).map((j) => j.numero).sort((a, b) => a - b);
      expect(nums).toEqual(Array.from({ length: 15 }, (_, i) => i + 1));
    }
  });

  it('el ataque está en su mitad y la defensa en la otra', () => {
    for (const j of jugadores) {
      if (j.equipo === 'ataque') expect(j.pos.x).toBeLessThan(50);
      else expect(j.pos.x).toBeGreaterThan(50);
    }
  });

  it('la defensa es el reflejo del ataque', () => {
    const a = jugadores.find((j) => j.id === 'ataque-11')!;
    const d = jugadores.find((j) => j.id === 'defensa-11')!;
    expect(d.pos).toEqual({ x: 100 - a.pos.x, y: 70 - a.pos.y });
  });

  it('se escala a una cancha más pequeña', () => {
    const chica = { ...RUGBY_15, cancha: { ...cancha, largo: 50, ancho: 35 } };
    for (const j of formacionInicial(chica)) {
      expect(j.pos.x).toBeGreaterThanOrEqual(0);
      expect(j.pos.x).toBeLessThanOrEqual(50);
      expect(j.pos.y).toBeLessThanOrEqual(35);
    }
  });

  it('la jugada inicial es válida y el balón lo lleva el 9 del ataque', () => {
    const jugada = crearJugadaInicial(RUGBY_15);
    expect(validarJugada(jugada, cancha)).toEqual([]);
    expect(jugada.balon).toEqual({ portadorId: 'ataque-9' });
  });
});

describe('mover jugadores', () => {
  const jugada = crearJugadaInicial(RUGBY_15);

  it('mueve solo al jugador indicado y no modifica la jugada original', () => {
    const nueva = moverJugador(jugada, cancha, 'ataque-10', { x: 30, y: 30 });
    expect(nueva.jugadores.find((j) => j.id === 'ataque-10')!.pos).toEqual({ x: 30, y: 30 });
    expect(jugada.jugadores.find((j) => j.id === 'ataque-10')!.pos).not.toEqual({ x: 30, y: 30 });
    const otros = (j: typeof jugada) => j.jugadores.filter((x) => x.id !== 'ataque-10');
    expect(otros(nueva)).toEqual(otros(jugada));
  });

  it('no deja salir al jugador de la superficie de juego', () => {
    const nueva = moverJugador(jugada, cancha, 'ataque-10', { x: -40, y: 90 });
    expect(nueva.jugadores.find((j) => j.id === 'ataque-10')!.pos).toEqual({ x: -10, y: 70 });
  });

  it('ignora un jugador inexistente', () => {
    expect(moverJugador(jugada, cancha, 'ataque-99', { x: 1, y: 1 })).toBe(jugada);
  });

  it('el balón acompaña al portador cuando se mueve', () => {
    const nueva = moverJugador(jugada, cancha, 'ataque-9', { x: 20, y: 20 });
    expect(posicionBalon(nueva)).toEqual({ x: 20 + DESPLAZAMIENTO_BALON.x, y: 20 + DESPLAZAMIENTO_BALON.y });
  });
});

describe('soltar el balón', () => {
  const jugada = crearJugadaInicial(RUGBY_15);
  const apertura = jugada.jugadores.find((j) => j.id === idJugador('ataque', 10))!;

  it('cerca de un jugador, ese jugador lo recibe', () => {
    const p = { x: apertura.pos.x + RADIO_RECEPCION / 2, y: apertura.pos.y };
    expect(soltarBalon(jugada, cancha, p).balon).toEqual({ portadorId: 'ataque-10' });
  });

  it('lejos de todos, queda suelto en ese punto', () => {
    const nueva = soltarBalon(jugada, cancha, { x: 5, y: 65 });
    expect(nueva.balon).toEqual({ pos: { x: 5, y: 65 } });
    expect(posicionBalon(nueva)).toEqual({ x: 5, y: 65 });
  });

  it('elige al jugador más cercano si hay varios en el radio', () => {
    const base = moverJugador(jugada, cancha, 'ataque-12', { x: 70, y: 5 });
    const dos = moverJugador(base, cancha, 'ataque-13', { x: 71.5, y: 5 });
    expect(soltarBalon(dos, cancha, { x: 71, y: 5 }).balon).toEqual({ portadorId: 'ataque-13' });
  });

  it('fuera de la cancha, queda en el borde', () => {
    expect(soltarBalon(jugada, cancha, { x: 200, y: 35 }).balon).toEqual({ pos: { x: 110, y: 35 } });
  });
});

describe('validarJugada', () => {
  it('detecta un portador inexistente', () => {
    const jugada = { ...crearJugadaInicial(RUGBY_15), balon: { portadorId: 'nadie' } };
    expect(validarJugada(jugada, cancha)).toEqual(['El portador del balón no existe: nadie']);
  });
});
