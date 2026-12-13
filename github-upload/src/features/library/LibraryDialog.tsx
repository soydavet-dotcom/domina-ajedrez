import { useEffect, useRef, useState } from 'react';
import {
  backupJson,
  exportPgn,
  MAX_BACKUP_BYTES,
  parseBackup,
  restoreHistory,
  shareUrl,
  storageMessage,
  validateEntry,
  type LibraryPosition,
  type SavedEvaluation,
} from './model';
import { download, readLibrary, writeLibrary } from './storage';
import { scoreLabel } from '../engine/presentation';

export function LibraryDialog({
  open,
  onClose,
  fen,
  history,
  name,
  notes,
  onName,
  onNotes,
  onLoad,
  evaluation,
  activeId,
  onSaved,
  onSaveSession,
}: {
  open: boolean;
  onClose: () => void;
  fen: string;
  history: LibraryPosition['history'];
  name: string;
  notes: string;
  onName: (value: string) => void;
  onNotes: (value: string) => void;
  onLoad: (item: LibraryPosition) => void;
  evaluation: SavedEvaluation | null;
  activeId: string | null;
  onSaved: (id: string) => void;
  onSaveSession: () => void;
}) {
  const dialog = useRef<HTMLDialogElement>(null);
  const [items, setItems] = useState<LibraryPosition[]>([]),
    [error, setError] = useState<string | null>(null),
    [message, setMessage] = useState('');
  const [replaceBackup, setReplaceBackup] = useState(false);
  const [query, setQuery] = useState(''),
    [order, setOrder] = useState('modified-desc'),
    [selected, setSelected] = useState<string | null>(null),
    [rename, setRename] = useState(''),
    [savedNotes, setSavedNotes] = useState(''),
    [deleting, setDeleting] = useState<string | null>(null),
    [url, setUrl] = useState('');
  const refresh = () => {
    try {
      setItems(readLibrary(localStorage));
      setError(null);
    } catch (failure) {
      setError(storageMessage(failure));
    }
  };
  useEffect(() => {
    if (open) {
      const trigger =
        document.activeElement instanceof HTMLElement
          ? document.activeElement
          : null;
      const modal = dialog.current;
      modal?.showModal();
      refresh();
      return () => {
        modal?.close();
        if (trigger?.isConnected) trigger.focus();
      };
    } else dialog.current?.close();
  }, [open]);
  useEffect(() => {
    const changed = (event: StorageEvent) => {
      if (event.key === 'domina.positions.v1' || event.key === null) refresh();
    };
    addEventListener('storage', changed);
    return () => removeEventListener('storage', changed);
  }, []);
  const mutate = (
    change: (previous: LibraryPosition[]) => LibraryPosition[],
  ) => {
    try {
      const next = change(readLibrary(localStorage));
      writeLibrary(localStorage, next);
      setItems(next);
      setError(null);
      return true;
    } catch (failure) {
      setError(storageMessage(failure));
      return false;
    }
  };
  const save = (replace: boolean) => {
    try {
      const now = new Date().toISOString();
      const state = restoreHistory(history);
      const id = replace && activeId ? activeId : crypto.randomUUID();
      const old = items.find((item) => item.id === id);
      const item = validateEntry({
        id,
        name: name.trim(),
        notes,
        fen,
        history,
        pgn:
          state.nodes.length > 1 || state.origin === 'pgn'
            ? exportPgn(state)
            : null,
        createdAt: old?.createdAt ?? now,
        modifiedAt: now,
        evaluation: evaluation?.fen === fen ? evaluation : null,
      });
      if (
        mutate((previous) => [
          ...previous.filter((entry) => entry.id !== id),
          item,
        ])
      ) {
        onSaved(id);
        setMessage('Posición guardada en este navegador.');
      }
    } catch (failure) {
      setError(storageMessage(failure));
    }
  };
  const chosen = items.find((item) => item.id === selected);
  const displayed = items
    .filter((item) =>
      item.name.toLocaleLowerCase('es').includes(query.toLocaleLowerCase('es')),
    )
    .sort((a, b) => {
      const key = order.startsWith('created') ? 'createdAt' : 'modifiedAt';
      return (
        (Date.parse(a[key]) - Date.parse(b[key])) *
        (order.endsWith('asc') ? 1 : -1)
      );
    });
  const importBackup = async (file: File | undefined) => {
    if (!file) return;
    try {
      if (file.size > MAX_BACKUP_BYTES)
        throw new Error('La copia supera 8 MB.');
      const imported = parseBackup(await file.text());
      if (replaceBackup) {
        writeLibrary(localStorage, imported);
        setItems(imported);
        setError(null);
        setMessage(`Biblioteca restaurada: ${imported.length} posiciones.`);
        return;
      }
      if (
        mutate((previous) => {
          const used = new Set(previous.map((item) => item.id));
          return [
            ...previous,
            ...imported.map((item) => {
              const copy = used.has(item.id)
                ? {
                    ...item,
                    id: crypto.randomUUID(),
                    name: `${item.name.slice(0, 185)} (importada)`,
                  }
                : item;
              used.add(copy.id);
              return copy;
            }),
          ];
        })
      )
        setMessage(
          `Copia importada: ${imported.length} posiciones. Se conservaron los datos existentes.`,
        );
    } catch (failure) {
      setError(storageMessage(failure));
    }
  };
  return (
    <dialog
      ref={dialog}
      className="import-dialog library-dialog"
      aria-labelledby="library-heading"
      onCancel={onClose}
    >
      <div className="import-header">
        <h2 id="library-heading">Biblioteca local</h2>
        <button type="button" onClick={onClose}>
          Cerrar biblioteca
        </button>
      </div>
      <p>
        Los datos se guardan solo en este navegador y dispositivo. Pueden
        perderse al borrar los datos de navegación, en modo privado o por falta
        de espacio. Exporta copias JSON con regularidad.
      </p>
      {error && <p role="alert">{error}</p>}
      {message && <p role="status">{message}</p>}
      <section aria-label="Guardar posición actual">
        <h3>Posición actual</h3>
        <label>
          Nombre de la posición
          <input
            aria-label="Nombre de la posición"
            maxLength={200}
            value={name}
            onChange={(event) => onName(event.target.value)}
          />
        </label>
        <label>
          Notas de la posición
          <textarea
            aria-label="Notas de la posición"
            maxLength={100000}
            value={notes}
            onChange={(event) => onNotes(event.target.value)}
          />
        </label>
        <div className="library-actions">
          <button type="button" onClick={() => save(false)}>
            Guardar nueva posición
          </button>
          <button
            type="button"
            disabled={!activeId || !items.some((item) => item.id === activeId)}
            onClick={() => save(true)}
          >
            Actualizar posición guardada
          </button>
          <button type="button" onClick={onSaveSession}>
            Guardar sesión actual
          </button>
        </div>
        <button
          type="button"
          onClick={() => {
            try {
              setUrl(shareUrl(fen, location.href));
              setError(null);
            } catch (failure) {
              setError(storageMessage(failure));
            }
          }}
        >
          Compartir posición
        </button>
        {url && (
          <label>
            URL para compartir
            <input
              aria-label="URL para compartir"
              value={url}
              readOnly
              onFocus={(event) => event.target.select()}
            />
            <span>
              Comparte solo la posición FEN; no incluye notas, historial ni
              datos personales.
            </span>
          </label>
        )}
      </section>
      <section aria-label="Posiciones guardadas">
        <h3>Posiciones guardadas ({items.length})</h3>
        <label>
          Buscar por nombre
          <input
            aria-label="Buscar por nombre"
            value={query}
            onChange={(event) => setQuery(event.target.value)}
          />
        </label>
        <label>
          Ordenar por fecha
          <select
            aria-label="Ordenar por fecha"
            value={order}
            onChange={(event) => setOrder(event.target.value)}
          >
            <option value="modified-desc">
              Modificación: recientes primero
            </option>
            <option value="modified-asc">Modificación: antiguas primero</option>
            <option value="created-desc">Creación: recientes primero</option>
            <option value="created-asc">Creación: antiguas primero</option>
          </select>
        </label>
        <ul className="library-list">
          {displayed.map((item) => (
            <li key={item.id}>
              <button
                type="button"
                aria-pressed={selected === item.id}
                onClick={() => {
                  setSelected(item.id);
                  setRename(item.name);
                  setSavedNotes(item.notes);
                  setDeleting(null);
                }}
              >
                {item.name}
              </button>
              <span>
                Creada: {new Date(item.createdAt).toLocaleString('es')} ·
                Modificada: {new Date(item.modifiedAt).toLocaleString('es')}
              </span>
            </li>
          ))}
        </ul>
        {chosen && (
          <section aria-label="Detalle de posición guardada">
            <h4>{chosen.name}</h4>
            <p>{chosen.fen}</p>
            {chosen.evaluation ? (
              <p>
                Última evaluación guardada (blancas):{' '}
                {scoreLabel(chosen.evaluation.score, 'white')} ·{' '}
                {chosen.evaluation.engine} · versión {chosen.evaluation.version}{' '}
                · profundidad {chosen.evaluation.depth}
              </p>
            ) : (
              <p>Sin evaluación guardada.</p>
            )}
            <label>
              Renombrar posición
              <input
                aria-label="Renombrar posición"
                maxLength={200}
                value={rename}
                onChange={(event) => setRename(event.target.value)}
              />
            </label>
            <label>
              Notas guardadas
              <textarea
                aria-label="Notas guardadas"
                maxLength={100000}
                value={savedNotes}
                onChange={(event) => setSavedNotes(event.target.value)}
              />
            </label>
            <div className="library-actions">
              <button
                type="button"
                onClick={() => {
                  try {
                    const item = validateEntry({
                      ...chosen,
                      name: rename,
                      notes: savedNotes,
                      modifiedAt: new Date().toISOString(),
                    });
                    if (
                      mutate((previous) =>
                        previous.map((old) =>
                          old.id === item.id ? item : old,
                        ),
                      )
                    )
                      setMessage('Nombre y notas actualizados.');
                  } catch (failure) {
                    setError(storageMessage(failure));
                  }
                }}
              >
                Guardar nombre y notas
              </button>
              <button
                type="button"
                onClick={() => {
                  onLoad(chosen);
                  onClose();
                }}
              >
                Recuperar posición
              </button>
              <button
                type="button"
                onClick={() => {
                  const now = new Date().toISOString();
                  if (
                    mutate((previous) => [
                      ...previous,
                      {
                        ...chosen,
                        id: crypto.randomUUID(),
                        name: `${chosen.name.slice(0, 190)} (copia)`,
                        createdAt: now,
                        modifiedAt: now,
                      },
                    ])
                  )
                    setMessage('Posición duplicada.');
                }}
              >
                Duplicar posición
              </button>
              <button type="button" onClick={() => setDeleting(chosen.id)}>
                Eliminar posición
              </button>
              <button
                type="button"
                onClick={() =>
                  download(`${chosen.id}.fen`, chosen.fen + '\n', 'text/plain')
                }
              >
                Exportar FEN
              </button>
              <button
                type="button"
                disabled={!chosen.pgn}
                onClick={() => {
                  if (chosen.pgn)
                    download(
                      `${chosen.id}.pgn`,
                      chosen.pgn,
                      'application/x-chess-pgn',
                    );
                }}
              >
                Exportar PGN
              </button>
            </div>
            {deleting === chosen.id && (
              <p>
                ¿Eliminar «{chosen.name}» de este navegador?{' '}
                <button
                  type="button"
                  onClick={() => {
                    if (
                      mutate((previous) =>
                        previous.filter((item) => item.id !== chosen.id),
                      )
                    ) {
                      setSelected(null);
                      setDeleting(null);
                      setMessage('Posición eliminada.');
                    }
                  }}
                >
                  Confirmar eliminación
                </button>
                <button type="button" onClick={() => setDeleting(null)}>
                  Cancelar eliminación
                </button>
              </p>
            )}
          </section>
        )}
      </section>
      <section aria-label="Copias de seguridad">
        <h3>Copias de seguridad</h3>
        <button
          type="button"
          onClick={() => {
            try {
              download(
                'domina-biblioteca.json',
                backupJson(readLibrary(localStorage)),
                'application/json',
              );
            } catch (failure) {
              setError(storageMessage(failure));
            }
          }}
        >
          Exportar biblioteca JSON
        </button>
        <button
          type="button"
          onClick={() => {
            try {
              download(
                'domina-datos-originales.json',
                localStorage.getItem('domina.positions.v1') ?? backupJson([]),
                'application/json',
              );
            } catch (failure) {
              setError(storageMessage(failure));
            }
          }}
        >
          Exportar datos originales JSON
        </button>
        <label>
          <input
            type="checkbox"
            aria-label="Reemplazar biblioteca al importar"
            checked={replaceBackup}
            onChange={(event) => setReplaceBackup(event.target.checked)}
          />{' '}
          Reemplazar biblioteca con la copia validada (exporta antes tus datos)
        </label>
        <label>
          Importar copia JSON
          <input
            aria-label="Importar copia JSON"
            type="file"
            accept=".json,application/json"
            onChange={(event) => {
              void importBackup(event.target.files?.[0]);
              event.target.value = '';
            }}
          />
        </label>
        <p>
          La importación valida toda la copia antes de guardar. Se combina con
          la biblioteca actual; las coincidencias de identificador se importan
          como nuevas copias.
        </p>
      </section>
    </dialog>
  );
}
