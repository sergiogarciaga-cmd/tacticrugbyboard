import { useRef, useState } from 'react';
import { posicionesAlFinalDeFase, posicionesAlInicioDeFase } from '../modelo/acciones';
import { distancia, type Jugada } from '../modelo/jugada';
import type { Punto } from '../modelo/tipos';
import { rutaSvg } from './CapaAcciones';
import { COLOR_PASE, COLORES_EQUIPO } from './colores';
import { pantallaAMetros } from './coordenadas';

/** Radio (m) para elegir un jugador al tocar cerca de él. */
const RADIO_SELECCION = 2.5;
/** Distancia mínima (m) entre puntos consecutivos del trazo. */
const PASO_TRAZO = 0.3;

interface Props {
  jugada: Jugada;
  indiceFase: number;
  herramienta: 'carrera' | 'pase';
  limites: { x: number; y: number; ancho: number; alto: number };
  alTerminarCarrera: (actorId: string, trazo: Punto[]) => void;
  alTerminarPase: (actorId: string, receptorId: string) => void;
}

function masCercano(pos: Map<string, Punto>, p: Punto, filtro?: (id: string) => boolean) {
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
 * Carrera: se empieza sobre un jugador y se arrastra el recorrido.
 * Pase: se empieza sobre el pasador y se suelta sobre el receptor.
 */
export function CapaDibujo({ jugada, indiceFase, herramienta, limites, alTerminarCarrera, alTerminarPase }: Props) {
  const [borrador, setBorrador] = useState<{ actorId: string; puntos: Punto[] } | null>(null);
  const svgRef = useRef<SVGSVGElement | null>(null);

  const origenes =
    herramienta === 'carrera' ? posicionesAlInicioDeFase(jugada, indiceFase) : posicionesAlFinalDeFase(jugada, indiceFase);
  const equipoDe = (id: string) => jugada.jugadores.find((j) => j.id === id)?.equipo;

  const metros = (e: React.PointerEvent) => pantallaAMetros(svgRef.current!, e.clientX, e.clientY);

  const actor = borrador ? jugada.jugadores.find((j) => j.id === borrador.actorId) : undefined;
  const color = herramienta === 'pase' ? COLOR_PASE : COLORES_EQUIPO[actor?.equipo ?? 'ataque'].trazo;
  const puntosBorrador = borrador
    ? herramienta === 'pase'
      ? [origenes.get(borrador.actorId)!, borrador.puntos[borrador.puntos.length - 1]]
      : [origenes.get(borrador.actorId)!, ...borrador.puntos]
    : [];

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
          const actorId = masCercano(origenes, p);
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
          if (!borrador) return;
          const p = metros(e);
          if (herramienta === 'carrera') {
            alTerminarCarrera(borrador.actorId, [...borrador.puntos, p]);
          } else {
            const equipo = equipoDe(borrador.actorId);
            const receptor = masCercano(
              origenes,
              p,
              (id) => id !== borrador.actorId && equipoDe(id) === equipo,
            );
            if (receptor) alTerminarPase(borrador.actorId, receptor);
          }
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
          strokeDasharray={herramienta === 'pase' ? '9 7' : undefined}
          strokeLinecap="round"
          strokeLinejoin="round"
          pointerEvents="none"
        />
      )}
    </g>
  );
}
