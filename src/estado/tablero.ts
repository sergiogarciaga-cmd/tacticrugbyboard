import { create } from 'zustand';
import { agregarCarrera, agregarPase, eliminarAccion, limpiarFase } from '../modelo/acciones';
import { crearJugadaInicial } from '../modelo/formaciones';
import { moverJugador, soltarBalon, type Jugada } from '../modelo/jugada';
import { obtenerModalidad } from '../modelo/modalidades';
import type { Modalidad, Punto } from '../modelo/tipos';

export type Herramienta = 'mover' | 'carrera' | 'pase' | 'borrar';

interface EstadoTablero {
  modalidad: Modalidad;
  jugada: Jugada;
  herramienta: Herramienta;
  faseActiva: number;
  elegirHerramienta: (h: Herramienta) => void;
  moverJugador: (id: string, destino: Punto) => void;
  soltarBalon: (punto: Punto) => void;
  agregarCarrera: (actorId: string, trazo: Punto[]) => void;
  agregarPase: (actorId: string, receptorId: string) => void;
  eliminarAccion: (accionId: string) => void;
  limpiarFase: () => void;
  reiniciar: () => void;
}

const modalidadInicial = obtenerModalidad('rugby15');

export const usarTablero = create<EstadoTablero>((set) => ({
  modalidad: modalidadInicial,
  jugada: crearJugadaInicial(modalidadInicial),
  herramienta: 'mover',
  faseActiva: 0,
  elegirHerramienta: (herramienta) => set({ herramienta }),
  moverJugador: (id, destino) =>
    set((s) => ({ jugada: moverJugador(s.jugada, s.modalidad.cancha, id, destino) })),
  soltarBalon: (punto) => set((s) => ({ jugada: soltarBalon(s.jugada, s.modalidad.cancha, punto) })),
  agregarCarrera: (actorId, trazo) =>
    set((s) => ({ jugada: agregarCarrera(s.jugada, s.faseActiva, actorId, trazo) })),
  agregarPase: (actorId, receptorId) =>
    set((s) => ({ jugada: agregarPase(s.jugada, s.faseActiva, actorId, receptorId) })),
  eliminarAccion: (accionId) =>
    set((s) => ({ jugada: eliminarAccion(s.jugada, s.faseActiva, accionId) })),
  limpiarFase: () => set((s) => ({ jugada: limpiarFase(s.jugada, s.faseActiva) })),
  reiniciar: () => set((s) => ({ jugada: crearJugadaInicial(s.modalidad, s.jugada.id) })),
}));
