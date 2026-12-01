import type { CanchaConfig, Punto } from './tipos';

export type EstiloLinea = 'continua' | 'discontinua';

export interface MarcaLinea {
  id: string;
  /** Nombre legible de la línea (en español). */
  nombre: string;
  estilo: EstiloLinea;
  desde: Punto;
  hasta: Punto;
}

export interface Rectangulo {
  x: number;
  y: number;
  ancho: number;
  alto: number;
}

export interface MarcasCancha {
  /** Superficie total, incluidos los in-goal. */
  limites: Rectangulo;
  /** Campo de juego entre líneas de ensayo. */
  campoDeJuego: Rectangulo;
  inGoals: [Rectangulo, Rectangulo];
  lineas: MarcaLinea[];
  /** Base de cada poste sobre la línea de ensayo. */
  postes: Punto[];
  centro: Punto;
}

/** Valida que la configuración de cancha respete el reglamento y sea coherente. */
export function validarCancha(c: CanchaConfig): string[] {
  const errores: string[] = [];
  if (c.largo <= 0 || c.largo > 100) errores.push('El largo debe estar entre 0 y 100 m.');
  if (c.ancho <= 0 || c.ancho > 70) errores.push('El ancho debe estar entre 0 y 70 m.');
  if (c.inGoal < 6 || c.inGoal > 22) errores.push('El in-goal debe medir entre 6 y 22 m.');
  if (c.linea22 >= c.largo / 2 - c.linea10) {
    errores.push('La línea de 22 debe quedar antes de la línea de 10 m.');
  }
  for (const d of c.lineasLongitudinales) {
    if (d <= 0 || d >= c.ancho / 2) {
      errores.push(`Línea longitudinal fuera de rango: ${d} m.`);
    }
  }
  return errores;
}

/** Calcula todas las marcas de la cancha en metros, a partir de la configuración. */
export function generarMarcas(c: CanchaConfig): MarcasCancha {
  const { largo: L, ancho: A, inGoal: G } = c;
  const mitad = L / 2;

  const vertical = (
    id: string,
    nombre: string,
    x: number,
    estilo: EstiloLinea,
    y0 = 0,
    y1 = A,
  ): MarcaLinea => ({ id, nombre, estilo, desde: { x, y: y0 }, hasta: { x, y: y1 } });

  const horizontal = (
    id: string,
    nombre: string,
    y: number,
    estilo: EstiloLinea,
    x0: number,
    x1: number,
  ): MarcaLinea => ({ id, nombre, estilo, desde: { x: x0, y }, hasta: { x: x1, y } });

  const lineas: MarcaLinea[] = [
    // Perímetro: líneas de touch (incluyen touch in-goal) y de balón muerto.
    horizontal('touch-sup', 'Línea de touch', 0, 'continua', -G, L + G),
    horizontal('touch-inf', 'Línea de touch', A, 'continua', -G, L + G),
    vertical('balon-muerto-izq', 'Línea de balón muerto', -G, 'continua'),
    vertical('balon-muerto-der', 'Línea de balón muerto', L + G, 'continua'),
    // Transversales.
    vertical('ensayo-izq', 'Línea de ensayo', 0, 'continua'),
    vertical('ensayo-der', 'Línea de ensayo', L, 'continua'),
    vertical('5m-izq', 'Línea de 5 m', c.linea5Ensayo, 'discontinua'),
    vertical('5m-der', 'Línea de 5 m', L - c.linea5Ensayo, 'discontinua'),
    vertical('22-izq', 'Línea de 22', c.linea22, 'continua'),
    vertical('22-der', 'Línea de 22', L - c.linea22, 'continua'),
    vertical('10m-izq', 'Línea de 10 m', mitad - c.linea10, 'discontinua'),
    vertical('10m-der', 'Línea de 10 m', mitad + c.linea10, 'discontinua'),
    vertical('mitad', 'Línea de mitad de cancha', mitad, 'continua'),
  ];

  // Longitudinales discontinuas (5 m y 15 m desde cada touch), entre las líneas de 5 m.
  for (const d of c.lineasLongitudinales) {
    const x0 = c.linea5Ensayo;
    const x1 = L - c.linea5Ensayo;
    lineas.push(horizontal(`long-${d}-sup`, `Línea de ${d} m`, d, 'discontinua', x0, x1));
    lineas.push(horizontal(`long-${d}-inf`, `Línea de ${d} m`, A - d, 'discontinua', x0, x1));
  }

  const medioPostes = c.anchoPostes / 2;
  const postes: Punto[] = [
    { x: 0, y: A / 2 - medioPostes },
    { x: 0, y: A / 2 + medioPostes },
    { x: L, y: A / 2 - medioPostes },
    { x: L, y: A / 2 + medioPostes },
  ];

  return {
    limites: { x: -G, y: 0, ancho: L + 2 * G, alto: A },
    campoDeJuego: { x: 0, y: 0, ancho: L, alto: A },
    inGoals: [
      { x: -G, y: 0, ancho: G, alto: A },
      { x: L, y: 0, ancho: G, alto: A },
    ],
    lineas,
    postes,
    centro: { x: mitad, y: A / 2 },
  };
}

/** Indica si un punto está dentro de la superficie de juego (campo + in-goals). */
export function dentroDeLimites(c: CanchaConfig, p: Punto): boolean {
  return p.x >= -c.inGoal && p.x <= c.largo + c.inGoal && p.y >= 0 && p.y <= c.ancho;
}

/** Lleva un punto al interior de la superficie de juego. */
export function limitarALimites(c: CanchaConfig, p: Punto): Punto {
  return {
    x: Math.min(Math.max(p.x, -c.inGoal), c.largo + c.inGoal),
    y: Math.min(Math.max(p.y, 0), c.ancho),
  };
}
