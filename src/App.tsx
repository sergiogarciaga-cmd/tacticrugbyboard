import { useState } from 'react';
import { obtenerModalidad } from './modelo/modalidades';
import type { ModalidadId } from './modelo/tipos';
import { Cancha } from './vista/Cancha';

export function App() {
  const [modalidadId] = useState<ModalidadId>('rugby15');
  const modalidad = obtenerModalidad(modalidadId);

  return (
    <div className="app">
      <header className="barra">
        <h1>Pizarra táctica de rugby</h1>
        <span className="modalidad">{modalidad.nombre}</span>
      </header>
      <main className="tablero">
        <Cancha cancha={modalidad.cancha} />
      </main>
    </div>
  );
}
