import { describe, expect, it } from 'vitest';
import { agregarFase } from './acciones';
import { agregarAnotacion, eliminarAnotacion, LARGO_MAXIMO_TEXTO, moverAnotacion } from './anotaciones';
import { crearJugadaInicial } from './formaciones';
import { RUGBY_15 } from './modalidades';

const cancha = RUGBY_15.cancha;
const base = () => crearJugadaInicial(RUGBY_15);

describe('anotaciones', () => {
  it('una fase nueva no tiene anotaciones', () => {
    expect(base().fases[0].anotaciones).toEqual([]);
  });

  it('agrega un símbolo en la fase indicada, con id', () => {
    const j = agregarAnotacion(agregarFase(base()), cancha, 1, { tipo: 'simbolo', simbolo: 'ruck', pos: { x: 50, y: 30 } });
    expect(j.fases[0].anotaciones).toEqual([]);
    expect(j.fases[1].anotaciones).toEqual([
      { id: 'fase-2-nota-1', tipo: 'simbolo', simbolo: 'ruck', pos: { x: 50, y: 30 } },
    ]);
  });

  it('limpia y recorta el texto, e ignora textos vacíos', () => {
    const j0 = base();
    expect(agregarAnotacion(j0, cancha, 0, { tipo: 'texto', pos: { x: 1, y: 1 }, texto: '   ' })).toBe(j0);
    const j = agregarAnotacion(j0, cancha, 0, { tipo: 'texto', pos: { x: 1, y: 1 }, texto: `  ${'a'.repeat(100)} ` });
    const nota = j.fases[0].anotaciones[0];
    expect(nota.tipo === 'texto' && nota.texto.length).toBe(LARGO_MAXIMO_TEXTO);
  });

  it('una figura necesita al menos dos puntos y se mantiene dentro de la cancha', () => {
    const j0 = base();
    expect(agregarAnotacion(j0, cancha, 0, { tipo: 'figura', puntos: [{ x: 1, y: 1 }] })).toBe(j0);
    const j = agregarAnotacion(j0, cancha, 0, { tipo: 'figura', puntos: [{ x: 1, y: 1 }, { x: 200, y: -5 }] });
    const f = j.fases[0].anotaciones[0];
    expect(f.tipo === 'figura' && f.puntos[1]).toEqual({ x: 110, y: 0 });
  });

  it('mover un símbolo cambia su posición; mover una figura la desplaza entera', () => {
    let j = agregarAnotacion(base(), cancha, 0, { tipo: 'simbolo', simbolo: 'scrum', pos: { x: 50, y: 30 } });
    j = agregarAnotacion(j, cancha, 0, { tipo: 'figura', puntos: [{ x: 10, y: 10 }, { x: 20, y: 15 }] });
    j = moverAnotacion(j, cancha, 0, 'fase-1-nota-1', { x: 40, y: 20 });
    j = moverAnotacion(j, cancha, 0, 'fase-1-nota-2', { x: 12, y: 11 });
    const [s, f] = j.fases[0].anotaciones;
    expect(s.tipo === 'simbolo' && s.pos).toEqual({ x: 40, y: 20 });
    expect(f.tipo === 'figura' && f.puntos).toEqual([{ x: 12, y: 11 }, { x: 22, y: 16 }]);
  });

  it('elimina por id sin repetir ids al volver a agregar', () => {
    let j = agregarAnotacion(base(), cancha, 0, { tipo: 'simbolo', simbolo: 'maul', pos: { x: 1, y: 1 } });
    j = agregarAnotacion(j, cancha, 0, { tipo: 'simbolo', simbolo: 'ruck', pos: { x: 2, y: 2 } });
    j = eliminarAnotacion(j, 0, 'fase-1-nota-1');
    j = agregarAnotacion(j, cancha, 0, { tipo: 'simbolo', simbolo: 'lineout', pos: { x: 3, y: 3 } });
    const ids = j.fases[0].anotaciones.map((a) => a.id);
    expect(new Set(ids).size).toBe(2);
    expect(eliminarAnotacion(j, 0, 'no-existe')).toBe(j);
  });
});
