import { create } from 'zustand';
import { crearJugadaInicial } from '../modelo/formaciones';
import { moverJugador, soltarBalon, type Jugada } from '../modelo/jugada';
import { obtenerModalidad } from '../modelo/modalidades';
import type { Modalidad, Punto } from '../modelo/tipos';

interface EstadoTablero {
  modalidad: Modalidad;
  jugada: Jugada;
  moverJugador: (id: string, destino: Punto) => void;
  soltarBalon: (punto: Punto) => void;
  reiniciar: () => void;
}

const modalidadInicial = obtenerModalidad('rugby15');

export const usarTablero = create<EstadoTablero>((set) => ({
  modalidad: modalidadInicial,
  jugada: crearJugadaInicial(modalidadInicial),
  moverJugador: (id, destino) =>
    set((s) => ({ jugada: moverJugador(s.jugada, s.modalidad.cancha, id, destino) })),
  soltarBalon: (punto) => set((s) => ({ jugada: soltarBalon(s.jugada, s.modalidad.cancha, punto) })),
  reiniciar: () => set((s) => ({ jugada: crearJugadaInicial(s.modalidad, s.jugada.id) })),
}));
