import type { CanchaConfig, Modalidad, ModalidadId, PuestoPlantilla } from './tipos';

/** Medidas reglamentarias (World Rugby, Regla 1), con in-goal de 10 m por defecto. */
export const CANCHA_REGLAMENTARIA: CanchaConfig = {
  largo: 100,
  ancho: 70,
  inGoal: 10,
  linea22: 22,
  linea10: 10,
  linea5Ensayo: 5,
  lineasLongitudinales: [5, 15],
  anchoPostes: 5.6,
};

const PLANTILLA_15: PuestoPlantilla[] = [
  { numero: 1, posicion: 'Pilar izquierdo', abreviatura: 'PI', unidad: 'delanteros' },
  { numero: 2, posicion: 'Hooker', abreviatura: 'HK', unidad: 'delanteros' },
  { numero: 3, posicion: 'Pilar derecho', abreviatura: 'PD', unidad: 'delanteros' },
  { numero: 4, posicion: 'Segunda línea', abreviatura: '2L', unidad: 'delanteros' },
  { numero: 5, posicion: 'Segunda línea', abreviatura: '2L', unidad: 'delanteros' },
  { numero: 6, posicion: 'Tercera línea ala (ciego)', abreviatura: 'AC', unidad: 'delanteros' },
  { numero: 7, posicion: 'Tercera línea ala (abierto)', abreviatura: 'AA', unidad: 'delanteros' },
  { numero: 8, posicion: 'Octavo', abreviatura: 'N8', unidad: 'delanteros' },
  { numero: 9, posicion: 'Medio scrum', abreviatura: 'MS', unidad: 'tres-cuartos' },
  { numero: 10, posicion: 'Apertura', abreviatura: 'AP', unidad: 'tres-cuartos' },
  { numero: 11, posicion: 'Wing izquierdo', abreviatura: 'WI', unidad: 'tres-cuartos' },
  { numero: 12, posicion: 'Primer centro', abreviatura: 'C1', unidad: 'tres-cuartos' },
  { numero: 13, posicion: 'Segundo centro', abreviatura: 'C2', unidad: 'tres-cuartos' },
  { numero: 14, posicion: 'Wing derecho', abreviatura: 'WD', unidad: 'tres-cuartos' },
  { numero: 15, posicion: 'Fullback', abreviatura: 'FB', unidad: 'tres-cuartos' },
];

export const RUGBY_15: Modalidad = {
  id: 'rugby15',
  nombre: 'Rugby 15',
  cancha: CANCHA_REGLAMENTARIA,
  plantilla: PLANTILLA_15,
};

/** Registro de modalidades disponibles. Rugby 7 se agregará aquí como otra configuración. */
export const MODALIDADES: Partial<Record<ModalidadId, Modalidad>> = {
  rugby15: RUGBY_15,
};

export function obtenerModalidad(id: ModalidadId): Modalidad {
  const modalidad = MODALIDADES[id];
  if (!modalidad) {
    throw new Error(`Modalidad no disponible: ${id}`);
  }
  return modalidad;
}
