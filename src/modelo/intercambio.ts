import { CATALOGO_ACCIONES, type Accion, type Fase } from './acciones';
import type { Anotacion } from './anotaciones';
import type { Libro } from './biblioteca';
import { CATEGORIAS, validarJugada, type Categoria, type Jugada } from './jugada';
import { MODALIDADES } from './modalidades';
import type { Punto } from './tipos';

/**
 * Exportar e importar jugadas y libros como JSON. El archivo lleva un encabezado con formato
 * y versión para poder migrarlo si el modelo cambia.
 */

export const FORMATO = 'pizarra-tactica-rugby';
export const VERSION_FORMATO = 1;

interface ArchivoJugada {
  formato: typeof FORMATO;
  version: number;
  tipo: 'jugada';
  jugada: Jugada;
}

interface ArchivoLibro {
  formato: typeof FORMATO;
  version: number;
  tipo: 'libro';
  libro: { nombre: string; jugadas: Jugada[] };
}

export type ResultadoImportacion =
  | { ok: true; tipo: 'jugada'; jugadas: Jugada[] }
  | { ok: true; tipo: 'libro'; nombre: string; jugadas: Jugada[] }
  | { ok: false; error: string };

export function exportarJugada(jugada: Jugada): string {
  const archivo: ArchivoJugada = { formato: FORMATO, version: VERSION_FORMATO, tipo: 'jugada', jugada };
  return JSON.stringify(archivo, null, 2);
}

export function exportarLibro(libro: Libro): string {
  const archivo: ArchivoLibro = {
    formato: FORMATO,
    version: VERSION_FORMATO,
    tipo: 'libro',
    libro: { nombre: libro.nombre, jugadas: libro.jugadas },
  };
  return JSON.stringify(archivo, null, 2);
}

/** Nombre de archivo seguro a partir de un nombre libre. */
export function nombreArchivo(nombre: string): string {
  const base = nombre
    .normalize('NFD')
    .replace(/[̀-ͯ]/g, '')
    .replace(/[^a-zA-Z0-9-_ ]/g, '')
    .trim()
    .replace(/\s+/g, '-')
    .toLowerCase();
  return `${base || 'jugada'}.json`;
}

// ---- Validación estructural ----

class ErrorFormato extends Error {}

const esObjeto = (v: unknown): v is Record<string, unknown> => typeof v === 'object' && v !== null && !Array.isArray(v);

function texto(v: unknown, campo: string): string {
  if (typeof v !== 'string') throw new ErrorFormato(`Falta el texto "${campo}".`);
  return v;
}

function punto(v: unknown, campo: string): Punto {
  if (!esObjeto(v) || !Number.isFinite(v.x) || !Number.isFinite(v.y)) {
    throw new ErrorFormato(`El punto "${campo}" no es válido.`);
  }
  return { x: v.x as number, y: v.y as number };
}

function puntos(v: unknown, campo: string): Punto[] {
  if (!Array.isArray(v) || v.length === 0) throw new ErrorFormato(`La lista de puntos "${campo}" no es válida.`);
  return v.map((p, i) => punto(p, `${campo}[${i}]`));
}

function accion(v: unknown): Accion {
  if (!esObjeto(v)) throw new ErrorFormato('Una acción no es válida.');
  const tipo = texto(v.tipo, 'tipo');
  if (!(tipo in CATALOGO_ACCIONES)) throw new ErrorFormato(`Tipo de acción desconocido: ${tipo}.`);
  const base = { id: texto(v.id, 'id'), actorId: texto(v.actorId, 'actorId') };
  switch (tipo) {
    case 'carrera':
    case 'finta':
      return { ...base, tipo, trayectoria: puntos(v.trayectoria, 'trayectoria') };
    case 'pase':
      return { ...base, tipo, receptorId: texto(v.receptorId, 'receptorId') };
    case 'tackle':
      return { ...base, tipo, objetivoId: texto(v.objetivoId, 'objetivoId') };
    default: {
      const variante = texto(v.variante, 'variante');
      if (variante !== 'grubber' && variante !== 'box' && variante !== 'cruzada') {
        throw new ErrorFormato(`Tipo de patada desconocido: ${variante}.`);
      }
      return { ...base, tipo: 'patada', variante, destino: punto(v.destino, 'destino') };
    }
  }
}

function anotacion(v: unknown): Anotacion {
  if (!esObjeto(v)) throw new ErrorFormato('Una anotación no es válida.');
  const id = texto(v.id, 'id');
  if (v.tipo === 'texto') return { id, tipo: 'texto', pos: punto(v.pos, 'pos'), texto: texto(v.texto, 'texto') };
  if (v.tipo === 'figura') return { id, tipo: 'figura', puntos: puntos(v.puntos, 'puntos') };
  if (v.tipo === 'simbolo') {
    const s = texto(v.simbolo, 'simbolo');
    if (!['ruck', 'maul', 'scrum', 'lineout', 'contacto'].includes(s)) throw new ErrorFormato(`Símbolo desconocido: ${s}.`);
    return { id, tipo: 'simbolo', simbolo: s as Extract<Anotacion, { tipo: 'simbolo' }>['simbolo'], pos: punto(v.pos, 'pos') };
  }
  throw new ErrorFormato('Tipo de anotación desconocido.');
}

function fase(v: unknown): Fase {
  if (!esObjeto(v) || !Array.isArray(v.acciones)) throw new ErrorFormato('Una fase no es válida.');
  return {
    id: texto(v.id, 'id'),
    nombre: texto(v.nombre, 'nombre'),
    acciones: v.acciones.map(accion),
    // Archivos anteriores a las anotaciones no las traen.
    anotaciones: Array.isArray(v.anotaciones) ? v.anotaciones.map(anotacion) : [],
  };
}

/** Convierte datos desconocidos en una jugada válida o lanza un error con el motivo. */
function jugada(v: unknown): Jugada {
  if (!esObjeto(v)) throw new ErrorFormato('La jugada no es válida.');
  const modalidadId = texto(v.modalidad, 'modalidad');
  const modalidad = MODALIDADES[modalidadId as keyof typeof MODALIDADES];
  if (!modalidad) throw new ErrorFormato(`Modalidad no disponible: ${modalidadId}.`);
  if (!Array.isArray(v.jugadores) || !Array.isArray(v.fases) || v.fases.length === 0) {
    throw new ErrorFormato('A la jugada le faltan jugadores o fases.');
  }
  const jugadores = v.jugadores.map((j) => {
    if (!esObjeto(j) || (j.equipo !== 'ataque' && j.equipo !== 'defensa') || !Number.isInteger(j.numero)) {
      throw new ErrorFormato('Un jugador no es válido.');
    }
    return { id: texto(j.id, 'id'), equipo: j.equipo, numero: j.numero as number, pos: punto(j.pos, 'pos') } as const;
  });
  const b = v.balon;
  let balon: Jugada['balon'];
  if (esObjeto(b) && typeof b.portadorId === 'string') balon = { portadorId: b.portadorId };
  else if (esObjeto(b) && 'pos' in b) balon = { pos: punto(b.pos, 'balon.pos') };
  else throw new ErrorFormato('El balón no es válido.');
  const categoria = (typeof v.categoria === 'string' && v.categoria in CATEGORIAS ? v.categoria : 'ataque-fases') as Categoria;

  const resultado: Jugada = {
    id: texto(v.id, 'id'),
    nombre: texto(v.nombre, 'nombre'),
    categoria,
    modalidad: modalidad.id,
    jugadores: jugadores.map((j) => ({ ...j })),
    balon,
    fases: v.fases.map(fase),
  };
  const errores = validarJugada(resultado, modalidad.cancha);
  if (errores.length > 0) throw new ErrorFormato(errores[0]);
  return resultado;
}

export function importar(textoArchivo: string): ResultadoImportacion {
  let datos: unknown;
  try {
    datos = JSON.parse(textoArchivo);
  } catch {
    return { ok: false, error: 'El archivo no es un JSON válido.' };
  }
  if (!esObjeto(datos) || datos.formato !== FORMATO) {
    return { ok: false, error: 'El archivo no es una jugada de la pizarra táctica.' };
  }
  if (typeof datos.version !== 'number' || datos.version > VERSION_FORMATO) {
    return { ok: false, error: 'El archivo es de una versión más nueva de la aplicación.' };
  }
  try {
    if (datos.tipo === 'jugada') return { ok: true, tipo: 'jugada', jugadas: [jugada(datos.jugada)] };
    if (datos.tipo === 'libro' && esObjeto(datos.libro) && Array.isArray(datos.libro.jugadas)) {
      return {
        ok: true,
        tipo: 'libro',
        nombre: texto(datos.libro.nombre, 'nombre'),
        jugadas: datos.libro.jugadas.map(jugada),
      };
    }
    return { ok: false, error: 'El archivo no contiene una jugada ni un libro.' };
  } catch (e) {
    if (e instanceof ErrorFormato) return { ok: false, error: e.message };
    throw e;
  }
}

/** Normaliza una biblioteca guardada (por si viene de una versión anterior). Devuelve null si no sirve. */
export function normalizarBiblioteca(v: unknown): { version: 1; libros: Libro[] } | null {
  if (!esObjeto(v) || !Array.isArray(v.libros)) return null;
  try {
    const libros = v.libros.map((l) => {
      if (!esObjeto(l) || !Array.isArray(l.jugadas)) throw new ErrorFormato('Libro no válido.');
      return { id: texto(l.id, 'id'), nombre: texto(l.nombre, 'nombre'), jugadas: l.jugadas.map(jugada) };
    });
    return { version: 1, libros };
  } catch (e) {
    if (e instanceof ErrorFormato) return null;
    throw e;
  }
}
