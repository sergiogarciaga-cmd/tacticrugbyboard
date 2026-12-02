import { beforeEach, describe, expect, it, vi } from 'vitest';
import { usarTablero } from '../estado/tablero';
import { bibliotecaInicial, crearLibro } from '../modelo/biblioteca';
import { RUGBY_15 } from '../modelo/modalidades';
import { almacenEnMemoria } from './almacen';
import { iniciarGuardadoAutomatico } from './guardadoAutomatico';

const estado = () => usarTablero.getState();

describe('guardado automático', () => {
  beforeEach(() => {
    vi.useRealTimers();
    estado().cargarBiblioteca(bibliotecaInicial(RUGBY_15));
  });

  it('carga la biblioteca guardada y abre su primera jugada', async () => {
    const guardada = crearLibro(bibliotecaInicial(RUGBY_15), 'Defensa').biblioteca;
    const detener = await iniciarGuardadoAutomatico(almacenEnMemoria(guardada), 0);
    expect(estado().biblioteca.libros.map((l) => l.nombre)).toEqual(['Mi libro de jugadas', 'Defensa']);
    expect(estado().jugada.id).toBe(guardada.libros[0].jugadas[0].id);
    expect(estado().estadoGuardado).toBe('guardado');
    detener();
  });

  it('guarda tras un cambio en la jugada abierta', async () => {
    vi.useFakeTimers();
    const almacen = almacenEnMemoria();
    const detener = await iniciarGuardadoAutomatico(almacen, 100);
    estado().agregarFase();
    expect(estado().estadoGuardado).toBe('guardando');
    await vi.advanceTimersByTimeAsync(150);
    expect(almacen.guardada?.libros[0].jugadas[0].fases).toHaveLength(2);
    expect(estado().estadoGuardado).toBe('guardado');
    detener();
  });

  it('si no hay almacén disponible lo indica y no falla', async () => {
    const roto = { cargar: () => Promise.reject(new Error('bloqueado')), guardar: () => Promise.resolve() };
    const detener = await iniciarGuardadoAutomatico(roto);
    expect(estado().estadoGuardado).toBe('sin-almacen');
    detener();
  });
});
