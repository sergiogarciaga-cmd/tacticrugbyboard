import { memo } from 'react';
import type { Jugador } from '../modelo/jugada';
import type { Punto } from '../modelo/tipos';
import { useArrastre } from './useArrastre';

export const RADIO_FICHA = 1.3;

const COLORES = {
  ataque: { relleno: '#1d4ed8', borde: '#dbeafe', texto: '#ffffff' },
  defensa: { relleno: '#dc2626', borde: '#fee2e2', texto: '#ffffff' },
} as const;

interface Props {
  jugador: Jugador;
  posicion: string;
  alMover: (id: string, p: Punto) => void;
}

export const FichaJugador = memo(function FichaJugador({ jugador, posicion, alMover }: Props) {
  const manejadores = useArrastre({
    posicion: jugador.pos,
    alMover: (p) => alMover(jugador.id, p),
  });
  const c = COLORES[jugador.equipo];
  const equipo = jugador.equipo === 'ataque' ? 'Ataque' : 'Defensa';
  return (
    <g
      className="ficha"
      data-jugador={jugador.id}
      transform={`translate(${jugador.pos.x} ${jugador.pos.y})`}
      {...manejadores}
    >
      <title>{`${equipo} ${jugador.numero}: ${posicion}`}</title>
      {/* Zona táctil más grande que la ficha visible. */}
      <circle r={RADIO_FICHA * 1.6} fill="transparent" />
      <circle r={RADIO_FICHA} fill={c.relleno} stroke={c.borde} strokeWidth={0.22} />
      <text
        fill={c.texto}
        fontSize={1.35}
        fontWeight={700}
        textAnchor="middle"
        dominantBaseline="central"
        fontFamily="system-ui, sans-serif"
        pointerEvents="none"
      >
        {jugador.numero}
      </text>
    </g>
  );
});
