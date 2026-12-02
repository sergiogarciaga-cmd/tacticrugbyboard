import { crearJugadaInicial } from './formaciones';
import type { Categoria, Jugada } from './jugada';
import type { Modalidad } from './tipos';

/**
 * Biblioteca del entrenador: libros de jugadas, cada uno con sus jugadas.
 * Todas las operaciones son puras y reciben un generador de ids para poder probarlas.
 */

export interface Libro {
  id: string;
  nombre: string;
  jugadas: Jugada[];
}

export interface Biblioteca {
  version: 1;
  libros: Libro[];
}

export type GeneradorId = () => string;

export const generarId: GeneradorId = () =>
  typeof crypto !== 'undefined' && 'randomUUID' in crypto
    ? crypto.randomUUID()
    : `${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 10)}`;

/** Largo máximo de los nombres de libros y jugadas. */
export const LARGO_MAXIMO_NOMBRE = 60;

function limpiarNombre(nombre: string, porDefecto: string): string {
  const n = nombre.trim().slice(0, LARGO_MAXIMO_NOMBRE);
  return n || porDefecto;
}

/** "Nombre (copia)", "Nombre (copia 2)"… sin repetir los existentes. */
export function nombreDeCopia(nombre: string, existentes: string[]): string {
  const usados = new Set(existentes);
  let candidato = `${nombre} (copia)`.slice(0, LARGO_MAXIMO_NOMBRE);
  for (let n = 2; usados.has(candidato); n++) candidato = `${nombre} (copia ${n})`.slice(0, LARGO_MAXIMO_NOMBRE);
  return candidato;
}

export function bibliotecaInicial(modalidad: Modalidad, id: GeneradorId = generarId): Biblioteca {
  return {
    version: 1,
    libros: [{ id: id(), nombre: 'Mi libro de jugadas', jugadas: [crearJugadaInicial(modalidad, id())] }],
  };
}

export function buscarLibro(b: Biblioteca, libroId: string): Libro | undefined {
  return b.libros.find((l) => l.id === libroId);
}

function cambiarLibro(b: Biblioteca, libroId: string, f: (l: Libro) => Libro): Biblioteca {
  if (!buscarLibro(b, libroId)) return b;
  return { ...b, libros: b.libros.map((l) => (l.id === libroId ? f(l) : l)) };
}

// ---- Libros ----

export function crearLibro(b: Biblioteca, nombre: string, id: GeneradorId = generarId): { biblioteca: Biblioteca; libroId: string } {
  const libro: Libro = { id: id(), nombre: limpiarNombre(nombre, 'Nuevo libro'), jugadas: [] };
  return { biblioteca: { ...b, libros: [...b.libros, libro] }, libroId: libro.id };
}

export function renombrarLibro(b: Biblioteca, libroId: string, nombre: string): Biblioteca {
  return cambiarLibro(b, libroId, (l) => ({ ...l, nombre: limpiarNombre(nombre, l.nombre) }));
}

/** Copia un libro con todas sus jugadas (con ids nuevos) justo después del original. */
export function duplicarLibro(b: Biblioteca, libroId: string, id: GeneradorId = generarId): { biblioteca: Biblioteca; libroId?: string } {
  const i = b.libros.findIndex((l) => l.id === libroId);
  if (i === -1) return { biblioteca: b };
  const original = b.libros[i];
  const copia: Libro = {
    id: id(),
    nombre: nombreDeCopia(original.nombre, b.libros.map((l) => l.nombre)),
    jugadas: original.jugadas.map((j) => ({ ...structuredClone(j), id: id() })),
  };
  const libros = [...b.libros.slice(0, i + 1), copia, ...b.libros.slice(i + 1)];
  return { biblioteca: { ...b, libros }, libroId: copia.id };
}

export function eliminarLibro(b: Biblioteca, libroId: string): Biblioteca {
  if (!buscarLibro(b, libroId)) return b;
  return { ...b, libros: b.libros.filter((l) => l.id !== libroId) };
}

// ---- Jugadas ----

export function crearJugada(
  b: Biblioteca,
  libroId: string,
  modalidad: Modalidad,
  nombre: string,
  categoria: Categoria,
  id: GeneradorId = generarId,
): { biblioteca: Biblioteca; jugadaId?: string } {
  if (!buscarLibro(b, libroId)) return { biblioteca: b };
  const jugada = crearJugadaInicial(modalidad, id(), limpiarNombre(nombre, 'Nueva jugada'), categoria);
  return {
    biblioteca: cambiarLibro(b, libroId, (l) => ({ ...l, jugadas: [...l.jugadas, jugada] })),
    jugadaId: jugada.id,
  };
}

/** Agrega al libro una jugada ya hecha (por ejemplo importada), siempre con id nuevo. */
export function agregarJugada(b: Biblioteca, libroId: string, jugada: Jugada, id: GeneradorId = generarId): { biblioteca: Biblioteca; jugadaId?: string } {
  const libro = buscarLibro(b, libroId);
  if (!libro) return { biblioteca: b };
  const nombres = libro.jugadas.map((j) => j.nombre);
  const nueva: Jugada = {
    ...structuredClone(jugada),
    id: id(),
    nombre: nombres.includes(jugada.nombre) ? nombreDeCopia(jugada.nombre, nombres) : jugada.nombre,
  };
  return { biblioteca: cambiarLibro(b, libroId, (l) => ({ ...l, jugadas: [...l.jugadas, nueva] })), jugadaId: nueva.id };
}

/** Reemplaza una jugada (mismo id) dentro de su libro. Es lo que guarda los cambios del tablero. */
export function guardarJugada(b: Biblioteca, libroId: string, jugada: Jugada): Biblioteca {
  const libro = buscarLibro(b, libroId);
  if (!libro || !libro.jugadas.some((j) => j.id === jugada.id)) return b;
  return cambiarLibro(b, libroId, (l) => ({ ...l, jugadas: l.jugadas.map((j) => (j.id === jugada.id ? jugada : j)) }));
}

function cambiarJugada(b: Biblioteca, libroId: string, jugadaId: string, f: (j: Jugada) => Jugada): Biblioteca {
  const j = buscarLibro(b, libroId)?.jugadas.find((x) => x.id === jugadaId);
  return j ? guardarJugada(b, libroId, f(j)) : b;
}

export function renombrarJugada(b: Biblioteca, libroId: string, jugadaId: string, nombre: string): Biblioteca {
  return cambiarJugada(b, libroId, jugadaId, (j) => ({ ...j, nombre: limpiarNombre(nombre, j.nombre) }));
}

export function cambiarCategoria(b: Biblioteca, libroId: string, jugadaId: string, categoria: Categoria): Biblioteca {
  return cambiarJugada(b, libroId, jugadaId, (j) => ({ ...j, categoria }));
}

export function duplicarJugada(b: Biblioteca, libroId: string, jugadaId: string, id: GeneradorId = generarId): { biblioteca: Biblioteca; jugadaId?: string } {
  const libro = buscarLibro(b, libroId);
  const i = libro?.jugadas.findIndex((j) => j.id === jugadaId) ?? -1;
  if (!libro || i === -1) return { biblioteca: b };
  const original = libro.jugadas[i];
  const copia: Jugada = {
    ...structuredClone(original),
    id: id(),
    nombre: nombreDeCopia(original.nombre, libro.jugadas.map((j) => j.nombre)),
  };
  const jugadas = [...libro.jugadas.slice(0, i + 1), copia, ...libro.jugadas.slice(i + 1)];
  return { biblioteca: cambiarLibro(b, libroId, (l) => ({ ...l, jugadas })), jugadaId: copia.id };
}

export function eliminarJugada(b: Biblioteca, libroId: string, jugadaId: string): Biblioteca {
  return cambiarLibro(b, libroId, (l) => ({ ...l, jugadas: l.jugadas.filter((j) => j.id !== jugadaId) }));
}
