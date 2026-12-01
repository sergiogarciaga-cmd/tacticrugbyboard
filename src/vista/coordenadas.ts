import type { Punto } from '../modelo/tipos';

/** Convierte un punto de pantalla (px) a metros de la cancha usando la transformación del SVG. */
export function pantallaAMetros(svg: SVGSVGElement, clientX: number, clientY: number): Punto {
  const ctm = svg.getScreenCTM();
  if (!ctm) return { x: 0, y: 0 };
  const p = new DOMPoint(clientX, clientY).matrixTransform(ctm.inverse());
  return { x: p.x, y: p.y };
}
