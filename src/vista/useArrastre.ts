import { useRef } from 'react';
import type { Punto } from '../modelo/tipos';
import { pantallaAMetros } from './coordenadas';

interface Opciones {
  /** Posición actual del elemento en metros, para conservar el punto donde se tomó. */
  posicion: Punto;
  alMover: (p: Punto) => void;
  alSoltar?: (p: Punto) => void;
}

/**
 * Arrastre con Pointer Events: funciona igual con dedo, lápiz y ratón.
 * Devuelve los manejadores para poner en un elemento SVG.
 */
export function useArrastre({ posicion, alMover, alSoltar }: Opciones) {
  const estado = useRef<{ desfase: Punto; ultimo: Punto; svg: SVGSVGElement } | null>(null);

  const puntoDe = (e: React.PointerEvent, svg: SVGSVGElement): Punto => {
    const m = pantallaAMetros(svg, e.clientX, e.clientY);
    const d = estado.current?.desfase ?? { x: 0, y: 0 };
    return { x: m.x - d.x, y: m.y - d.y };
  };

  return {
    onPointerDown(e: React.PointerEvent<SVGElement>) {
      const svg = e.currentTarget.ownerSVGElement;
      if (!svg || (e.pointerType === 'mouse' && e.button !== 0)) return;
      e.stopPropagation();
      e.currentTarget.setPointerCapture(e.pointerId);
      const m = pantallaAMetros(svg, e.clientX, e.clientY);
      estado.current = { svg, desfase: { x: m.x - posicion.x, y: m.y - posicion.y }, ultimo: posicion };
    },
    onPointerMove(e: React.PointerEvent<SVGElement>) {
      if (!estado.current) return;
      const p = puntoDe(e, estado.current.svg);
      estado.current.ultimo = p;
      alMover(p);
    },
    onPointerUp(e: React.PointerEvent<SVGElement>) {
      if (!estado.current) return;
      const p = puntoDe(e, estado.current.svg);
      estado.current = null;
      alSoltar?.(p);
    },
    onPointerCancel() {
      if (!estado.current) return;
      const p = estado.current.ultimo;
      estado.current = null;
      alSoltar?.(p);
    },
  };
}
