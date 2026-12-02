# Pizarra táctica de rugby

Aplicación web para que entrenadores dibujen jugadores, formaciones y jugadas sobre una cancha
de rugby y las vean animadas. Las jugadas se organizan en libros de jugadas.

## Desarrollo

```bash
npm install
npm run dev        # servidor de desarrollo
npm test           # pruebas del modelo y del motor
npm run build      # compilación de producción
```

## Arquitectura

- `src/modelo/`: modelo de datos puro, sin React. Coordenadas en metros reales de la cancha.
  - `tipos.ts`: tipos base (punto, cancha, modalidad, plantilla).
  - `modalidades.ts`: configuraciones de cada modalidad (Rugby 15; Rugby 7 se agregará como otra configuración).
  - `cancha.ts`: geometría de la cancha (líneas, postes, límites) generada desde la configuración.
  - `jugada.ts`: documento de jugada (jugadores, balón) y operaciones puras para moverlos.
  - `formaciones.ts`: formación inicial de cada equipo.
  - `biblioteca.ts`: libros de jugadas y jugadas con categoría (crear, renombrar, duplicar, eliminar).
  - `intercambio.ts`: exportar e importar jugadas y libros en JSON, con validación.
  - `anotaciones.ts`: símbolos, textos y figuras libres de cada fase (no se animan).
  - `acciones.ts`: fases y acciones (carrera, finta, pase, patada, tackle) con un catálogo extensible de tipos.
- `src/motor/`: motor de animación puro. `calcularLineaDeTiempo(jugada)` calcula los tiempos de cada acción y `estadoEn(linea, t)` devuelve dónde están jugadores y balón en el instante t.
- `src/persistencia/`: guardado automático de la biblioteca en el dispositivo (IndexedDB), detrás de una interfaz `Almacen`.
- `src/estado/`: estado de la aplicación (Zustand), que llama a las operaciones del modelo.
- `src/vista/`: componentes React que dibujan el modelo en SVG. El `viewBox` está en metros,
  así la cancha escala a cualquier pantalla.

Sistema de coordenadas: `x` a lo largo (0 = línea de ensayo izquierda, 100 = derecha; los
in-goal tienen x negativo o mayor que 100), `y` a lo ancho (0 = touch superior, 70 = inferior).

## Hoja de ruta

1. Proyecto base y cancha de Rugby 15 a escala. ✅
2. Jugadores (15 contra 15) y balón, arrastrables con el dedo o el ratón. ✅
3. Dibujo de carrera (flecha continua) y pase (flecha discontinua). ✅
4. Motor de animación y línea de tiempo por fases. ✅
5. Resto de herramientas: finta, tackle, patadas, símbolos (ruck, maul, scrum, line-out, punto de encuentro), texto y dibujo libre. ✅
6. Libros de jugadas, guardado local y exportar/importar JSON. ✅
