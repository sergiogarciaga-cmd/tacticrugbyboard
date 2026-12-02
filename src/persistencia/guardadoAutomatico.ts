import { usarTablero } from '../estado/tablero';
import type { Almacen } from './almacen';

/**
 * Carga la biblioteca guardada y, a partir de ahí, la guarda tras cada cambio (con una pequeña
 * espera para agrupar cambios seguidos, como un arrastre). No guarda nada antes de terminar de
 * cargar, para no pisar lo guardado. Devuelve una función para detenerlo.
 */
export async function iniciarGuardadoAutomatico(almacen: Almacen, espera = 400): Promise<() => void> {
  const { cargarBiblioteca, marcarGuardado } = usarTablero.getState();
  try {
    const guardada = await almacen.cargar();
    if (guardada && guardada.libros.length > 0) cargarBiblioteca(guardada);
  } catch {
    marcarGuardado('sin-almacen');
    return () => {};
  }
  marcarGuardado('guardado');

  let temporizador: ReturnType<typeof setTimeout> | undefined;
  const guardarAhora = async () => {
    try {
      await almacen.guardar(usarTablero.getState().biblioteca);
      marcarGuardado('guardado');
    } catch {
      marcarGuardado('sin-almacen');
    }
  };
  const cancelar = usarTablero.subscribe((s, previo) => {
    if (s.biblioteca === previo.biblioteca) return;
    if (s.estadoGuardado !== 'guardando') marcarGuardado('guardando');
    clearTimeout(temporizador);
    temporizador = setTimeout(guardarAhora, espera);
  });
  return () => {
    clearTimeout(temporizador);
    cancelar();
  };
}
