import { beforeEach, describe, expect, it } from 'vitest';
import { usarTablero } from './tablero';

const estado = () => usarTablero.getState();

describe('reproducción', () => {
  beforeEach(() => {
    usarTablero.setState({ tiempo: null, reproduciendo: false, velocidad: 1, bucle: false });
  });

  it('avanza según la velocidad', () => {
    estado().reproducir(0);
    estado().elegirVelocidad(2);
    estado().avanzar(0.5, 10);
    expect(estado().tiempo).toBeCloseTo(1);
  });

  it('se detiene al final sin bucle', () => {
    estado().reproducir(9.9);
    estado().avanzar(0.5, 10);
    expect(estado().tiempo).toBe(10);
    expect(estado().reproduciendo).toBe(false);
  });

  it('vuelve a empezar con bucle', () => {
    estado().alternarBucle();
    estado().reproducir(9.9);
    estado().avanzar(0.5, 10);
    expect(estado().tiempo).toBe(0);
    expect(estado().reproduciendo).toBe(true);
  });

  it('en pausa no avanza', () => {
    estado().reproducir(1);
    estado().pausar();
    estado().avanzar(0.5, 10);
    expect(estado().tiempo).toBe(1);
  });

  it('editar vuelve al modo edición', () => {
    estado().reproducir(1);
    estado().elegirHerramienta('carrera');
    expect(estado().tiempo).toBeNull();
    expect(estado().reproduciendo).toBe(false);
  });
});

describe('fases', () => {
  it('agregar una fase la deja activa y eliminarla vuelve a la anterior', () => {
    estado().reiniciar();
    estado().agregarFase();
    expect(estado().jugada.fases).toHaveLength(2);
    expect(estado().faseActiva).toBe(1);
    estado().eliminarFaseActiva();
    expect(estado().jugada.fases).toHaveLength(1);
    expect(estado().faseActiva).toBe(0);
  });
});
