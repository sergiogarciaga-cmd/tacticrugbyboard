import { VELOCIDADES } from '../estado/tablero';
import { faseEn, type LineaDeTiempo } from '../motor/motor';

interface Props {
  linea: LineaDeTiempo;
  nombresFases: string[];
  faseMostrada: number;
  tiempo: number | null;
  reproduciendo: boolean;
  velocidad: number;
  bucle: boolean;
  alElegirFase: (i: number) => void;
  alAgregarFase: () => void;
  alEliminarFase: () => void;
  alLimpiarFase: () => void;
  alReproducir: () => void;
  alPausar: () => void;
  alEditar: () => void;
  alBuscar: (t: number, indiceFase: number) => void;
  alElegirVelocidad: (v: number) => void;
  alAlternarBucle: () => void;
}

const fmt = (s: number) => `${s.toFixed(1).replace('.', ',')} s`;

export function Reproductor(p: Props) {
  const { linea, faseMostrada, tiempo } = p;
  const modoVista = tiempo !== null;
  const t = tiempo ?? linea.fases[faseMostrada]?.inicio ?? 0;
  const total = p.nombresFases.length;

  return (
    <footer className="reproductor">
      <div className="fila fases" role="group" aria-label="Fases">
        {p.nombresFases.map((nombre, i) => (
          <button
            key={i}
            type="button"
            className="boton fase"
            aria-pressed={faseMostrada === i}
            onClick={() => p.alElegirFase(i)}
          >
            {nombre}
          </button>
        ))}
        <button type="button" className="boton secundario" onClick={p.alAgregarFase}>
          + Fase
        </button>
        <button type="button" className="boton secundario" onClick={p.alEliminarFase} disabled={total <= 1}>
          Eliminar fase
        </button>
        <button type="button" className="boton secundario" onClick={p.alLimpiarFase} disabled={modoVista}>
          Borrar flechas de la fase
        </button>
      </div>
      <div className="fila controles">
        <button
          type="button"
          className="boton icono"
          aria-label="Fase anterior"
          title="Fase anterior"
          onClick={() => p.alElegirFase(Math.max(0, faseMostrada - 1))}
          disabled={faseMostrada === 0}
        >
          ⏮
        </button>
        {p.reproduciendo ? (
          <button type="button" className="boton icono principal" aria-label="Pausa" title="Pausa" onClick={p.alPausar}>
            ⏸
          </button>
        ) : (
          <button
            type="button"
            className="boton icono principal"
            aria-label="Reproducir"
            title="Reproducir"
            onClick={p.alReproducir}
          >
            ▶
          </button>
        )}
        <button
          type="button"
          className="boton icono"
          aria-label="Fase siguiente"
          title="Fase siguiente"
          onClick={() => p.alElegirFase(Math.min(total - 1, faseMostrada + 1))}
          disabled={faseMostrada >= total - 1}
        >
          ⏭
        </button>
        <input
          className="barra-tiempo"
          type="range"
          min={0}
          max={linea.duracion}
          step={0.01}
          value={t}
          aria-label="Tiempo de la jugada"
          onChange={(e) => {
            const v = Number(e.target.value);
            p.alBuscar(v, faseEn(linea, v));
          }}
        />
        <span className="tiempo">
          {fmt(t)} / {fmt(linea.duracion)}
        </span>
        <div className="grupo" role="group" aria-label="Velocidad">
          {VELOCIDADES.map((v) => (
            <button
              key={v}
              type="button"
              className="boton velocidad"
              aria-pressed={p.velocidad === v}
              onClick={() => p.alElegirVelocidad(v)}
            >
              {String(v).replace('.', ',')}×
            </button>
          ))}
        </div>
        <button type="button" className="boton" aria-pressed={p.bucle} onClick={p.alAlternarBucle}>
          Bucle
        </button>
        {modoVista && (
          <button type="button" className="boton secundario" onClick={p.alEditar}>
            Volver a editar
          </button>
        )}
      </div>
    </footer>
  );
}
