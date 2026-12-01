import { describe, expect, it } from 'vitest';
import { recortar } from './CapaAcciones';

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
