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
import * as B from '../modelo/biblioteca';
import { crearJugadaInicial } from '../modelo/formaciones';
import { importar } from '../modelo/intercambio';
import { moverJugador, soltarBalon, type Categoria, type Jugada } from '../modelo/jugada';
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

export type EstadoGuardado = 'cargando' | 'guardando' | 'guardado' | 'sin-almacen';

interface Biblio {
  biblioteca: B.Biblioteca;
  libroActivoId: string;
  estadoGuardado: EstadoGuardado;
  /** Carga una biblioteca guardada y abre su primera jugada. */
  cargarBiblioteca: (b: B.Biblioteca) => void;
  marcarGuardado: (e: EstadoGuardado) => void;
  abrirJugada: (libroId: string, jugadaId: string) => void;
  crearLibro: (nombre: string) => void;
  renombrarLibro: (libroId: string, nombre: string) => void;
  duplicarLibro: (libroId: string) => void;
  eliminarLibro: (libroId: string) => void;
  crearJugada: (nombre: string, categoria: Categoria) => void;
  renombrarJugada: (jugadaId: string, nombre: string) => void;
  cambiarCategoria: (jugadaId: string, categoria: Categoria) => void;
  duplicarJugada: (jugadaId: string) => void;
  eliminarJugada: (jugadaId: string) => void;
  /** Importa un archivo JSON. Devuelve un mensaje para mostrar al usuario. */
  importarTexto: (texto: string) => { ok: boolean; mensaje: string };
}

interface EstadoTablero extends Reproduccion, Biblio {
  modalidad: Modalidad;
  /** Jugada abierta en el tablero (copia de trabajo; cada cambio se guarda en su libro). */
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

const bibliotecaDeInicio = B.bibliotecaInicial(modalidadInicial);

/** Estado para abrir una jugada: vuelve a la fase 1 en modo edición. */
function abrir(libroId: string, jugada: Jugada) {
  return { libroActivoId: libroId, jugada, faseActiva: 0, ...editar };
}

export const usarTablero = create<EstadoTablero>((setBase, get) => {
  // Todo cambio de la jugada abierta se copia a su libro, para que se guarde.
  type Parcial = Partial<EstadoTablero>;
  const set = (p: Parcial | ((s: EstadoTablero) => Parcial)) =>
    setBase((s) => {
      const r = typeof p === 'function' ? p(s) : p;
      if (r.jugada && r.jugada !== s.jugada && !r.biblioteca) {
        return { ...r, biblioteca: B.guardarJugada(s.biblioteca, r.libroActivoId ?? s.libroActivoId, r.jugada) };
      }
      return r;
    });

  /** Tras cambiar la biblioteca, abre una jugada válida (la indicada o la primera disponible). */
  const abrirTras = (biblioteca: B.Biblioteca, libroId?: string, jugadaId?: string): Parcial => {
    const s = get();
    let b = biblioteca;
    // Si el libro indicado no existe, se usa el activo o el primero que quede.
    const libro =
      (libroId && B.buscarLibro(b, libroId)) || B.buscarLibro(b, s.libroActivoId) || b.libros[0];
    if (!libro) {
      b = B.bibliotecaInicial(s.modalidad);
      return { biblioteca: b, ...abrir(b.libros[0].id, b.libros[0].jugadas[0]) };
    }
    const elegida = libro.jugadas.find((j) => j.id === jugadaId) ?? libro.jugadas[0];
    if (elegida) return { biblioteca: b, ...abrir(libro.id, elegida) };
    // Libro vacío: se le crea una jugada para que el tablero siempre tenga algo abierto.
    const creada = B.crearJugada(b, libro.id, s.modalidad, 'Nueva jugada', 'ataque-fases');
    b = creada.biblioteca;
    return { biblioteca: b, ...abrir(libro.id, B.buscarLibro(b, libro.id)!.jugadas[0]) };
  };

  return {
  modalidad: modalidadInicial,
  biblioteca: bibliotecaDeInicio,
  libroActivoId: bibliotecaDeInicio.libros[0].id,
  jugada: bibliotecaDeInicio.libros[0].jugadas[0],
  estadoGuardado: 'cargando',
  cargarBiblioteca: (b) => set(() => abrirTras(b)),
  marcarGuardado: (estadoGuardado) => setBase({ estadoGuardado }),
  abrirJugada: (libroId, jugadaId) => set(() => abrirTras(get().biblioteca, libroId, jugadaId)),
  crearLibro: (nombre) =>
    set((s) => {
      const { biblioteca, libroId } = B.crearLibro(s.biblioteca, nombre);
      return abrirTras(biblioteca, libroId);
    }),
  renombrarLibro: (libroId, nombre) => set((s) => ({ biblioteca: B.renombrarLibro(s.biblioteca, libroId, nombre) })),
  duplicarLibro: (libroId) =>
    set((s) => {
      const { biblioteca, libroId: nuevo } = B.duplicarLibro(s.biblioteca, libroId);
      return abrirTras(biblioteca, nuevo);
    }),
  eliminarLibro: (libroId) =>
    set((s) => {
      const biblioteca = B.eliminarLibro(s.biblioteca, libroId);
      return libroId === s.libroActivoId ? abrirTras(biblioteca) : { biblioteca };
    }),
  crearJugada: (nombre, categoria) =>
    set((s) => {
      const { biblioteca, jugadaId } = B.crearJugada(s.biblioteca, s.libroActivoId, s.modalidad, nombre, categoria);
      return abrirTras(biblioteca, s.libroActivoId, jugadaId);
    }),
  renombrarJugada: (jugadaId, nombre) =>
    set((s) => {
      const biblioteca = B.renombrarJugada(s.biblioteca, s.libroActivoId, jugadaId, nombre);
      const abierta = jugadaId === s.jugada.id ? B.buscarLibro(biblioteca, s.libroActivoId)?.jugadas.find((j) => j.id === jugadaId) : undefined;
      return abierta ? { biblioteca, jugada: abierta } : { biblioteca };
    }),
  cambiarCategoria: (jugadaId, categoria) =>
    set((s) => {
      const biblioteca = B.cambiarCategoria(s.biblioteca, s.libroActivoId, jugadaId, categoria);
      const abierta = jugadaId === s.jugada.id ? B.buscarLibro(biblioteca, s.libroActivoId)?.jugadas.find((j) => j.id === jugadaId) : undefined;
      return abierta ? { biblioteca, jugada: abierta } : { biblioteca };
    }),
  duplicarJugada: (jugadaId) =>
    set((s) => {
      const { biblioteca, jugadaId: nueva } = B.duplicarJugada(s.biblioteca, s.libroActivoId, jugadaId);
      return abrirTras(biblioteca, s.libroActivoId, nueva);
    }),
  eliminarJugada: (jugadaId) =>
    set((s) => {
      const biblioteca = B.eliminarJugada(s.biblioteca, s.libroActivoId, jugadaId);
      return jugadaId === s.jugada.id ? abrirTras(biblioteca, s.libroActivoId) : { biblioteca };
    }),
  importarTexto: (texto) => {
    const r = importar(texto);
    if (!r.ok) return { ok: false, mensaje: r.error };
    const s = get();
    if (r.tipo === 'libro') {
      let { biblioteca, libroId } = B.crearLibro(s.biblioteca, r.nombre);
      for (const j of r.jugadas) biblioteca = B.agregarJugada(biblioteca, libroId, j).biblioteca;
      set(() => abrirTras(biblioteca, libroId));
      return { ok: true, mensaje: `Libro «${r.nombre}» importado con ${r.jugadas.length} jugada(s).` };
    }
    const { biblioteca, jugadaId } = B.agregarJugada(s.biblioteca, s.libroActivoId, r.jugadas[0]);
    set(() => abrirTras(biblioteca, s.libroActivoId, jugadaId));
    return { ok: true, mensaje: `Jugada «${r.jugadas[0].nombre}» importada.` };
  },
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
    set((s) => ({
      jugada: crearJugadaInicial(s.modalidad, s.jugada.id, s.jugada.nombre, s.jugada.categoria),
      faseActiva: 0,
      ...editar,
    })),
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
  };
});
