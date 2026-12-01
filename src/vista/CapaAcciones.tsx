import { CATALOGO_ACCIONES, segmentoPase, trayectoriaCompleta, type Accion } from '../modelo/acciones';
import type { Jugada } from '../modelo/jugada';
import type { Punto } from '../modelo/tipos';
import { COLOR_PASE, COLORES_EQUIPO } from './colores';

interface Props {
  jugada: Jugada;
  indiceFase: number;
  /** Si se indica, tocar una flecha la elimina. */
  alTocar?: (accionId: string) => void;
}

const ANCHO_TRAZO = 3;
/** Radio (m) de la ficha: las flechas se recortan para no quedar debajo de ella. */
const RADIO_FICHA = 1.3;

/** Recorta una polilínea en sus extremos (m), sin dejarla vacía. */
export function recortar(puntos: Punto[], alInicio: number, alFinal: number): Punto[] {
  if (puntos.length < 2) return puntos;
  const largo = puntos.slice(1).reduce((t, p, i) => t + Math.hypot(p.x - puntos[i].x, p.y - puntos[i].y), 0);
  if (largo <= alInicio + alFinal + 0.5) return puntos;
  const mover = (a: Punto, b: Punto, d: number): Punto => {
    const l = Math.hypot(b.x - a.x, b.y - a.y) || 1;
    return { x: a.x + ((b.x - a.x) * d) / l, y: a.y + ((b.y - a.y) * d) / l };
  };
  const r = puntos.slice();
  r[0] = mover(r[0], r[1], Math.min(alInicio, Math.hypot(r[1].x - r[0].x, r[1].y - r[0].y) * 0.9));
  const n = r.length - 1;
  r[n] = mover(r[n], r[n - 1], Math.min(alFinal, Math.hypot(r[n].x - r[n - 1].x, r[n].y - r[n - 1].y) * 0.9));
  return r;
}

export function rutaSvg(puntos: Punto[]): string {
  return puntos.map((p, i) => `${i === 0 ? 'M' : 'L'}${p.x.toFixed(2)} ${p.y.toFixed(2)}`).join(' ');
}

/** Puntas de flecha en metros, para que mantengan el tamaño relativo a la cancha. */
export function DefinicionesFlechas() {
  const colores = {
    'punta-ataque': COLORES_EQUIPO.ataque.trazo,
    'punta-defensa': COLORES_EQUIPO.defensa.trazo,
    'punta-pase': COLOR_PASE,
  };
  return (
    <defs>
      {Object.entries(colores).map(([id, color]) => (
        <marker
          key={id}
          id={id}
          viewBox="0 0 10 10"
          refX={7}
          refY={5}
          markerUnits="userSpaceOnUse"
          markerWidth={2.2}
          markerHeight={2.2}
          orient="auto-start-reverse"
        >
          <path d="M0 0 L10 5 L0 10 z" fill={color} />
        </marker>
      ))}
    </defs>
  );
}

interface Geometria {
  puntos: Punto[];
  color: string;
  punta: string;
  /** Para carreras: ficha fantasma en el destino. */
  destino?: { pos: Punto; numero: number };
}

function geometria(jugada: Jugada, indiceFase: number, a: Accion): Geometria | undefined {
  if (a.tipo === 'carrera') {
    const actor = jugada.jugadores.find((j) => j.id === a.actorId);
    const equipo = actor?.equipo ?? 'ataque';
    const completa = trayectoriaCompleta(jugada, indiceFase, a);
    return {
      puntos: recortar(completa, RADIO_FICHA, RADIO_FICHA),
      color: COLORES_EQUIPO[equipo].trazo,
      punta: `punta-${equipo}`,
      destino: actor && { pos: completa[completa.length - 1], numero: actor.numero },
    };
  }
  const seg = segmentoPase(jugada, indiceFase, a);
  return seg && { puntos: recortar(seg, RADIO_FICHA, RADIO_FICHA + 0.2), color: COLOR_PASE, punta: 'punta-pase' };
}

/** Dibuja las acciones de la fase como flechas. El trazo depende del tipo, según el catálogo. */
export function CapaAcciones({ jugada, indiceFase, alTocar }: Props) {
  const fase = jugada.fases[indiceFase];
  if (!fase) return null;
  return (
    <g className="capa-acciones" fill="none" strokeLinecap="round" strokeLinejoin="round">
      {fase.acciones.map((a) => {
        const g = geometria(jugada, indiceFase, a);
        if (!g) return null;
        const d = rutaSvg(g.puntos);
        const discontinuo = CATALOGO_ACCIONES[a.tipo].trazo === 'discontinuo';
        return (
          <g
            key={a.id}
            data-accion={a.id}
            data-tipo={a.tipo}
            className={alTocar ? 'accion borrable' : 'accion'}
            onPointerDown={
              alTocar
                ? (e) => {
                    e.stopPropagation();
                    alTocar(a.id);
                  }
                : undefined
            }
          >
            <title>{CATALOGO_ACCIONES[a.tipo].nombre}</title>
            {alTocar && <path d={d} stroke="transparent" strokeWidth={2.5} />}
            {g.destino && (
              <g transform={`translate(${g.destino.pos.x} ${g.destino.pos.y})`} opacity={0.75}>
                <circle
                  r={RADIO_FICHA}
                  fill="rgba(0,0,0,0.15)"
                  stroke={g.color}
                  strokeWidth={2}
                  vectorEffect="non-scaling-stroke"
                  strokeDasharray="4 3"
                />
                <text
                  fill={g.color}
                  fontSize={1.2}
                  fontWeight={700}
                  textAnchor="middle"
                  dominantBaseline="central"
                  fontFamily="system-ui, sans-serif"
                  stroke="none"
                >
                  {g.destino.numero}
                </text>
              </g>
            )}
            <path
              d={d}
              stroke={g.color}
              strokeWidth={ANCHO_TRAZO}
              vectorEffect="non-scaling-stroke"
              strokeDasharray={discontinuo ? '9 7' : undefined}
              markerEnd={`url(#${g.punta})`}
            />
          </g>
        );
      })}
    </g>
  );
}
