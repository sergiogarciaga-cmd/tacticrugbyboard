import { describe, expect, it } from 'vitest';
import { dentroDeLimites, generarMarcas, limitarALimites, validarCancha } from './cancha';
import { CANCHA_REGLAMENTARIA } from './modalidades';

const c = CANCHA_REGLAMENTARIA;
const marcas = generarMarcas(c);
const linea = (id: string) => {
  const l = marcas.lineas.find((m) => m.id === id);
  if (!l) throw new Error(`Falta la línea ${id}`);
  return l;
};

describe('configuración reglamentaria', () => {
  it('es válida', () => {
    expect(validarCancha(c)).toEqual([]);
  });

  it('rechaza un in-goal fuera de reglamento', () => {
    expect(validarCancha({ ...c, inGoal: 4 })).toHaveLength(1);
    expect(validarCancha({ ...c, inGoal: 25 })).toHaveLength(1);
  });

  it('rechaza una cancha más grande que el máximo', () => {
    expect(validarCancha({ ...c, largo: 110, ancho: 80 })).toHaveLength(2);
  });
});

describe('generarMarcas', () => {
  it('la superficie total incluye los dos in-goal', () => {
    expect(marcas.limites).toEqual({ x: -10, y: 0, ancho: 120, alto: 70 });
    expect(marcas.inGoals[0]).toEqual({ x: -10, y: 0, ancho: 10, alto: 70 });
    expect(marcas.inGoals[1]).toEqual({ x: 100, y: 0, ancho: 10, alto: 70 });
  });

  it.each([
    ['ensayo-izq', 0, 'continua'],
    ['5m-izq', 5, 'discontinua'],
    ['22-izq', 22, 'continua'],
    ['10m-izq', 40, 'discontinua'],
    ['mitad', 50, 'continua'],
    ['10m-der', 60, 'discontinua'],
    ['22-der', 78, 'continua'],
    ['5m-der', 95, 'discontinua'],
    ['ensayo-der', 100, 'continua'],
    ['balon-muerto-izq', -10, 'continua'],
    ['balon-muerto-der', 110, 'continua'],
  ] as const)('%s está en x = %d y es %s', (id, x, estilo) => {
    const l = linea(id);
    expect(l.desde).toEqual({ x, y: 0 });
    expect(l.hasta).toEqual({ x, y: 70 });
    expect(l.estilo).toBe(estilo);
  });

  it.each([
    ['long-5-sup', 5],
    ['long-5-inf', 65],
    ['long-15-sup', 15],
    ['long-15-inf', 55],
  ] as const)('%s está en y = %d, entre las líneas de 5 m', (id, y) => {
    const l = linea(id);
    expect(l.estilo).toBe('discontinua');
    expect(l.desde).toEqual({ x: 5, y });
    expect(l.hasta).toEqual({ x: 95, y });
  });

  it('las líneas de touch recorren también los in-goal', () => {
    expect(linea('touch-sup').desde).toEqual({ x: -10, y: 0 });
    expect(linea('touch-inf').hasta).toEqual({ x: 110, y: 70 });
  });

  it('los ids de línea son únicos', () => {
    const ids = marcas.lineas.map((l) => l.id);
    expect(new Set(ids).size).toBe(ids.length);
  });

  it('los postes están centrados sobre cada línea de ensayo, a 5,6 m', () => {
    const [a, b, d, e] = marcas.postes;
    expect(a.x).toBe(0);
    expect(b.y - a.y).toBeCloseTo(5.6);
    expect((a.y + b.y) / 2).toBe(35);
    expect(d.x).toBe(100);
    expect(e.y - d.y).toBeCloseTo(5.6);
  });

  it('se adapta a otra configuración de cancha', () => {
    const otra = generarMarcas({ ...c, largo: 94, ancho: 68, inGoal: 6 });
    expect(otra.limites).toEqual({ x: -6, y: 0, ancho: 106, alto: 68 });
    expect(otra.centro).toEqual({ x: 47, y: 34 });
    expect(otra.lineas.find((l) => l.id === '22-der')?.desde.x).toBe(72);
  });
});

describe('límites', () => {
  it('detecta puntos dentro y fuera', () => {
    expect(dentroDeLimites(c, { x: -10, y: 0 })).toBe(true);
    expect(dentroDeLimites(c, { x: 50, y: 35 })).toBe(true);
    expect(dentroDeLimites(c, { x: 111, y: 35 })).toBe(false);
    expect(dentroDeLimites(c, { x: 50, y: -1 })).toBe(false);
  });

  it('limita un punto al interior', () => {
    expect(limitarALimites(c, { x: -20, y: 80 })).toEqual({ x: -10, y: 70 });
    expect(limitarALimites(c, { x: 30, y: 20 })).toEqual({ x: 30, y: 20 });
  });
});
