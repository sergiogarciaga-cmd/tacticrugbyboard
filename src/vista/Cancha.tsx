import { useMemo } from 'react';
import { generarMarcas } from '../modelo/cancha';
import type { CanchaConfig } from '../modelo/tipos';
import { DefinicionesFlechas } from './CapaAcciones';

interface Props {
  cancha: CanchaConfig;
  /** Margen alrededor de la cancha, en metros. */
  margen?: number;
  children?: React.ReactNode;
}

const COLOR_LINEA = '#ffffff';

/**
 * Dibuja la cancha en SVG. El viewBox está en metros, así que cualquier elemento hijo
 * (jugadores, flechas, etc.) se posiciona directamente con coordenadas reales.
 */
export function Cancha({ cancha, margen = 3, children }: Props) {
  const marcas = useMemo(() => generarMarcas(cancha), [cancha]);
  const { limites } = marcas;
  const viewBox = [
    limites.x - margen,
    limites.y - margen,
    limites.ancho + 2 * margen,
    limites.alto + 2 * margen,
  ].join(' ');

  // Franjas de césped cada 10 m (solo decorativas).
  const franjas = [];
  for (let x = 0, i = 0; x < cancha.largo; x += 10, i++) {
    if (i % 2 === 0) {
      franjas.push(
        <rect key={x} x={x} y={0} width={Math.min(10, cancha.largo - x)} height={cancha.ancho} fill="#2f7d3f" />,
      );
    }
  }

  const numeros = [
    { x: cancha.linea22, texto: '22' },
    { x: cancha.largo / 2 - cancha.linea10, texto: '10' },
    { x: cancha.largo / 2 + cancha.linea10, texto: '10' },
    { x: cancha.largo - cancha.linea22, texto: '22' },
  ];

  return (
    <svg
      className="cancha"
      viewBox={viewBox}
      preserveAspectRatio="xMidYMid meet"
      role="img"
      aria-label="Cancha de rugby"
    >
      <DefinicionesFlechas />
      <rect x={limites.x - margen} y={limites.y - margen} width={limites.ancho + 2 * margen} height={limites.alto + 2 * margen} fill="#1f5f2e" />
      <rect x={marcas.campoDeJuego.x} y={0} width={marcas.campoDeJuego.ancho} height={cancha.ancho} fill="#358a46" />
      {franjas}
      {marcas.inGoals.map((r, i) => (
        <rect key={i} x={r.x} y={r.y} width={r.ancho} height={r.alto} fill="#2a6f38" />
      ))}

      <g stroke={COLOR_LINEA} fill="none" strokeLinecap="butt">
        {marcas.lineas.map((l) => (
          <line
            key={l.id}
            data-linea={l.id}
            x1={l.desde.x}
            y1={l.desde.y}
            x2={l.hasta.x}
            y2={l.hasta.y}
            strokeWidth={2}
            vectorEffect="non-scaling-stroke"
            strokeDasharray={l.estilo === 'discontinua' ? '10 8' : undefined}
          >
            <title>{l.nombre}</title>
          </line>
        ))}
      </g>

      <g fill={COLOR_LINEA} fillOpacity={0.55} fontSize={3} fontWeight={700} textAnchor="middle" fontFamily="system-ui, sans-serif">
        {numeros.map((n, i) => (
          <g key={i}>
            <text x={n.x} y={cancha.ancho * 0.3} dominantBaseline="middle">{n.texto}</text>
            <text x={n.x} y={cancha.ancho * 0.7} dominantBaseline="middle">{n.texto}</text>
          </g>
        ))}
      </g>

      <circle cx={marcas.centro.x} cy={marcas.centro.y} r={0.4} fill={COLOR_LINEA} />
      {marcas.postes.map((p, i) => (
        <circle key={i} cx={p.x} cy={p.y} r={0.45} fill="#f2f2f2" stroke="#1a1a1a" strokeWidth={0.1} />
      ))}

      {children}
    </svg>
  );
}
