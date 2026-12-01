import { describe, expect, it } from 'vitest';
import {
  agregarCarrera,
  agregarFase,
  agregarPatada,
  agregarTackle,
  eliminarFase,
  agregarPase,
  CATALOGO_ACCIONES,
  crearFase,
  eliminarAccion,
  largoTrayectoria,
  limpiarFase,
  posicionesAlFinalDeFase,
  posicionesAlInicioDeFase,
  segmentoPase,
  simplificarTrazo,
  trayectoriaCompleta,
  type AccionCarrera,
} from './acciones';
import { crearJugadaInicial } from './formaciones';
import { moverJugador, validarJugada, type Jugada } from './jugada';
import { RUGBY_15 } from './modalidades';

const cancha = RUGBY_15.cancha;
const base = (): Jugada => crearJugadaInicial(RUGBY_15);
const posDe = (j: Jugada, id: string) => j.jugadores.find((x) => x.id === id)!.pos;

describe('simplificarTrazo', () => {
  it('reduce una línea casi recta a sus extremos', () => {
    const recta = Array.from({ length: 20 }, (_, i) => ({ x: i, y: i % 2 === 0 ? 0 : 0.05 }));
    expect(simplificarTrazo(recta)).toEqual([{ x: 0, y: 0 }, { x: 19, y: 0.05 }]);
  });

  it('conserva las esquinas de un cambio de dirección', () => {
    const ele = [
      ...Array.from({ length: 11 }, (_, i) => ({ x: i, y: 0 })),
      ...Array.from({ length: 10 }, (_, i) => ({ x: 10, y: i + 1 })),
    ];
    expect(simplificarTrazo(ele)).toEqual([{ x: 0, y: 0 }, { x: 10, y: 0 }, { x: 10, y: 10 }]);
  });

  it('no altera trazos de uno o dos puntos', () => {
    expect(simplificarTrazo([{ x: 1, y: 1 }])).toEqual([{ x: 1, y: 1 }]);
  });
});

describe('largoTrayectoria', () => {
  it('suma los tramos', () => {
    expect(largoTrayectoria([{ x: 0, y: 0 }, { x: 3, y: 4 }, { x: 3, y: 10 }])).toBe(11);
  });
});

describe('carreras', () => {
  it('se agregan a la fase con el inicio en la posición del jugador', () => {
    const j0 = base();
    const inicio = posDe(j0, 'ataque-10');
    const j = agregarCarrera(j0, 0, 'ataque-10', [{ x: inicio.x + 5, y: inicio.y }, { x: inicio.x + 10, y: inicio.y }]);
    const [accion] = j.fases[0].acciones as AccionCarrera[];
    expect(accion.tipo).toBe('carrera');
    expect(accion.actorId).toBe('ataque-10');
    expect(accion.trayectoria).toEqual([{ x: inicio.x + 10, y: inicio.y }]);
    expect(trayectoriaCompleta(j, 0, accion)).toEqual([inicio, { x: inicio.x + 10, y: inicio.y }]);
    expect(j0.fases[0].acciones).toHaveLength(0);
  });

  it('un trazo demasiado corto no crea nada', () => {
    const j0 = base();
    const p = posDe(j0, 'ataque-10');
    expect(agregarCarrera(j0, 0, 'ataque-10', [{ x: p.x + 0.4, y: p.y }])).toBe(j0);
  });

  it('una segunda carrera del mismo jugador en la fase reemplaza a la primera', () => {
    let j = base();
    j = agregarCarrera(j, 0, 'ataque-10', [{ x: 40, y: 27 }]);
    j = agregarCarrera(j, 0, 'ataque-10', [{ x: 34, y: 40 }]);
    expect(j.fases[0].acciones).toHaveLength(1);
    expect((j.fases[0].acciones[0] as AccionCarrera).trayectoria).toEqual([{ x: 34, y: 40 }]);
  });

  it('sigue al jugador si se cambia su posición inicial', () => {
    let j = agregarCarrera(base(), 0, 'ataque-10', [{ x: 45, y: 27 }]);
    j = moverJugador(j, cancha, 'ataque-10', { x: 30, y: 30 });
    const accion = j.fases[0].acciones[0] as AccionCarrera;
    expect(trayectoriaCompleta(j, 0, accion)).toEqual([{ x: 30, y: 30 }, { x: 45, y: 27 }]);
  });

  it('el final de una fase es el inicio de la siguiente', () => {
    let j = base();
    j = { ...j, fases: [...j.fases, crearFase(2)] };
    j = agregarCarrera(j, 0, 'ataque-10', [{ x: 45, y: 27 }]);
    expect(posicionesAlFinalDeFase(j, 0).get('ataque-10')).toEqual({ x: 45, y: 27 });
    expect(posicionesAlInicioDeFase(j, 1).get('ataque-10')).toEqual({ x: 45, y: 27 });
    j = agregarCarrera(j, 1, 'ataque-10', [{ x: 55, y: 20 }]);
    const segunda = j.fases[1].acciones[0] as AccionCarrera;
    expect(trayectoriaCompleta(j, 1, segunda)[0]).toEqual({ x: 45, y: 27 });
    // Los demás jugadores siguen en su sitio.
    expect(posicionesAlInicioDeFase(j, 1).get('ataque-12')).toEqual(posDe(j, 'ataque-12'));
  });

  it('ignora fases o jugadores inexistentes', () => {
    const j = base();
    expect(agregarCarrera(j, 5, 'ataque-10', [{ x: 1, y: 1 }])).toBe(j);
    expect(agregarCarrera(j, 0, 'ataque-99', [{ x: 1, y: 1 }])).toBe(j);
  });
});

describe('pases', () => {
  it('se agregan entre compañeros', () => {
    const j = agregarPase(base(), 0, 'ataque-9', 'ataque-10');
    expect(j.fases[0].acciones).toEqual([
      { id: 'fase-1-pase-1', tipo: 'pase', actorId: 'ataque-9', receptorId: 'ataque-10' },
    ]);
  });

  it('no se permiten a un rival, a uno mismo ni repetidos', () => {
    const j0 = base();
    expect(agregarPase(j0, 0, 'ataque-9', 'defensa-10')).toBe(j0);
    expect(agregarPase(j0, 0, 'ataque-9', 'ataque-9')).toBe(j0);
    const j1 = agregarPase(j0, 0, 'ataque-9', 'ataque-10');
    expect(agregarPase(j1, 0, 'ataque-9', 'ataque-10')).toBe(j1);
  });

  it('va del final de la carrera del pasador al final de la del receptor', () => {
    let j = base();
    j = agregarCarrera(j, 0, 'ataque-10', [{ x: 40, y: 25 }]);
    j = agregarPase(j, 0, 'ataque-9', 'ataque-10');
    const pase = j.fases[0].acciones.find((a) => a.tipo === 'pase')!;
    expect(pase.tipo === 'pase' && segmentoPase(j, 0, pase)).toEqual([posDe(j, 'ataque-9'), { x: 40, y: 25 }]);
  });
});

describe('borrar acciones', () => {
  it('elimina una acción por id y deja el resto', () => {
    let j = agregarCarrera(base(), 0, 'ataque-10', [{ x: 45, y: 27 }]);
    j = agregarPase(j, 0, 'ataque-9', 'ataque-10');
    const sinCarrera = eliminarAccion(j, 0, j.fases[0].acciones[0].id);
    expect(sinCarrera.fases[0].acciones.map((a) => a.tipo)).toEqual(['pase']);
    expect(eliminarAccion(j, 0, 'no-existe')).toBe(j);
  });

  it('limpia todas las acciones de la fase', () => {
    let j = agregarCarrera(base(), 0, 'ataque-10', [{ x: 45, y: 27 }]);
    j = agregarPase(j, 0, 'ataque-9', 'ataque-10');
    expect(limpiarFase(j, 0).fases[0].acciones).toEqual([]);
  });

  it('los ids no se repiten tras borrar y volver a agregar', () => {
    let j = agregarPase(base(), 0, 'ataque-9', 'ataque-10');
    j = agregarPase(j, 0, 'ataque-10', 'ataque-12');
    j = eliminarAccion(j, 0, 'fase-1-pase-1');
    j = agregarPase(j, 0, 'ataque-12', 'ataque-13');
    const ids = j.fases[0].acciones.map((a) => a.id);
    expect(new Set(ids).size).toBe(ids.length);
  });
});

describe('catálogo y validación', () => {
  it('cada tipo de acción tiene nombre y trazo', () => {
    expect(CATALOGO_ACCIONES.carrera.trazo).toBe('continuo');
    expect(CATALOGO_ACCIONES.pase.trazo).toBe('discontinuo');
  });

  it('validarJugada detecta acciones con jugadores inexistentes', () => {
    const j = base();
    const mala: Jugada = {
      ...j,
      fases: [{ ...j.fases[0], acciones: [{ id: 'x', tipo: 'pase', actorId: 'ataque-9', receptorId: 'fantasma' }] }],
    };
    expect(validarJugada(mala, cancha)).toEqual(['La acción x usa un jugador inexistente: fantasma']);
  });
});

describe('fases', () => {
  it('agrega fases con ids únicos y nombres correlativos', () => {
    let j = agregarFase(agregarFase(base()));
    expect(j.fases.map((f) => f.nombre)).toEqual(['Fase 1', 'Fase 2', 'Fase 3']);
    j = eliminarFase(j, 1);
    expect(j.fases.map((f) => f.nombre)).toEqual(['Fase 1', 'Fase 2']);
    j = agregarFase(j);
    const ids = j.fases.map((f) => f.id);
    expect(new Set(ids).size).toBe(3);
  });

  it('no elimina la última fase', () => {
    const j = base();
    expect(eliminarFase(j, 0)).toBe(j);
  });

  it('al eliminar una fase, la siguiente empieza donde terminaba la anterior', () => {
    let j = agregarFase(agregarFase(base()));
    j = agregarCarrera(j, 1, 'ataque-10', [{ x: 45, y: 27 }]);
    j = eliminarFase(j, 1);
    expect(posicionesAlInicioDeFase(j, 1).get('ataque-10')).toEqual(posDe(j, 'ataque-10'));
  });
});

describe('finta, tackle y patada en el modelo', () => {
  it('la finta reemplaza a la carrera del mismo jugador y conserva más detalle', () => {
    let j = agregarCarrera(base(), 0, 'ataque-10', [{ x: 45, y: 27 }]);
    j = agregarCarrera(j, 0, 'ataque-10', [{ x: 36, y: 27.2 }, { x: 38, y: 26.8 }, { x: 40, y: 27.2 }], 'finta');
    expect(j.fases[0].acciones).toHaveLength(1);
    const a = j.fases[0].acciones[0] as AccionCarrera;
    expect(a.tipo).toBe('finta');
    expect(a.trayectoria.length).toBeGreaterThan(1);
  });

  it('el tackle es solo contra un rival y reemplaza la carrera del placador', () => {
    let j = agregarCarrera(base(), 0, 'defensa-10', [{ x: 60, y: 40 }]);
    expect(agregarTackle(j, 0, 'defensa-10', 'defensa-12')).toBe(j);
    j = agregarTackle(j, 0, 'defensa-10', 'ataque-10');
    expect(j.fases[0].acciones).toEqual([
      { id: expect.any(String), tipo: 'tackle', actorId: 'defensa-10', objetivoId: 'ataque-10' },
    ]);
  });

  it('el placador termina la fase donde termina su objetivo', () => {
    let j = agregarFase(base());
    j = agregarCarrera(j, 0, 'ataque-10', [{ x: 45, y: 27 }]);
    j = agregarTackle(j, 0, 'defensa-10', 'ataque-10');
    expect(posicionesAlInicioDeFase(j, 1).get('defensa-10')).toEqual({ x: 45, y: 27 });
  });

  it('una nueva patada del mismo pateador reemplaza la anterior', () => {
    let j = agregarPatada(base(), 0, 'ataque-9', { x: 60, y: 10 }, 'box');
    j = agregarPatada(j, 0, 'ataque-9', { x: 70, y: 5 }, 'cruzada');
    expect(j.fases[0].acciones).toEqual([
      { id: expect.any(String), tipo: 'patada', actorId: 'ataque-9', destino: { x: 70, y: 5 }, variante: 'cruzada' },
    ]);
  });

  it('el catálogo marca qué acciones desplazan al actor', () => {
    expect(CATALOGO_ACCIONES.tackle.mueveAlActor).toBe(true);
    expect(CATALOGO_ACCIONES.patada.mueveAlActor).toBe(false);
    expect(CATALOGO_ACCIONES.finta.trazo).toBe('zigzag');
  });

  it('validarJugada revisa el objetivo del tackle', () => {
    const j = base();
    const mala: Jugada = {
      ...j,
      fases: [{ ...j.fases[0], acciones: [{ id: 't', tipo: 'tackle', actorId: 'defensa-1', objetivoId: 'nadie' }] }],
    };
    expect(validarJugada(mala, cancha)).toEqual(['La acción t usa un jugador inexistente: nadie']);
  });
});
