import { useState } from 'react';
import type { Punto } from '../modelo/tipos';
import { useArrastre } from './useArrastre';

interface Props {
  posicion: Punto;
  alSoltar: (p: Punto) => void;
}

/** Balón ovalado. Mientras se arrastra se dibuja bajo el dedo; al soltarlo se asigna en el modelo. */
export function FichaBalon({ posicion, alSoltar }: Props) {
  const [arrastrando, setArrastrando] = useState<Punto | null>(null);
  const manejadores = useArrastre({
    posicion,
    alMover: setArrastrando,
    alSoltar: (p) => {
      setArrastrando(null);
      alSoltar(p);
    },
  });
  const p = arrastrando ?? posicion;
  return (
    <g className="ficha balon" data-balon transform={`translate(${p.x} ${p.y}) rotate(-30)`} {...manejadores}>
      <title>Balón</title>
      <circle r={1} fill="transparent" />
      <ellipse rx={0.75} ry={0.48} fill="#f5e6c8" stroke="#5b3a1a" strokeWidth={0.12} />
      <line x1={-0.3} x2={0.3} y1={0} y2={0} stroke="#5b3a1a" strokeWidth={0.08} />
    </g>
  );
}
