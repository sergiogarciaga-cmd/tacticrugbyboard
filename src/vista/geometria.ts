import type { Punto } from '../modelo/tipos';

export function rutaSvg(puntos: Punto[]): string {
  return puntos.map((p, i) => `${i === 0 ? 'M' : 'L'}${p.x.toFixed(2)} ${p.y.toFixed(2)}`).join(' ');
}

function largo(puntos: Punto[]): number {
  let t = 0;
  for (let i = 1; i < puntos.length; i++) t += Math.hypot(puntos[i].x - puntos[i - 1].x, puntos[i].y - puntos[i - 1].y);
  return t;
}

/** Punto y dirección unitaria a una distancia d (m) del inicio de la polilínea. */
function puntoYDireccion(puntos: Punto[], d: number): { p: Punto; dx: number; dy: number } {
  let resto = d;
  for (let i = 1; i < puntos.length; i++) {
    const a = puntos[i - 1];
    const b = puntos[i];
    const l = Math.hypot(b.x - a.x, b.y - a.y);
    if (l === 0) continue;
    if (resto <= l || i === puntos.length - 1) {
      const f = Math.min(1, resto / l);
      return { p: { x: a.x + (b.x - a.x) * f, y: a.y + (b.y - a.y) * f }, dx: (b.x - a.x) / l, dy: (b.y - a.y) / l };
    }
    resto -= l;
  }
  return { p: puntos[puntos.length - 1], dx: 1, dy: 0 };
}

/**
 * Convierte una polilínea en zigzag (para dibujar fintas). Deja recto el último tramo para que
 * la punta de flecha se vea limpia.
 */
export function zigzag(puntos: Punto[], paso = 0.9, amplitud = 0.35, finRecto = 1.5): Punto[] {
  const total = largo(puntos);
  if (puntos.length < 2 || total <= finRecto + paso) return puntos.slice();
  const salida: Punto[] = [puntos[0]];
  let lado = 1;
  for (let d = paso; d < total - finRecto; d += paso) {
    const { p, dx, dy } = puntoYDireccion(puntos, d);
    salida.push({ x: p.x - dy * amplitud * lado, y: p.y + dx * amplitud * lado });
    lado = -lado;
  }
  salida.push(puntoYDireccion(puntos, total - finRecto).p);
  salida.push(puntos[puntos.length - 1]);
  return salida;
}

/** Curva cuadrática entre dos puntos, combada hacia un lado una fracción de la distancia. */
export function arco(a: Punto, b: Punto, comba: number): string {
  const mx = (a.x + b.x) / 2;
  const my = (a.y + b.y) / 2;
  const dx = b.x - a.x;
  const dy = b.y - a.y;
  const c = { x: mx - dy * comba, y: my + dx * comba };
  return `M${a.x.toFixed(2)} ${a.y.toFixed(2)} Q${c.x.toFixed(2)} ${c.y.toFixed(2)} ${b.x.toFixed(2)} ${b.y.toFixed(2)}`;
}

/** Recorta una polilínea en sus extremos (m), sin dejarla vacía. */
export function recortar(puntos: Punto[], alInicio: number, alFinal: number): Punto[] {
  if (puntos.length < 2) return puntos;
  if (largo(puntos) <= alInicio + alFinal + 0.5) return puntos;
  const mover = (a: Punto, b: Punto, d: number): Punto => {
    const l = Math.hypot(b.x - a.x, b.y - a.y) || 1;
    return { x: a.x + ((b.x - a.x) * d) / l, y: a.y + ((b.y - a.y) * d) / l };
  };
  const r = puntos.slice();
  r[0] = mover(r[0], r[1], Math.min(alInicio, Math.hypot(r[1].x - r[0].x, r[1].y - r[0].y) * 0.9));
  const n = r.length - 1;
  r[n] = mover(r[n], r[n - 1], Math.min(alFinal, Math.hypot(r[n].x - r[n - 1].x, r[n].y - r[n - 1].y) * 0.9));
  return r;
}
