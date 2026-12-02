import { beforeEach, describe, expect, it } from 'vitest';
import { bibliotecaInicial } from '../modelo/biblioteca';
import { exportarJugada } from '../modelo/intercambio';
import { RUGBY_15 } from '../modelo/modalidades';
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

describe('libros de jugadas', () => {
  beforeEach(() => {
    estado().cargarBiblioteca(bibliotecaInicial(RUGBY_15));
  });

  it('los cambios del tablero se guardan en la jugada del libro', () => {
    estado().agregarFase();
    const libro = estado().biblioteca.libros[0];
    expect(libro.jugadas[0].fases).toHaveLength(2);
  });

  it('crear una jugada la abre en el tablero', () => {
    estado().crearJugada('Salida al 15', 'salida');
    expect(estado().jugada).toMatchObject({ nombre: 'Salida al 15', categoria: 'salida' });
    expect(estado().biblioteca.libros[0].jugadas).toHaveLength(2);
  });

  it('eliminar la jugada abierta abre otra, y si no queda ninguna crea una nueva', () => {
    estado().crearJugada('B', 'defensa');
    const b = estado().jugada.id;
    estado().eliminarJugada(b);
    expect(estado().jugada.id).not.toBe(b);
    estado().eliminarJugada(estado().jugada.id);
    expect(estado().biblioteca.libros[0].jugadas).toHaveLength(1);
    expect(estado().jugada.id).toBe(estado().biblioteca.libros[0].jugadas[0].id);
  });

  it('crear un libro lo deja activo con una jugada; eliminarlo vuelve al anterior', () => {
    const primero = estado().libroActivoId;
    estado().crearLibro('Line-outs');
    const nuevo = estado().libroActivoId;
    expect(nuevo).not.toBe(primero);
    expect(estado().biblioteca.libros.find((l) => l.id === nuevo)!.jugadas).toHaveLength(1);
    estado().eliminarLibro(nuevo);
    expect(estado().libroActivoId).toBe(primero);
  });

  it('eliminar el único libro deja una biblioteca nueva utilizable', () => {
    estado().eliminarLibro(estado().libroActivoId);
    expect(estado().biblioteca.libros).toHaveLength(1);
    expect(estado().biblioteca.libros[0].jugadas.some((j) => j.id === estado().jugada.id)).toBe(true);
  });

  it('renombrar la jugada abierta actualiza el tablero', () => {
    estado().renombrarJugada(estado().jugada.id, 'Cruce');
    expect(estado().jugada.nombre).toBe('Cruce');
  });

  it('importa una jugada exportada en el libro activo', () => {
    estado().agregarFase();
    const texto = exportarJugada(estado().jugada);
    const r = estado().importarTexto(texto);
    expect(r.ok).toBe(true);
    expect(estado().biblioteca.libros[0].jugadas).toHaveLength(2);
    expect(estado().jugada.fases).toHaveLength(2);
    expect(estado().importarTexto('basura')).toEqual({ ok: false, mensaje: 'El archivo no es un JSON válido.' });
  });
});
