import { create } from 'zustand';
import {
  agregarCarrera,
  agregarFase,
  agregarPase,
  agregarPatada,
  agregarTackle,
  eliminarAccion,
  eliminarFase,
  limpiarFase,
  type TipoMovimiento,
  type VariantePatada,
} from '../modelo/acciones';
import {
  agregarAnotacion,
  eliminarAnotacion,
  moverAnotacion,
  type NuevaAnotacion,
  type TipoSimbolo,
} from '../modelo/anotaciones';
import { crearJugadaInicial } from '../modelo/formaciones';
import { moverJugador, soltarBalon, type Jugada } from '../modelo/jugada';
import { obtenerModalidad } from '../modelo/modalidades';
import type { Modalidad, Punto } from '../modelo/tipos';

export type Herramienta =
  | 'mover'
  | 'carrera'
  | 'finta'
  | 'pase'
  | 'patada'
  | 'tackle'
  | 'simbolo'
  | 'texto'
  | 'lapiz'
  | 'borrar';

export const VELOCIDADES = [0.5, 1, 2] as const;

interface Reproduccion {
  /** Instante mostrado (s). null = modo edición: se ve el inicio de la fase activa. */
  tiempo: number | null;
  reproduciendo: boolean;
  velocidad: number;
  bucle: boolean;
}

interface EstadoTablero extends Reproduccion {
  modalidad: Modalidad;
  jugada: Jugada;
  herramienta: Herramienta;
  faseActiva: number;
  variantePatada: VariantePatada;
  simbolo: TipoSimbolo;
  textoNuevo: string;
  elegirSimbolo: (s: TipoSimbolo) => void;
  escribirTexto: (t: string) => void;
  agregarAnotacion: (a: NuevaAnotacion) => void;
  moverAnotacion: (id: string, destino: Punto) => void;
  /** Borra una acción o una anotación de la fase activa. */
  eliminarElemento: (id: string) => void;
  elegirHerramienta: (h: Herramienta) => void;
  elegirVariantePatada: (v: VariantePatada) => void;
  moverJugador: (id: string, destino: Punto) => void;
  soltarBalon: (punto: Punto) => void;
  agregarCarrera: (actorId: string, trazo: Punto[], tipo?: TipoMovimiento) => void;
  agregarPase: (actorId: string, receptorId: string) => void;
  agregarTackle: (actorId: string, objetivoId: string) => void;
  agregarPatada: (actorId: string, destino: Punto) => void;
  eliminarAccion: (accionId: string) => void;
  limpiarFase: () => void;
  elegirFase: (indice: number) => void;
  agregarFase: () => void;
  eliminarFaseActiva: () => void;
  reiniciar: () => void;
  // Reproducción
  reproducir: (desde: number) => void;
  pausar: () => void;
  detener: () => void;
  buscar: (t: number, indiceFase: number) => void;
  /** Avanza el reloj; al llegar al final se detiene o vuelve a empezar según el bucle. */
  avanzar: (dt: number, duracion: number) => void;
  elegirVelocidad: (v: number) => void;
  alternarBucle: () => void;
}

const modalidadInicial = obtenerModalidad('rugby15');

/** Toda edición vuelve al modo edición para que lo que se ve coincida con lo que se toca. */
const editar = { tiempo: null, reproduciendo: false } as const;

export const usarTablero = create<EstadoTablero>((set) => ({
  modalidad: modalidadInicial,
  jugada: crearJugadaInicial(modalidadInicial),
  herramienta: 'mover',
  faseActiva: 0,
  variantePatada: 'box',
  simbolo: 'ruck',
  textoNuevo: 'Nota',
  elegirSimbolo: (simbolo) => set({ simbolo, herramienta: 'simbolo', ...editar }),
  escribirTexto: (textoNuevo) => set({ textoNuevo }),
  agregarAnotacion: (a) =>
    set((s) => ({ jugada: agregarAnotacion(s.jugada, s.modalidad.cancha, s.faseActiva, a) })),
  moverAnotacion: (id, destino) =>
    set((s) => ({ jugada: moverAnotacion(s.jugada, s.modalidad.cancha, s.faseActiva, id, destino) })),
  eliminarElemento: (id) =>
    set((s) => ({ jugada: eliminarAnotacion(eliminarAccion(s.jugada, s.faseActiva, id), s.faseActiva, id) })),
  tiempo: null,
  reproduciendo: false,
  velocidad: 1,
  bucle: false,
  elegirHerramienta: (herramienta) => set({ herramienta, ...editar }),
  elegirVariantePatada: (variantePatada) => set({ variantePatada, herramienta: 'patada', ...editar }),
  moverJugador: (id, destino) =>
    set((s) => ({ jugada: moverJugador(s.jugada, s.modalidad.cancha, id, destino) })),
  soltarBalon: (punto) => set((s) => ({ jugada: soltarBalon(s.jugada, s.modalidad.cancha, punto) })),
  agregarCarrera: (actorId, trazo, tipo) =>
    set((s) => ({ jugada: agregarCarrera(s.jugada, s.faseActiva, actorId, trazo, tipo) })),
  agregarTackle: (actorId, objetivoId) =>
    set((s) => ({ jugada: agregarTackle(s.jugada, s.faseActiva, actorId, objetivoId) })),
  agregarPatada: (actorId, destino) =>
    set((s) => ({
      jugada: agregarPatada(s.jugada, s.faseActiva, actorId, destino, s.variantePatada),
    })),
  agregarPase: (actorId, receptorId) =>
    set((s) => ({ jugada: agregarPase(s.jugada, s.faseActiva, actorId, receptorId) })),
  eliminarAccion: (accionId) =>
    set((s) => ({ jugada: eliminarAccion(s.jugada, s.faseActiva, accionId) })),
  limpiarFase: () => set((s) => ({ jugada: limpiarFase(s.jugada, s.faseActiva), ...editar })),
  elegirFase: (indice) => set({ faseActiva: indice, ...editar }),
  agregarFase: () =>
    set((s) => {
      const jugada = agregarFase(s.jugada);
      return { jugada, faseActiva: jugada.fases.length - 1, ...editar };
    }),
  eliminarFaseActiva: () =>
    set((s) => {
      const jugada = eliminarFase(s.jugada, s.faseActiva);
      return { jugada, faseActiva: Math.min(s.faseActiva, jugada.fases.length - 1), ...editar };
    }),
  reiniciar: () =>
    set((s) => ({ jugada: crearJugadaInicial(s.modalidad, s.jugada.id), faseActiva: 0, ...editar })),
  reproducir: (desde) => set({ tiempo: desde, reproduciendo: true }),
  pausar: () => set({ reproduciendo: false }),
  detener: () => set({ ...editar }),
  buscar: (t, indiceFase) => set({ tiempo: t, faseActiva: indiceFase }),
  avanzar: (dt, duracion) =>
    set((s) => {
      if (!s.reproduciendo || s.tiempo === null) return {};
      const t = s.tiempo + dt * s.velocidad;
      if (t < duracion) return { tiempo: t };
      return s.bucle ? { tiempo: 0 } : { tiempo: duracion, reproduciendo: false };
    }),
  elegirVelocidad: (velocidad) => set({ velocidad }),
  alternarBucle: () => set((s) => ({ bucle: !s.bucle })),
}));
