import { useMemo } from 'react';
import { usarTablero } from './estado/tablero';
import { posicionBalon } from './modelo/jugada';
import { Cancha } from './vista/Cancha';
import { FichaBalon } from './vista/FichaBalon';
import { FichaJugador } from './vista/FichaJugador';

export function App() {
  const { modalidad, jugada, moverJugador, soltarBalon, reiniciar } = usarTablero();
  const nombrePosicion = useMemo(
    () => new Map(modalidad.plantilla.map((p) => [p.numero, p.posicion])),
    [modalidad],
  );

  return (
    <div className="app">
      <header className="barra">
        <h1>Pizarra táctica de rugby</h1>
        <span className="modalidad">{modalidad.nombre}</span>
        <span className="leyenda">
          <span className="punto ataque" /> Ataque
          <span className="punto defensa" /> Defensa
        </span>
        <button type="button" className="boton" onClick={reiniciar}>
          Restablecer formación
        </button>
      </header>
      <main className="tablero">
        <Cancha cancha={modalidad.cancha}>
          {jugada.jugadores.map((j) => (
            <FichaJugador
              key={j.id}
              jugador={j}
              posicion={nombrePosicion.get(j.numero) ?? ''}
              alMover={moverJugador}
            />
          ))}
          <FichaBalon posicion={posicionBalon(jugada)} alSoltar={soltarBalon} />
        </Cancha>
      </main>
    </div>
  );
}
