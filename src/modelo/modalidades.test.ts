import { describe, expect, it } from 'vitest';
import { obtenerModalidad, RUGBY_15 } from './modalidades';

describe('Rugby 15', () => {
  it('tiene 15 puestos numerados del 1 al 15', () => {
    expect(RUGBY_15.plantilla.map((p) => p.numero)).toEqual(
      Array.from({ length: 15 }, (_, i) => i + 1),
    );
  });

  it('tiene 8 delanteros y 7 tres cuartos', () => {
    const delanteros = RUGBY_15.plantilla.filter((p) => p.unidad === 'delanteros');
    expect(delanteros).toHaveLength(8);
    expect(RUGBY_15.plantilla.length - delanteros.length).toBe(7);
  });

  it('se obtiene desde el registro de modalidades', () => {
    expect(obtenerModalidad('rugby15')).toBe(RUGBY_15);
  });

  it('avisa si la modalidad aún no existe', () => {
    expect(() => obtenerModalidad('rugby7')).toThrow('Modalidad no disponible');
  });
});
