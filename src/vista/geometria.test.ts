import { describe, expect, it } from 'vitest';
import { recortar, zigzag } from './geometria';

describe('recortar flechas', () => {
  it('acorta ambos extremos de un segmento', () => {
    const r = recortar([{ x: 0, y: 0 }, { x: 10, y: 0 }], 1, 2);
    expect(r[0].x).toBeCloseTo(1);
    expect(r[1].x).toBeCloseTo(8);
  });

  it('no recorta trazos demasiado cortos', () => {
    const p = [{ x: 0, y: 0 }, { x: 2, y: 0 }];
    expect(recortar(p, 1, 1)).toEqual(p);
  });
});

describe('zigzag', () => {
  it('alterna a ambos lados y conserva los extremos', () => {
    const z = zigzag([{ x: 0, y: 0 }, { x: 10, y: 0 }]);
    expect(z[0]).toEqual({ x: 0, y: 0 });
    expect(z[z.length - 1]).toEqual({ x: 10, y: 0 });
    const ys = z.slice(1, -2).map((p) => Math.sign(p.y));
    expect(ys.every((s, i) => i === 0 || s === -ys[i - 1])).toBe(true);
    expect(Math.max(...z.map((p) => Math.abs(p.y)))).toBeCloseTo(0.35);
  });

  it('deja igual un trazo muy corto', () => {
    const p = [{ x: 0, y: 0 }, { x: 1.5, y: 0 }];
    expect(zigzag(p)).toEqual(p);
  });
});
