import { useMemo } from 'react';
import { usarTablero, type Herramienta } from './estado/tablero';
import { posicionesAlInicioDeFase } from './modelo/acciones';
import { generarMarcas } from './modelo/cancha';
import { posicionBalon } from './modelo/jugada';
import { Cancha } from './vista/Cancha';
import { CapaAcciones } from './vista/CapaAcciones';
import { CapaDibujo } from './vista/CapaDibujo';
import { FichaBalon } from './vista/FichaBalon';
import { FichaJugador } from './vista/FichaJugador';

const HERRAMIENTAS: { id: Herramienta; nombre: string; ayuda: string }[] = [
  { id: 'mover', nombre: 'Mover', ayuda: 'Arrastra jugadores y balón' },
  { id: 'carrera', nombre: 'Carrera', ayuda: 'Toca un jugador y dibuja su recorrido' },
  { id: 'pase', nombre: 'Pase', ayuda: 'Arrastra del pasador al receptor' },
  { id: 'borrar', nombre: 'Borrar', ayuda: 'Toca una flecha para borrarla' },
];

export function App() {
  const t = usarTablero();
  const { modalidad, jugada, herramienta, faseActiva } = t;
  const nombrePosicion = useMemo(
    () => new Map(modalidad.plantilla.map((p) => [p.numero, p.posicion])),
    [modalidad],
  );
  const limites = useMemo(() => generarMarcas(modalidad.cancha).limites, [modalidad]);
  const inicioFase = posicionesAlInicioDeFase(jugada, faseActiva);
  const ayuda = HERRAMIENTAS.find((h) => h.id === herramienta)?.ayuda;
  const dibujando = herramienta === 'carrera' || herramienta === 'pase';

  return (
    <div className="app">
      <header className="barra">
        <h1>Pizarra táctica de rugby</h1>
        <span className="modalidad">{modalidad.nombre}</span>
        <span className="leyenda">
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
            aria-pressed={herramienta === h.id}
            onClick={() => t.elegirHerramienta(h.id)}
          >
            {h.nombre}
          </button>
        ))}
        <span className="ayuda">{ayuda}</span>
        <button type="button" className="boton secundario" onClick={t.limpiarFase}>
          Borrar todas las flechas
        </button>
      </nav>
      <main className={`tablero herramienta-${herramienta}`}>
        <Cancha cancha={modalidad.cancha}>
          <CapaAcciones
            jugada={jugada}
            indiceFase={faseActiva}
            alTocar={herramienta === 'borrar' ? t.eliminarAccion : undefined}
          />
          <g className="capa-fichas" pointerEvents={herramienta === 'mover' ? undefined : 'none'}>
            {jugada.jugadores.map((j) => (
              <FichaJugador
                key={j.id}
                jugador={{ ...j, pos: inicioFase.get(j.id) ?? j.pos }}
                posicion={nombrePosicion.get(j.numero) ?? ''}
                alMover={t.moverJugador}
              />
            ))}
            <FichaBalon posicion={posicionBalon(jugada)} alSoltar={t.soltarBalon} />
          </g>
          {dibujando && (
            <CapaDibujo
              jugada={jugada}
              indiceFase={faseActiva}
              herramienta={herramienta}
              limites={limites}
              alTerminarCarrera={t.agregarCarrera}
              alTerminarPase={t.agregarPase}
            />
          )}
        </Cancha>
      </main>
    </div>
  );
}
