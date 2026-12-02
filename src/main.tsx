import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import { App } from './App';
import './estilos.css';
import { almacenLocal } from './persistencia/almacen';
import { iniciarGuardadoAutomatico } from './persistencia/guardadoAutomatico';

void iniciarGuardadoAutomatico(almacenLocal);

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <App />
  </StrictMode>,
);
