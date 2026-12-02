import { useEffect, useMemo, useState } from 'react';
import { usarTablero, type Herramienta } from './estado/tablero';
import { NOMBRES_PATADA, posicionesAlInicioDeFase, type VariantePatada } from './modelo/acciones';
import { LARGO_MAXIMO_TEXTO, NOMBRES_SIMBOLO, type TipoSimbolo } from './modelo/anotaciones';
import { generarMarcas } from './modelo/cancha';
import { DESPLAZAMIENTO_BALON } from './modelo/jugada';
import type { Punto } from './modelo/tipos';
import { calcularLineaDeTiempo, estadoEn } from './motor/motor';
import { Cancha } from './vista/Cancha';
import { CapaAcciones, MarcaTackle } from './vista/CapaAcciones';
import { CapaAnotaciones } from './vista/CapaAnotaciones';
import { CapaAnotar } from './vista/CapaAnotar';
import { CapaDibujo, type HerramientaDibujo } from './vista/CapaDibujo';
import { FichaBalon } from './vista/FichaBalon';
import { FichaJugador } from './vista/FichaJugador';
import { buscarLibro } from './modelo/biblioteca';
import { CATEGORIAS } from './modelo/jugada';
import { PanelLibros } from './vista/PanelLibros';
import { Reproductor } from './vista/Reproductor';

const TEXTO_GUARDADO = {
  cargando: 'Cargando…',
  guardando: 'Guardando…',
  guardado: 'Guardado en este dispositivo',
  'sin-almacen': 'Este navegador no permite guardar: exporta tus jugadas',
} as const;

const HERRAMIENTAS: { id: Herramienta; nombre: string; ayuda: string }[] = [
  { id: 'mover', nombre: 'Mover', ayuda: 'Arrastra jugadores, balón, símbolos y textos' },
  { id: 'carrera', nombre: 'Carrera', ayuda: 'Toca un jugador y dibuja su recorrido' },
  { id: 'finta', nombre: 'Finta', ayuda: 'Dibuja el recorrido con sus cambios de dirección (side-step)' },
  { id: 'pase', nombre: 'Pase', ayuda: 'Arrastra del pasador al receptor' },
  { id: 'patada', nombre: 'Patada', ayuda: 'Arrastra del pateador al punto donde cae el balón' },
  { id: 'tackle', nombre: 'Tackle', ayuda: 'Arrastra del placador al rival' },
  { id: 'simbolo', nombre: 'Símbolo', ayuda: 'Toca la cancha para poner el símbolo' },
  { id: 'texto', nombre: 'Texto', ayuda: 'Escribe el texto y toca la cancha para ponerlo' },
  { id: 'lapiz', nombre: 'Lápiz', ayuda: 'Dibuja a mano alzada' },
  { id: 'borrar', nombre: 'Borrar', ayuda: 'Toca una flecha, símbolo o texto para borrarlo' },
];

export function App() {
  const t = usarTablero();
  const [panelAbierto, setPanelAbierto] = useState(false);
  const libroActivo = buscarLibro(t.biblioteca, t.libroActivoId);
  const { modalidad, jugada, herramienta, faseActiva, tiempo, reproduciendo } = t;
  const nombrePosicion = useMemo(
    () => new Map(modalidad.plantilla.map((p) => [p.numero, p.posicion])),
    [modalidad],
  );
  const limites = useMemo(() => generarMarcas(modalidad.cancha).limites, [modalidad]);
  const linea = useMemo(() => calcularLineaDeTiempo(jugada), [jugada]);

  // Bucle de animación: solo corre mientras se reproduce.
  const { avanzar } = t;
  useEffect(() => {
    if (!reproduciendo) return;
    let anterior = performance.now();
    let id = requestAnimationFrame(function paso(ahora) {
      avanzar(Math.min(0.1, (ahora - anterior) / 1000), linea.duracion);
      anterior = ahora;
      id = requestAnimationFrame(paso);
    });
    return () => cancelAnimationFrame(id);
  }, [reproduciendo, linea.duracion, avanzar]);

  const modoVista = tiempo !== null;
  const animado = modoVista ? estadoEn(linea, tiempo) : null;
  const faseMostrada = animado ? animado.indiceFase : faseActiva;

  // Modo edición: posiciones y balón al inicio de la fase activa.
  const inicioFase = posicionesAlInicioDeFase(jugada, faseActiva);
  const balonFase = linea.fases[faseActiva]?.balonInicial ?? jugada.balon;
  const posBalonEdicion: Punto =
    'pos' in balonFase
      ? balonFase.pos
      : (() => {
          const p = inicioFase.get(balonFase.portadorId) ?? { x: 0, y: 0 };
          return { x: p.x + DESPLAZAMIENTO_BALON.x, y: p.y + DESPLAZAMIENTO_BALON.y };
        })();

  const posiciones = animado ? animado.jugadores : inicioFase;
  const posBalon = animado ? animado.balon.pos : posBalonEdicion;
  // Las posiciones de partida solo se editan en la primera fase; las demás salen de las carreras.
  const puedeMover = !modoVista && herramienta === 'mover' && faseActiva === 0;
  const anotando = !modoVista && (herramienta === 'simbolo' || herramienta === 'texto' || herramienta === 'lapiz');
  const dibujando = !modoVista && !anotando && herramienta !== 'mover' && herramienta !== 'borrar';
  const ayuda =
    herramienta === 'mover' && faseActiva > 0
      ? 'Las posiciones de partida se cambian en la Fase 1; símbolos y textos se mueven en cualquier fase'
      : HERRAMIENTAS.find((h) => h.id === herramienta)?.ayuda;

  const irAFase = (i: number) => {
    if (modoVista) t.buscar(linea.fases[i].inicio, i);
    else t.elegirFase(i);
  };

  return (
    <div className="app">
      <header className="barra">
        <button
          type="button"
          className="boton"
          aria-pressed={panelAbierto}
          aria-controls="panel-libros"
          onClick={() => setPanelAbierto(!panelAbierto)}
        >
          Libros de jugadas
        </button>
        <div className="jugada-abierta">
          <span className="nombre">{jugada.nombre}</span>
          <span className="ruta">
            {libroActivo?.nombre} · {CATEGORIAS[jugada.categoria]} · {modalidad.nombre}
          </span>
        </div>
        <span className="estado-guardado" role="status">{TEXTO_GUARDADO[t.estadoGuardado]}</span>
        <span className="leyenda" aria-hidden="true">
          <span className="punto ataque" /> Ataque
          <span className="punto defensa" /> Defensa
        </span>
        <button type="button" className="boton" onClick={t.reiniciar}>
          Restablecer formación
        </button>
      </header>
      <nav className="herramientas" aria-label="Herramientas">
        {HERRAMIENTAS.map((h) => (
          <button
            key={h.id}
            type="button"
            className="boton herramienta"
            aria-pressed={!modoVista && herramienta === h.id}
            onClick={() => t.elegirHerramienta(h.id)}
          >
            {h.nombre}
          </button>
        ))}
        {herramienta === 'patada' && !modoVista && (
          <span className="grupo" role="group" aria-label="Tipo de patada">
            {(Object.keys(NOMBRES_PATADA) as VariantePatada[]).map((v) => (
              <button
                key={v}
                type="button"
                className="boton subopcion"
                aria-pressed={t.variantePatada === v}
                onClick={() => t.elegirVariantePatada(v)}
              >
                {NOMBRES_PATADA[v]}
              </button>
            ))}
          </span>
        )}
        {herramienta === 'simbolo' && !modoVista && (
          <span className="grupo" role="group" aria-label="Símbolo">
            {(Object.keys(NOMBRES_SIMBOLO) as TipoSimbolo[]).map((v) => (
              <button
                key={v}
                type="button"
                className="boton subopcion"
                aria-pressed={t.simbolo === v}
                onClick={() => t.elegirSimbolo(v)}
              >
                {NOMBRES_SIMBOLO[v]}
              </button>
            ))}
          </span>
        )}
        {herramienta === 'texto' && !modoVista && (
          <input
            id="texto-nuevo"
            className="campo-texto"
            type="text"
            value={t.textoNuevo}
            maxLength={LARGO_MAXIMO_TEXTO}
            aria-label="Texto a poner en la cancha"
            onChange={(e) => t.escribirTexto(e.target.value)}
          />
        )}
        <span className="ayuda">{modoVista ? 'Viendo la animación. Toca una herramienta para editar.' : ayuda}</span>
      </nav>
      <div className="cuerpo">
      {panelAbierto && (
        <div id="panel-libros">
          <PanelLibros alCerrar={() => setPanelAbierto(false)} />
        </div>
      )}
      <main className={`tablero ${modoVista ? 'modo-vista' : ''}`}>
        <Cancha cancha={modalidad.cancha}>
          <CapaAnotaciones
            anotaciones={jugada.fases[faseMostrada]?.anotaciones ?? []}
            modo={modoVista ? 'ver' : herramienta === 'mover' ? 'mover' : herramienta === 'borrar' ? 'borrar' : 'ver'}
            alMover={t.moverAnotacion}
            alBorrar={t.eliminarElemento}
          />
          <g opacity={modoVista ? 0.35 : 1}>
            <CapaAcciones
              jugada={jugada}
              indiceFase={faseMostrada}
              alTocar={!modoVista && herramienta === 'borrar' ? t.eliminarElemento : undefined}
            />
          </g>
          <g className="capa-fichas" pointerEvents={puedeMover ? undefined : 'none'}>
            {jugada.jugadores.map((j) => (
              <FichaJugador
                key={j.id}
                jugador={{ ...j, pos: posiciones.get(j.id) ?? j.pos }}
                posicion={nombrePosicion.get(j.numero) ?? ''}
                alMover={t.moverJugador}
              />
            ))}
            <FichaBalon posicion={posBalon} altura={animado?.balon.altura ?? 0} alSoltar={t.soltarBalon} />
          </g>
          {animado?.placajes.map((p) => <MarcaTackle key={p.accionId} punto={p.punto} />)}
          {anotando && (
            <CapaAnotar
              herramienta={herramienta}
              simbolo={t.simbolo}
              texto={t.textoNuevo}
              limites={limites}
              alAgregar={t.agregarAnotacion}
            />
          )}
          {dibujando && (
            <CapaDibujo
              jugada={jugada}
              indiceFase={faseActiva}
              herramienta={herramienta as HerramientaDibujo}
              limites={limites}
              alTerminarCarrera={t.agregarCarrera}
              alTerminarPase={t.agregarPase}
              alTerminarTackle={t.agregarTackle}
              alTerminarPatada={t.agregarPatada}
            />
          )}
        </Cancha>
      </main>
      </div>
      <Reproductor
        linea={linea}
        nombresFases={jugada.fases.map((f) => f.nombre)}
        faseMostrada={faseMostrada}
        tiempo={tiempo}
        reproduciendo={reproduciendo}
        velocidad={t.velocidad}
        bucle={t.bucle}
        alElegirFase={irAFase}
        alAgregarFase={t.agregarFase}
        alEliminarFase={t.eliminarFaseActiva}
        alLimpiarFase={t.limpiarFase}
        alReproducir={() => {
          const desde =
            tiempo === null ? (linea.fases[faseActiva]?.inicio ?? 0) : tiempo >= linea.duracion ? 0 : tiempo;
          t.reproducir(desde);
        }}
        alPausar={t.pausar}
        alEditar={() => t.elegirFase(faseMostrada)}
        alBuscar={(v, i) => {
          t.pausar();
          t.buscar(v, i);
        }}
        alElegirVelocidad={t.elegirVelocidad}
        alAlternarBucle={t.alternarBucle}
      />
    </div>
  );
}
