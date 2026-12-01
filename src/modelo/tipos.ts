/**
 * Tipos base del modelo. Todas las coordenadas están en metros reales de la cancha.
 *
 * Sistema de coordenadas:
 * - x: a lo largo de la cancha. x = 0 es la línea de ensayo izquierda y
 *   x = largo es la línea de ensayo derecha. El in-goal izquierdo tiene x negativo.
 * - y: a lo ancho. y = 0 es la línea de touch superior e y = ancho la inferior.
 */
export interface Punto {
  x: number;
  y: number;
}

export interface CanchaConfig {
  /** Distancia entre líneas de ensayo (m). Reglamento: máx. 100. */
  largo: number;
  /** Distancia entre líneas de touch (m). Reglamento: máx. 70. */
  ancho: number;
  /** Profundidad de cada in-goal (m). Reglamento: entre 6 y 22. */
  inGoal: number;
  /** Distancia de la línea de 22 a la línea de ensayo (m). */
  linea22: number;
  /** Distancia de las líneas de 10 m a la línea de mitad (m). */
  linea10: number;
  /** Distancia de la línea de 5 m a la línea de ensayo (m). */
  linea5Ensayo: number;
  /** Distancias de las líneas longitudinales discontinuas a cada touch (m). */
  lineasLongitudinales: number[];
  /** Separación entre los postes (m). */
  anchoPostes: number;
}

export type Unidad = 'delanteros' | 'tres-cuartos';

export interface PuestoPlantilla {
  numero: number;
  /** Nombre de la posición en español, para mostrar al usuario. */
  posicion: string;
  /** Abreviatura corta para la ficha del jugador. */
  abreviatura: string;
  unidad: Unidad;
}

export type ModalidadId = 'rugby15' | 'rugby7';

/** Una modalidad es pura configuración: cancha + plantilla. El motor es el mismo. */
export interface Modalidad {
  id: ModalidadId;
  nombre: string;
  cancha: CanchaConfig;
  plantilla: PuestoPlantilla[];
}
