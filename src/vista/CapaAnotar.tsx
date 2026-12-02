import { useRef, useState } from 'react';
import type { NuevaAnotacion, TipoSimbolo } from '../modelo/anotaciones';
import { distancia } from '../modelo/jugada';
import { simplificarTrazo } from '../modelo/acciones';
import type { Punto } from '../modelo/tipos';
import { pantallaAMetros } from './coordenadas';
import { rutaSvg } from './geometria';

interface Props {
  herramienta: 'simbolo' | 'texto' | 'lapiz';
  simbolo: TipoSimbolo;
  texto: string;
  limites: { x: number; y: number; ancho: number; alto: number };
  alAgregar: (a: NuevaAnotacion) => void;
}

/** Capa para poner anotaciones: tocar coloca un símbolo o texto; arrastrar dibuja a mano alzada. */
export function CapaAnotar({ herramienta, simbolo, texto, limites, alAgregar }: Props) {
  const [trazo, setTrazo] = useState<Punto[] | null>(null);
  const svgRef = useRef<SVGSVGElement | null>(null);
  const metros = (e: React.PointerEvent) => pantallaAMetros(svgRef.current!, e.clientX, e.clientY);

  return (
    <g className="capa-anotar">
      <rect
        x={limites.x - 3}
        y={limites.y - 3}
        width={limites.ancho + 6}
        height={limites.alto + 6}
        fill="transparent"
        style={{ cursor: herramienta === 'texto' ? 'text' : 'crosshair' }}
        onPointerDown={(e) => {
          if (e.pointerType === 'mouse' && e.button !== 0) return;
          svgRef.current = e.currentTarget.ownerSVGElement;
          const p = metros(e);
          if (herramienta === 'simbolo') alAgregar({ tipo: 'simbolo', simbolo, pos: p });
          else if (herramienta === 'texto') alAgregar({ tipo: 'texto', texto, pos: p });
          else {
            e.currentTarget.setPointerCapture(e.pointerId);
            setTrazo([p]);
          }
        }}
        onPointerMove={(e) => {
          if (!trazo) return;
          const p = metros(e);
          if (distancia(p, trazo[trazo.length - 1]) >= 0.3) setTrazo([...trazo, p]);
        }}
        onPointerUp={() => {
          if (trazo && trazo.length > 1) alAgregar({ tipo: 'figura', puntos: simplificarTrazo(trazo, 0.15) });
          setTrazo(null);
        }}
        onPointerCancel={() => setTrazo(null)}
      />
      {trazo && trazo.length > 1 && (
        <path
          d={rutaSvg(trazo)}
          fill="none"
          stroke="#ffffff"
          strokeOpacity={0.8}
          strokeWidth={2.5}
          vectorEffect="non-scaling-stroke"
          strokeLinecap="round"
          strokeLinejoin="round"
          pointerEvents="none"
        />
      )}
    </g>
  );
}
