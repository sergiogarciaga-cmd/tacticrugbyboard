import { describe, expect, it } from 'vitest';
import { agregarCarrera } from './acciones';
import {
  agregarJugada,
  bibliotecaInicial,
  cambiarCategoria,
  crearJugada,
  crearLibro,
  duplicarJugada,
  duplicarLibro,
  eliminarJugada,
  eliminarLibro,
  guardarJugada,
  LARGO_MAXIMO_NOMBRE,
  nombreDeCopia,
  renombrarJugada,
  renombrarLibro,
  type Biblioteca,
} from './biblioteca';
import { RUGBY_15 } from './modalidades';

/** Generador de ids predecible para las pruebas. */
function ids() {
  let n = 0;
  return () => `id-${++n}`;
}

function inicial(): { b: Biblioteca; id: () => string } {
  const id = ids();
  return { b: bibliotecaInicial(RUGBY_15, id), id };
}

describe('biblioteca inicial', () => {
  it('tiene un libro con una jugada', () => {
    const { b } = inicial();
    expect(b.libros).toHaveLength(1);
    expect(b.libros[0]).toMatchObject({ id: 'id-1', nombre: 'Mi libro de jugadas' });
    expect(b.libros[0].jugadas.map((j) => j.id)).toEqual(['id-2']);
  });
});

describe('libros', () => {
  it('crear, renombrar y eliminar', () => {
    const { b, id } = inicial();
    const { biblioteca, libroId } = crearLibro(b, '  Salidas 2026  ', id);
    expect(biblioteca.libros[1]).toEqual({ id: libroId, nombre: 'Salidas 2026', jugadas: [] });
    const renombrada = renombrarLibro(biblioteca, libroId, 'Salidas');
    expect(renombrada.libros[1].nombre).toBe('Salidas');
    expect(renombrarLibro(biblioteca, libroId, '   ').libros[1].nombre).toBe('Salidas 2026');
    expect(eliminarLibro(renombrada, libroId).libros).toHaveLength(1);
  });

  it('un nombre vacío al crear usa uno por defecto y los nombres largos se recortan', () => {
    const { b, id } = inicial();
    expect(crearLibro(b, '', id).biblioteca.libros[1].nombre).toBe('Nuevo libro');
    expect(crearLibro(b, 'x'.repeat(200), id).biblioteca.libros[1].nombre).toHaveLength(LARGO_MAXIMO_NOMBRE);
  });

  it('duplicar copia las jugadas con ids nuevos, justo después del original', () => {
    const { b, id } = inicial();
    const { biblioteca, libroId } = duplicarLibro(b, 'id-1', id);
    expect(biblioteca.libros.map((l) => l.nombre)).toEqual(['Mi libro de jugadas', 'Mi libro de jugadas (copia)']);
    const copia = biblioteca.libros[1];
    expect(copia.id).toBe(libroId);
    expect(copia.jugadas[0].id).not.toBe(b.libros[0].jugadas[0].id);
    // La copia es independiente del original.
    copia.jugadas[0].fases[0].acciones.push({ id: 'x', tipo: 'pase', actorId: 'ataque-9', receptorId: 'ataque-10' });
    expect(b.libros[0].jugadas[0].fases[0].acciones).toHaveLength(0);
  });
});

describe('jugadas', () => {
  it('crear con nombre y categoría', () => {
    const { b, id } = inicial();
    const { biblioteca, jugadaId } = crearJugada(b, 'id-1', RUGBY_15, 'Salida corta', 'salida', id);
    const j = biblioteca.libros[0].jugadas.find((x) => x.id === jugadaId)!;
    expect(j).toMatchObject({ nombre: 'Salida corta', categoria: 'salida', modalidad: 'rugby15' });
    expect(crearJugada(b, 'no-existe', RUGBY_15, 'x', 'salida', id).biblioteca).toBe(b);
  });

  it('guardar reemplaza la jugada por id', () => {
    const { b } = inicial();
    const original = b.libros[0].jugadas[0];
    const editada = agregarCarrera(original, 0, 'ataque-10', [{ x: 45, y: 27 }]);
    const nueva = guardarJugada(b, 'id-1', editada);
    expect(nueva.libros[0].jugadas[0].fases[0].acciones).toHaveLength(1);
    expect(guardarJugada(b, 'id-1', { ...editada, id: 'otra' })).toBe(b);
  });

  it('renombrar, cambiar categoría, duplicar y eliminar', () => {
    const { b, id } = inicial();
    let x = renombrarJugada(b, 'id-1', 'id-2', 'Cruce 12-13');
    x = cambiarCategoria(x, 'id-1', 'id-2', 'contraataque');
    expect(x.libros[0].jugadas[0]).toMatchObject({ nombre: 'Cruce 12-13', categoria: 'contraataque' });
    const d = duplicarJugada(x, 'id-1', 'id-2', id);
    expect(d.biblioteca.libros[0].jugadas.map((j) => j.nombre)).toEqual(['Cruce 12-13', 'Cruce 12-13 (copia)']);
    expect(eliminarJugada(d.biblioteca, 'id-1', 'id-2').libros[0].jugadas.map((j) => j.id)).toEqual([d.jugadaId]);
  });

  it('agregar una jugada importada le da id nuevo y evita nombres repetidos', () => {
    const { b, id } = inicial();
    const importada = b.libros[0].jugadas[0];
    const { biblioteca, jugadaId } = agregarJugada(b, 'id-1', importada, id);
    const jugadas = biblioteca.libros[0].jugadas;
    expect(jugadas).toHaveLength(2);
    expect(jugadaId).not.toBe(importada.id);
    expect(jugadas[1].nombre).toBe('Nueva jugada (copia)');
  });
});

describe('nombreDeCopia', () => {
  it('numera las copias sin repetir', () => {
    expect(nombreDeCopia('A', ['A'])).toBe('A (copia)');
    expect(nombreDeCopia('A', ['A', 'A (copia)', 'A (copia 2)'])).toBe('A (copia 3)');
  });
});
