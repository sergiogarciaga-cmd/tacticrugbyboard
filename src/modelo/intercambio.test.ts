import { describe, expect, it } from 'vitest';
import { agregarCarrera, agregarFase, agregarPase, agregarPatada, agregarTackle } from './acciones';
import { agregarAnotacion } from './anotaciones';
import { crearJugadaInicial } from './formaciones';
import { exportarJugada, exportarLibro, FORMATO, importar, nombreArchivo, normalizarBiblioteca } from './intercambio';
import { RUGBY_15 } from './modalidades';

const cancha = RUGBY_15.cancha;

function jugadaCompleta() {
  let j = crearJugadaInicial(RUGBY_15, 'j1', 'Cruce', 'ataque-fases');
  j = agregarCarrera(j, 0, 'ataque-10', [{ x: 40, y: 25 }]);
  j = agregarCarrera(j, 0, 'ataque-12', [{ x: 35, y: 22 }, { x: 44, y: 18 }], 'finta');
  j = agregarPase(j, 0, 'ataque-9', 'ataque-10');
  j = agregarTackle(j, 0, 'defensa-10', 'ataque-10');
  j = agregarFase(j);
  j = agregarPatada(j, 1, 'ataque-10', { x: 70, y: 5 }, 'cruzada');
  j = agregarAnotacion(j, cancha, 1, { tipo: 'simbolo', simbolo: 'ruck', pos: { x: 50, y: 30 } });
  j = agregarAnotacion(j, cancha, 1, { tipo: 'texto', pos: { x: 10, y: 10 }, texto: 'Ojo al 7' });
  return j;
}

describe('exportar e importar', () => {
  it('una jugada sale y vuelve igual', () => {
    const j = jugadaCompleta();
    const r = importar(exportarJugada(j));
    expect(r).toEqual({ ok: true, tipo: 'jugada', jugadas: [j] });
  });

  it('un libro sale y vuelve con sus jugadas', () => {
    const j = jugadaCompleta();
    const r = importar(exportarLibro({ id: 'l1', nombre: 'Ataque', jugadas: [j, { ...j, id: 'j2' }] }));
    expect(r.ok && r.tipo === 'libro' && r.nombre).toBe('Ataque');
    expect(r.ok && r.jugadas).toHaveLength(2);
  });

  it('acepta archivos sin anotaciones ni categoría (versiones anteriores)', () => {
    const j = crearJugadaInicial(RUGBY_15, 'j1');
    const viejo = JSON.parse(exportarJugada(j));
    delete viejo.jugada.categoria;
    delete viejo.jugada.fases[0].anotaciones;
    const r = importar(JSON.stringify(viejo));
    expect(r.ok && r.jugadas[0].categoria).toBe('ataque-fases');
    expect(r.ok && r.jugadas[0].fases[0].anotaciones).toEqual([]);
  });

  it.each([
    ['no es JSON', '{', 'El archivo no es un JSON válido.'],
    ['otro formato', '{"hola":1}', 'El archivo no es una jugada de la pizarra táctica.'],
    ['versión futura', JSON.stringify({ formato: FORMATO, version: 99, tipo: 'jugada' }), 'El archivo es de una versión más nueva de la aplicación.'],
  ])('rechaza un archivo que %s', (_, texto, error) => {
    expect(importar(texto)).toEqual({ ok: false, error });
  });

  it('rechaza acciones desconocidas o jugadores inexistentes, con el motivo', () => {
    const datos = JSON.parse(exportarJugada(jugadaCompleta()));
    datos.jugada.fases[0].acciones.push({ id: 'z', tipo: 'volar', actorId: 'ataque-9' });
    expect(importar(JSON.stringify(datos))).toEqual({ ok: false, error: 'Tipo de acción desconocido: volar.' });

    const otro = JSON.parse(exportarJugada(jugadaCompleta()));
    otro.jugada.fases[0].acciones.push({ id: 'z', tipo: 'pase', actorId: 'ataque-9', receptorId: 'fantasma' });
    expect(importar(JSON.stringify(otro))).toEqual({ ok: false, error: 'La acción z usa un jugador inexistente: fantasma' });
  });

  it('rechaza puntos que no son números', () => {
    const datos = JSON.parse(exportarJugada(jugadaCompleta()));
    datos.jugada.jugadores[0].pos = { x: 'uno', y: 2 };
    expect(importar(JSON.stringify(datos)).ok).toBe(false);
  });
});

describe('normalizarBiblioteca', () => {
  it('acepta una biblioteca válida y descarta datos rotos', () => {
    const j = jugadaCompleta();
    expect(normalizarBiblioteca({ version: 1, libros: [{ id: 'l', nombre: 'L', jugadas: [j] }] })).toEqual({
      version: 1,
      libros: [{ id: 'l', nombre: 'L', jugadas: [j] }],
    });
    expect(normalizarBiblioteca({ libros: [{ id: 'l' }] })).toBeNull();
    expect(normalizarBiblioteca(null)).toBeNull();
  });
});

describe('nombreArchivo', () => {
  it('quita tildes y símbolos', () => {
    expect(nombreArchivo('Salida: línea 22 / ¡rápida!')).toBe('salida-linea-22-rapida.json');
    expect(nombreArchivo('***')).toBe('jugada.json');
  });
});
