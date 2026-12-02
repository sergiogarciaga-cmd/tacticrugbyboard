import { useState } from 'react';
import { usarTablero } from '../estado/tablero';
import { buscarLibro, LARGO_MAXIMO_NOMBRE } from '../modelo/biblioteca';
import { exportarJugada, exportarLibro, nombreArchivo } from '../modelo/intercambio';
import { CATEGORIAS, type Categoria } from '../modelo/jugada';
import { descargarTexto } from './descargar';

const LISTA_CATEGORIAS = Object.entries(CATEGORIAS) as [Categoria, string][];

interface Props {
  alCerrar: () => void;
}

/** Edición en línea de un nombre (sin diálogos del navegador, que no funcionan en todas partes). */
function CampoNombre({ inicial, alGuardar, alCancelar, etiqueta }: {
  inicial: string;
  etiqueta: string;
  alGuardar: (v: string) => void;
  alCancelar: () => void;
}) {
  const [valor, setValor] = useState(inicial);
  return (
    <form
      className="fila-edicion"
      onSubmit={(e) => {
        e.preventDefault();
        alGuardar(valor);
      }}
    >
      <input
        className="campo-texto"
        value={valor}
        maxLength={LARGO_MAXIMO_NOMBRE}
        aria-label={etiqueta}
        autoFocus
        onChange={(e) => setValor(e.target.value)}
        onKeyDown={(e) => e.key === 'Escape' && alCancelar()}
      />
      <button type="submit" className="boton chico">Guardar</button>
      <button type="button" className="boton chico secundario" onClick={alCancelar}>Cancelar</button>
    </form>
  );
}

export function PanelLibros({ alCerrar }: Props) {
  const t = usarTablero();
  const { biblioteca, libroActivoId, jugada } = t;
  const libro = buscarLibro(biblioteca, libroActivoId);
  const [editando, setEditando] = useState<string | null>(null);
  const [confirmando, setConfirmando] = useState<string | null>(null);
  const [nuevoNombre, setNuevoNombre] = useState('');
  const [nuevaCategoria, setNuevaCategoria] = useState<Categoria>(jugada.categoria);
  const [aviso, setAviso] = useState<{ ok: boolean; mensaje: string } | null>(null);

  const grupos = LISTA_CATEGORIAS.map(([id, nombre]) => ({
    id,
    nombre,
    jugadas: (libro?.jugadas ?? []).filter((j) => j.categoria === id),
  })).filter((g) => g.jugadas.length > 0);

  const botonEliminar = (id: string, alConfirmar: () => void, texto = 'Eliminar') =>
    confirmando === id ? (
      <>
        <button
          type="button"
          className="boton chico peligro"
          onClick={() => {
            alConfirmar();
            setConfirmando(null);
          }}
        >
          Sí, eliminar
        </button>
        <button type="button" className="boton chico secundario" onClick={() => setConfirmando(null)}>
          No
        </button>
      </>
    ) : (
      <button type="button" className="boton chico secundario" onClick={() => setConfirmando(id)}>
        {texto}
      </button>
    );

  return (
    <aside className="panel-libros" aria-label="Libros de jugadas">
      <div className="panel-cabecera">
        <h2>Libros de jugadas</h2>
        <button type="button" className="boton chico secundario" onClick={alCerrar} aria-label="Cerrar panel">
          Cerrar
        </button>
      </div>

      <section className="panel-seccion">
        <label className="etiqueta" htmlFor="libro-activo">Libro</label>
        {editando === `libro-${libroActivoId}` && libro ? (
          <CampoNombre
            inicial={libro.nombre}
            etiqueta="Nombre del libro"
            alGuardar={(v) => {
              t.renombrarLibro(libro.id, v);
              setEditando(null);
            }}
            alCancelar={() => setEditando(null)}
          />
        ) : (
          <select
            id="libro-activo"
            className="campo-texto"
            value={libroActivoId}
            onChange={(e) => t.abrirJugada(e.target.value, '')}
          >
            {biblioteca.libros.map((l) => (
              <option key={l.id} value={l.id}>
                {l.nombre} ({l.jugadas.length})
              </option>
            ))}
          </select>
        )}
        <div className="fila-botones">
          <button type="button" className="boton chico" onClick={() => t.crearLibro('Nuevo libro')}>
            Nuevo libro
          </button>
          <button type="button" className="boton chico secundario" onClick={() => setEditando(`libro-${libroActivoId}`)}>
            Renombrar
          </button>
          <button type="button" className="boton chico secundario" onClick={() => t.duplicarLibro(libroActivoId)}>
            Duplicar
          </button>
          <button
            type="button"
            className="boton chico secundario"
            onClick={() => libro && descargarTexto(nombreArchivo(libro.nombre), exportarLibro(libro))}
          >
            Exportar libro
          </button>
          {botonEliminar(`libro-${libroActivoId}`, () => t.eliminarLibro(libroActivoId))}
        </div>
      </section>

      <section className="panel-seccion">
        <h3 className="etiqueta">Jugadas</h3>
        {grupos.map((g) => (
          <div key={g.id} className="grupo-categoria">
            <h4>{g.nombre}</h4>
            <ul className="lista-jugadas">
              {g.jugadas.map((j) => {
                const activa = j.id === jugada.id;
                return (
                  <li key={j.id} className={activa ? 'jugada activa' : 'jugada'}>
                    {editando === j.id ? (
                      <CampoNombre
                        inicial={j.nombre}
                        etiqueta="Nombre de la jugada"
                        alGuardar={(v) => {
                          t.renombrarJugada(j.id, v);
                          setEditando(null);
                        }}
                        alCancelar={() => setEditando(null)}
                      />
                    ) : (
                      <button
                        type="button"
                        className="nombre-jugada"
                        aria-current={activa ? 'true' : undefined}
                        onClick={() => t.abrirJugada(libroActivoId, j.id)}
                      >
                        {j.nombre}
                        <span className="detalle">{j.fases.length} fase{j.fases.length === 1 ? '' : 's'}</span>
                      </button>
                    )}
                    <div className="fila-botones">
                      <select
                        className="campo-texto chico"
                        aria-label={`Categoría de ${j.nombre}`}
                        value={j.categoria}
                        onChange={(e) => t.cambiarCategoria(j.id, e.target.value as Categoria)}
                      >
                        {LISTA_CATEGORIAS.map(([id, nombre]) => (
                          <option key={id} value={id}>{nombre}</option>
                        ))}
                      </select>
                      <button type="button" className="boton chico secundario" onClick={() => setEditando(j.id)}>
                        Renombrar
                      </button>
                      <button type="button" className="boton chico secundario" onClick={() => t.duplicarJugada(j.id)}>
                        Duplicar
                      </button>
                      <button
                        type="button"
                        className="boton chico secundario"
                        onClick={() => descargarTexto(nombreArchivo(j.nombre), exportarJugada(j))}
                      >
                        Exportar
                      </button>
                      {botonEliminar(j.id, () => t.eliminarJugada(j.id))}
                    </div>
                  </li>
                );
              })}
            </ul>
          </div>
        ))}
      </section>

      <section className="panel-seccion">
        <h3 className="etiqueta">Nueva jugada</h3>
        <form
          className="fila-botones"
          onSubmit={(e) => {
            e.preventDefault();
            t.crearJugada(nuevoNombre, nuevaCategoria);
            setNuevoNombre('');
          }}
        >
          <input
            id="nueva-jugada-nombre"
            className="campo-texto"
            placeholder="Nombre, p. ej. Salida al 15"
            value={nuevoNombre}
            maxLength={LARGO_MAXIMO_NOMBRE}
            aria-label="Nombre de la nueva jugada"
            onChange={(e) => setNuevoNombre(e.target.value)}
          />
          <select
            id="nueva-jugada-categoria"
            className="campo-texto"
            aria-label="Categoría de la nueva jugada"
            value={nuevaCategoria}
            onChange={(e) => setNuevaCategoria(e.target.value as Categoria)}
          >
            {LISTA_CATEGORIAS.map(([id, nombre]) => (
              <option key={id} value={id}>{nombre}</option>
            ))}
          </select>
          <button type="submit" className="boton chico">Crear jugada</button>
        </form>
      </section>

      <section className="panel-seccion">
        <h3 className="etiqueta">Importar</h3>
        <label className="boton chico secundario importar">
          Importar jugada o libro (JSON)
          <input
            id="importar-archivo"
            type="file"
            accept="application/json,.json"
            onChange={async (e) => {
              const archivo = e.target.files?.[0];
              e.target.value = '';
              if (!archivo) return;
              setAviso(t.importarTexto(await archivo.text()));
            }}
          />
        </label>
        {aviso && (
          <p className={aviso.ok ? 'aviso ok' : 'aviso error'} role="status">
            {aviso.mensaje}
          </p>
        )}
      </section>
    </aside>
  );
}
