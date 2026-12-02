import { anclaDe, NOMBRES_SIMBOLO, type Anotacion, type TipoSimbolo } from '../modelo/anotaciones';
import type { Punto } from '../modelo/tipos';
import { COLORES_EQUIPO } from './colores';
import { rutaSvg } from './geometria';
import { useArrastre } from './useArrastre';

const BLANCO = '#ffffff';
const FUENTE = 'system-ui, sans-serif';

/** Dibujo de cada símbolo, centrado en (0,0), en metros. */
export function DibujoSimbolo({ simbolo }: { simbolo: TipoSimbolo }) {
  const etiqueta = (texto: string, y: number) => (
    <text y={y} fill={BLANCO} fontSize={1.2} fontWeight={700} textAnchor="middle" fontFamily={FUENTE} letterSpacing={0.05}>
      {texto}
    </text>
  );
  switch (simbolo) {
    case 'ruck':
      return (
        <>
          <ellipse rx={2.6} ry={1.9} fill="rgba(255,255,255,0.18)" stroke={BLANCO} strokeWidth={0.18} />
          {etiqueta('RUCK', 0.45)}
        </>
      );
    case 'maul':
      return (
        <>
          <rect x={-2.4} y={-1.9} width={4.8} height={3.8} rx={1.2} fill="rgba(255,255,255,0.18)" stroke={BLANCO} strokeWidth={0.18} strokeDasharray="0.6 0.35" />
          {etiqueta('MAUL', 0.45)}
        </>
      );
    case 'scrum':
      return (
        <>
          <rect x={-3} y={-2} width={3} height={4} fill={COLORES_EQUIPO.ataque.relleno} fillOpacity={0.55} stroke={BLANCO} strokeWidth={0.15} />
          <rect x={0} y={-2} width={3} height={4} fill={COLORES_EQUIPO.defensa.relleno} fillOpacity={0.55} stroke={BLANCO} strokeWidth={0.15} />
          {etiqueta('SCRUM', 0.45)}
        </>
      );
    case 'lineout':
      // Dos filas perpendiculares al touch, a 1 m de la línea central, de 5 m a 15 m.
      return (
        <>
          <line x1={-0.6} x2={-0.6} y1={-5} y2={5} stroke={COLORES_EQUIPO.ataque.trazo} strokeWidth={0.35} strokeDasharray="0.5 0.5" />
          <line x1={0.6} x2={0.6} y1={-5} y2={5} stroke={COLORES_EQUIPO.defensa.trazo} strokeWidth={0.35} strokeDasharray="0.5 0.5" />
          <rect x={-2.6} y={-6.6} width={5.2} height={1.6} rx={0.4} fill="rgba(0,0,0,0.45)" />
          {etiqueta('LINE-OUT', -5.4)}
        </>
      );
    case 'contacto':
      return (
        <>
          <circle r={2} fill="none" stroke="#fde047" strokeWidth={0.18} />
          <circle r={1.1} fill="none" stroke="#fde047" strokeWidth={0.18} />
          <circle r={0.35} fill="#fde047" />
          <path d="M-2.8 0 H-2.2 M2.2 0 H2.8 M0 -2.8 V-2.2 M0 2.2 V2.8" stroke="#fde047" strokeWidth={0.2} />
        </>
      );
  }
}

interface ItemProps {
  anotacion: Anotacion;
  modo: 'ver' | 'mover' | 'borrar';
  alMover: (id: string, p: Punto) => void;
  alBorrar: (id: string) => void;
}

function ItemAnotacion({ anotacion: a, modo, alMover, alBorrar }: ItemProps) {
  const arrastre = useArrastre({ posicion: anclaDe(a), alMover: (p) => alMover(a.id, p) });
  const manejadores =
    modo === 'mover'
      ? arrastre
      : modo === 'borrar'
        ? {
            onPointerDown: (e: React.PointerEvent) => {
              e.stopPropagation();
              alBorrar(a.id);
            },
          }
        : {};
  const clase = `anotacion ${modo === 'ver' ? '' : `editable modo-${modo}`}`;
  const eventos = modo === 'ver' ? 'none' : undefined;

  if (a.tipo === 'figura') {
    const d = rutaSvg(a.puntos);
    return (
      <g className={clase} data-anotacion={a.id} pointerEvents={eventos} {...manejadores}>
        <title>Dibujo libre</title>
        {modo !== 'ver' && <path d={d} fill="none" stroke="transparent" strokeWidth={2.5} />}
        <path d={d} fill="none" stroke={BLANCO} strokeWidth={2.5} vectorEffect="non-scaling-stroke" strokeLinecap="round" strokeLinejoin="round" />
      </g>
    );
  }
  if (a.tipo === 'texto') {
    return (
      <g className={clase} data-anotacion={a.id} transform={`translate(${a.pos.x} ${a.pos.y})`} pointerEvents={eventos} {...manejadores}>
        <title>Texto</title>
        <text
          fill={BLANCO}
          stroke="rgba(0,0,0,0.6)"
          strokeWidth={0.35}
          paintOrder="stroke"
          fontSize={1.8}
          fontWeight={600}
          fontFamily={FUENTE}
          dominantBaseline="central"
        >
          {a.texto}
        </text>
      </g>
    );
  }
  return (
    <g className={clase} data-anotacion={a.id} transform={`translate(${a.pos.x} ${a.pos.y})`} pointerEvents={eventos} {...manejadores}>
      <title>{NOMBRES_SIMBOLO[a.simbolo]}</title>
      <DibujoSimbolo simbolo={a.simbolo} />
    </g>
  );
}

interface Props {
  anotaciones: Anotacion[];
  modo: 'ver' | 'mover' | 'borrar';
  alMover: (id: string, p: Punto) => void;
  alBorrar: (id: string) => void;
}

export function CapaAnotaciones({ anotaciones, ...resto }: Props) {
  return (
    <g className="capa-anotaciones">
      {anotaciones.map((a) => (
        <ItemAnotacion key={a.id} anotacion={a} {...resto} />
      ))}
    </g>
  );
}
