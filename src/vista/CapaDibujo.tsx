import { useRef, useState } from 'react';
import { posicionesAlFinalDeFase, posicionesAlInicioDeFase, type TipoMovimiento } from '../modelo/acciones';
import { distancia, type Jugada } from '../modelo/jugada';
import type { Punto } from '../modelo/tipos';
import { COLOR_PASE, COLOR_PATADA, COLORES_EQUIPO } from './colores';
import { pantallaAMetros } from './coordenadas';
import { rutaSvg, zigzag } from './geometria';

/** Radio (m) para elegir un jugador al tocar cerca de él. */
const RADIO_SELECCION = 2.5;
/** Distancia mínima (m) entre puntos consecutivos del trazo. */
const PASO_TRAZO = 0.3;

export type HerramientaDibujo = 'carrera' | 'finta' | 'pase' | 'tackle' | 'patada';

interface Props {
  jugada: Jugada;
  indiceFase: number;
  herramienta: HerramientaDibujo;
  limites: { x: number; y: number; ancho: number; alto: number };
  alTerminarCarrera: (actorId: string, trazo: Punto[], tipo: TipoMovimiento) => void;
  alTerminarPase: (actorId: string, receptorId: string) => void;
  alTerminarTackle: (actorId: string, objetivoId: string) => void;
  alTerminarPatada: (actorId: string, destino: Punto) => void;
}

type Candidatos = Iterable<[string, Punto]>;

function masCercano(pos: Candidatos, p: Punto, filtro?: (id: string) => boolean) {
  let mejor: string | undefined;
  let mejorDist = RADIO_SELECCION;
  for (const [id, q] of pos) {
    if (filtro && !filtro(id)) continue;
    const d = distancia(p, q);
    if (d <= mejorDist) {
      mejor = id;
      mejorDist = d;
    }
  }
  return mejor;
}

/**
 * Capa transparente sobre la cancha que captura el dedo o el ratón para dibujar.
 * - Carrera y finta: se empieza sobre un jugador y se arrastra el recorrido.
 * - Pase: del pasador al receptor (compañero).
 * - Tackle: del placador al rival (en su posición inicial o final de la fase).
 * - Patada: del pateador al punto donde cae el balón.
 */
export function CapaDibujo(props: Props) {
  const { jugada, indiceFase, herramienta, limites } = props;
  const [borrador, setBorrador] = useState<{ actorId: string; puntos: Punto[] } | null>(null);
  const svgRef = useRef<SVGSVGElement | null>(null);

  const inicio = posicionesAlInicioDeFase(jugada, indiceFase);
  const final = posicionesAlFinalDeFase(jugada, indiceFase);
  const sale = herramienta === 'carrera' || herramienta === 'finta' || herramienta === 'tackle' ? inicio : final;
  const equipoDe = (id: string) => jugada.jugadores.find((j) => j.id === id)?.equipo;

  const metros = (e: React.PointerEvent) => pantallaAMetros(svgRef.current!, e.clientX, e.clientY);

  const terminar = (p: Punto) => {
    if (!borrador) return;
    const { actorId, puntos } = borrador;
    const equipo = equipoDe(actorId);
    switch (herramienta) {
      case 'carrera':
      case 'finta':
        props.alTerminarCarrera(actorId, [...puntos, p], herramienta);
        break;
      case 'pase': {
        const receptor = masCercano(final, p, (id) => id !== actorId && equipoDe(id) === equipo);
        if (receptor) props.alTerminarPase(actorId, receptor);
        break;
      }
      case 'tackle': {
        const rival = (id: string) => equipoDe(id) !== equipo;
        const objetivo = masCercano([...final, ...inicio], p, rival);
        if (objetivo) props.alTerminarTackle(actorId, objetivo);
        break;
      }
      case 'patada':
        if (distancia(p, sale.get(actorId)!) > 2) props.alTerminarPatada(actorId, p);
        break;
    }
  };

  const actor = borrador ? jugada.jugadores.find((j) => j.id === borrador.actorId) : undefined;
  const color =
    herramienta === 'pase'
      ? COLOR_PASE
      : herramienta === 'patada'
        ? COLOR_PATADA
        : COLORES_EQUIPO[actor?.equipo ?? 'ataque'].trazo;
  let puntosBorrador: Punto[] = [];
  if (borrador) {
    const origen = sale.get(borrador.actorId)!;
    const ultimo = borrador.puntos[borrador.puntos.length - 1];
    puntosBorrador =
      herramienta === 'carrera' || herramienta === 'finta' ? [origen, ...borrador.puntos] : [origen, ultimo];
    if (herramienta === 'finta') puntosBorrador = zigzag(puntosBorrador);
  }

  return (
    <g className="capa-dibujo">
      <rect
        x={limites.x - 3}
        y={limites.y - 3}
        width={limites.ancho + 6}
        height={limites.alto + 6}
        fill="transparent"
        style={{ cursor: 'crosshair' }}
        onPointerDown={(e) => {
          if (e.pointerType === 'mouse' && e.button !== 0) return;
          svgRef.current = e.currentTarget.ownerSVGElement;
          const p = metros(e);
          const actorId = masCercano(sale, p);
          if (!actorId) return;
          e.currentTarget.setPointerCapture(e.pointerId);
          setBorrador({ actorId, puntos: [p] });
        }}
        onPointerMove={(e) => {
          if (!borrador) return;
          const p = metros(e);
          const ultimo = borrador.puntos[borrador.puntos.length - 1];
          if (distancia(p, ultimo) < PASO_TRAZO) return;
          setBorrador({ ...borrador, puntos: [...borrador.puntos, p] });
        }}
        onPointerUp={(e) => {
          terminar(metros(e));
          setBorrador(null);
        }}
        onPointerCancel={() => setBorrador(null)}
      />
      {borrador && puntosBorrador.length > 1 && (
        <path
          d={rutaSvg(puntosBorrador)}
          fill="none"
          stroke={color}
          strokeOpacity={0.8}
          strokeWidth={3}
          vectorEffect="non-scaling-stroke"
          strokeDasharray={herramienta === 'pase' ? '9 7' : herramienta === 'patada' ? '1 5' : undefined}
          strokeLinecap="round"
          strokeLinejoin="round"
          pointerEvents="none"
        />
      )}
    </g>
  );
}
