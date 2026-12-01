import {
  CATALOGO_ACCIONES,
  NOMBRES_PATADA,
  posicionesAlFinalDeFase,
  posicionesAlInicioDeFase,
  segmentoPase,
  trayectoriaCompleta,
  type Accion,
} from '../modelo/acciones';
import type { Jugada } from '../modelo/jugada';
import type { Punto } from '../modelo/tipos';
import { COLOR_PASE, COLOR_PATADA, COLOR_TACKLE, COLORES_EQUIPO } from './colores';
import { arco, recortar, rutaSvg, zigzag } from './geometria';

export { rutaSvg } from './geometria';

interface Props {
  jugada: Jugada;
  indiceFase: number;
  /** Si se indica, tocar una flecha la elimina. */
  alTocar?: (accionId: string) => void;
}

const ANCHO_TRAZO = 3;
/** Radio (m) de la ficha: las flechas se recortan para no quedar debajo de ella. */
const RADIO_FICHA = 1.3;

/** Puntas de flecha en metros, para que mantengan el tamaño relativo a la cancha. */
export function DefinicionesFlechas() {
  const colores = {
    'punta-ataque': COLORES_EQUIPO.ataque.trazo,
    'punta-defensa': COLORES_EQUIPO.defensa.trazo,
    'punta-pase': COLOR_PASE,
    'punta-patada': COLOR_PATADA,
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

/** Marca "X" de tackle, en metros. */
export function MarcaTackle({ punto, opacidad = 1 }: { punto: Punto; opacidad?: number }) {
  const r = 1.1;
  return (
    <g transform={`translate(${punto.x} ${punto.y})`} opacity={opacidad} pointerEvents="none">
      <path d={`M${-r} ${-r} L${r} ${r} M${r} ${-r} L${-r} ${r}`} stroke="#111" strokeWidth={0.75} strokeLinecap="round" />
      <path d={`M${-r} ${-r} L${r} ${r} M${r} ${-r} L${-r} ${r}`} stroke={COLOR_TACKLE} strokeWidth={0.45} strokeLinecap="round" />
    </g>
  );
}

interface Dibujo {
  d: string;
  color: string;
  punta?: string;
  guiones?: string;
  destino?: { pos: Punto; numero: number };
  tackle?: Punto;
  etiqueta?: { pos: Punto; texto: string };
}

function dibujoDe(jugada: Jugada, indiceFase: number, a: Accion): Dibujo | undefined {
  const equipoDe = (id: string) => jugada.jugadores.find((j) => j.id === id)?.equipo ?? 'ataque';
  switch (a.tipo) {
    case 'carrera':
    case 'finta': {
      const actor = jugada.jugadores.find((j) => j.id === a.actorId);
      const equipo = equipoDe(a.actorId);
      const completa = trayectoriaCompleta(jugada, indiceFase, a);
      const recortada = recortar(completa, RADIO_FICHA, RADIO_FICHA);
      return {
        d: rutaSvg(a.tipo === 'finta' ? zigzag(recortada) : recortada),
        color: COLORES_EQUIPO[equipo].trazo,
        punta: `punta-${equipo}`,
        destino: actor && { pos: completa[completa.length - 1], numero: actor.numero },
      };
    }
    case 'pase': {
      const seg = segmentoPase(jugada, indiceFase, a);
      return (
        seg && {
          d: rutaSvg(recortar(seg, RADIO_FICHA, RADIO_FICHA + 0.2)),
          color: COLOR_PASE,
          punta: 'punta-pase',
          guiones: '9 7',
        }
      );
    }
    case 'tackle': {
      const desde = posicionesAlInicioDeFase(jugada, indiceFase).get(a.actorId);
      const hasta = posicionesAlFinalDeFase(jugada, indiceFase).get(a.objetivoId);
      if (!desde || !hasta) return undefined;
      return {
        d: rutaSvg(recortar([desde, hasta], RADIO_FICHA, 0.6)),
        color: COLORES_EQUIPO[equipoDe(a.actorId)].trazo,
        tackle: hasta,
      };
    }
    case 'patada': {
      const desde = posicionesAlFinalDeFase(jugada, indiceFase).get(a.actorId);
      if (!desde) return undefined;
      const [p0, p1] = recortar([desde, a.destino], RADIO_FICHA, 0.3);
      const comba = a.variante === 'grubber' ? 0 : a.variante === 'box' ? 0.35 : 0.2;
      return {
        d: arco(p0, p1, comba),
        color: COLOR_PATADA,
        punta: 'punta-patada',
        guiones: a.variante === 'grubber' ? '2 4' : '1 5',
        etiqueta: { pos: { x: a.destino.x, y: a.destino.y - 1.6 }, texto: NOMBRES_PATADA[a.variante] },
      };
    }
  }
}

/** Dibuja las acciones de la fase. El estilo de cada tipo sale del catálogo y de su dibujo. */
export function CapaAcciones({ jugada, indiceFase, alTocar }: Props) {
  const fase = jugada.fases[indiceFase];
  if (!fase) return null;
  return (
    <g className="capa-acciones" fill="none" strokeLinecap="round" strokeLinejoin="round">
      {fase.acciones.map((a) => {
        const g = dibujoDe(jugada, indiceFase, a);
        if (!g) return null;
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
            {alTocar && <path d={g.d} stroke="transparent" strokeWidth={2.5} />}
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
              d={g.d}
              stroke={g.color}
              strokeWidth={ANCHO_TRAZO}
              vectorEffect="non-scaling-stroke"
              strokeDasharray={g.guiones}
              markerEnd={g.punta ? `url(#${g.punta})` : undefined}
            />
            {g.tackle && <MarcaTackle punto={g.tackle} />}
            {g.etiqueta && (
              <text
                x={g.etiqueta.pos.x}
                y={g.etiqueta.pos.y}
                fill={g.color}
                stroke="none"
                fontSize={1.3}
                fontWeight={600}
                textAnchor="middle"
                fontFamily="system-ui, sans-serif"
              >
                {g.etiqueta.texto}
              </text>
            )}
          </g>
        );
      })}
    </g>
  );
}
