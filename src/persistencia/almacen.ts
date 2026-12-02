import type { Biblioteca } from '../modelo/biblioteca';
import { normalizarBiblioteca } from '../modelo/intercambio';

/** Dónde se guarda la biblioteca. Detrás de una interfaz para poder cambiarla (p. ej. sincronizar en la nube). */
export interface Almacen {
  cargar(): Promise<Biblioteca | null>;
  guardar(b: Biblioteca): Promise<void>;
}

const BASE = 'pizarra-tactica-rugby';
const TABLA = 'biblioteca';
const CLAVE = 'principal';

function abrir(): Promise<IDBDatabase> {
  return new Promise((resolver, rechazar) => {
    const pedido = indexedDB.open(BASE, 1);
    pedido.onupgradeneeded = () => pedido.result.createObjectStore(TABLA);
    pedido.onsuccess = () => resolver(pedido.result);
    pedido.onerror = () => rechazar(pedido.error);
  });
}

/** Guarda la biblioteca en IndexedDB, en el propio dispositivo. Funciona sin conexión. */
export const almacenLocal: Almacen = {
  async cargar() {
    const db = await abrir();
    const datos = await new Promise<unknown>((resolver, rechazar) => {
      const pedido = db.transaction(TABLA, 'readonly').objectStore(TABLA).get(CLAVE);
      pedido.onsuccess = () => resolver(pedido.result);
      pedido.onerror = () => rechazar(pedido.error);
    });
    db.close();
    return datos === undefined ? null : normalizarBiblioteca(datos);
  },
  async guardar(b) {
    const db = await abrir();
    await new Promise<void>((resolver, rechazar) => {
      const tx = db.transaction(TABLA, 'readwrite');
      tx.objectStore(TABLA).put(b, CLAVE);
      tx.oncomplete = () => resolver();
      tx.onerror = () => rechazar(tx.error);
    });
    db.close();
  },
};

/** Almacén en memoria, para pruebas. */
export function almacenEnMemoria(inicial: Biblioteca | null = null): Almacen & { guardada: Biblioteca | null } {
  const a = {
    guardada: inicial,
    async cargar() {
      return a.guardada ? structuredClone(a.guardada) : null;
    },
    async guardar(b: Biblioteca) {
      a.guardada = structuredClone(b);
    },
  };
  return a;
}
