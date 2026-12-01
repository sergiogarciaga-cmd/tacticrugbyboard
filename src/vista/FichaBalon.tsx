import { useState } from 'react';
import type { Punto } from '../modelo/tipos';
import { useArrastre } from './useArrastre';

interface Props {
  posicion: Punto;
  /** Altura del balón en el aire (m), durante una patada. */
  altura?: number;
  alSoltar: (p: Punto) => void;
}

/** Balón ovalado. Mientras se arrastra se dibuja bajo el dedo; al soltarlo se asigna en el modelo. */
export function FichaBalon({ posicion, altura = 0, alSoltar }: Props) {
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
  // En el aire: sombra en el suelo y balón más grande y desplazado hacia arriba.
  const escala = 1 + altura / 7;
  const elevacion = altura * 0.25;
  return (
    <g className="ficha balon" data-balon transform={`translate(${p.x} ${p.y})`} {...manejadores}>
      <title>Balón</title>
      {altura > 0 && <ellipse rx={0.7} ry={0.35} fill="rgba(0,0,0,0.35)" />}
      <g transform={`translate(0 ${-elevacion}) rotate(-30) scale(${escala})`}>
        <circle r={1} fill="transparent" />
        <ellipse rx={0.75} ry={0.48} fill="#f5e6c8" stroke="#5b3a1a" strokeWidth={0.12} />
        <line x1={-0.3} x2={0.3} y1={0} y2={0} stroke="#5b3a1a" strokeWidth={0.08} />
      </g>
    </g>
  );
}
