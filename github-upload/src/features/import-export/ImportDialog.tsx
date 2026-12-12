import { useCallback, useEffect, useRef, useState } from 'react';
import { completeAscii, EMPTY_METADATA } from './ascii';
import { importContent, importFiles } from './importContent';
import type { AsciiMetadata, ImportEntry, ImportReport } from './types';

interface ImportDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  onApply: (entry: ImportEntry, cursor: number) => void;
}

function ImportPreview({
  entry,
  onApply,
}: {
  entry: ImportEntry;
  onApply: ImportDialogProps['onApply'];
}) {
  const [metadata, setMetadata] = useState<AsciiMetadata>({
    ...EMPTY_METADATA,
    ...entry.ascii?.metadata,
  });
  const [cursor, setCursor] = useState(0);
  const completed = entry.ascii
    ? completeAscii(entry, metadata)
    : { nodes: entry.nodes, errors: entry.errors };
  const nodes = completed.nodes;
  const current = nodes[cursor];
  const setField = (field: keyof AsciiMetadata, value: string) =>
    setMetadata((previous) => ({ ...previous, [field]: value }));
  return (
    <section
      className="import-preview"
      aria-label="Vista previa de importación"
    >
      <p>
        <strong>Formato detectado: {entry.format}</strong> · {entry.source}
      </p>
      {entry.ascii && (
        <fieldset className="ascii-metadata">
          <legend>Metadatos ASCII: confirma todos los campos</legend>
          <p>
            El tablero no permite deducir turno, enroques ni historial. Usa «-»
            para indicar que no hay enroques o captura al paso.
          </p>
          <label>
            Turno ASCII
            <select
              aria-label="Turno ASCII"
              value={metadata.turn}
              onChange={(event) => setField('turn', event.target.value)}
            >
              <option value="">Selecciona el turno</option>
              <option value="w">Blancas</option>
              <option value="b">Negras</option>
            </select>
          </label>
          <label>
            Enroques ASCII
            <input
              value={metadata.castling}
              placeholder="KQkq o -"
              onChange={(event) => setField('castling', event.target.value)}
            />
          </label>
          <label>
            Captura al paso ASCII
            <input
              value={metadata.ep}
              placeholder="- o e3"
              onChange={(event) => setField('ep', event.target.value)}
            />
          </label>
          <label>
            Medias jugadas ASCII
            <input
              type="number"
              min={0}
              step={1}
              value={metadata.halfmoves}
              onChange={(event) => setField('halfmoves', event.target.value)}
            />
          </label>
          <label>
            Jugada completa ASCII
            <input
              type="number"
              min={1}
              step={1}
              value={metadata.fullmoves}
              onChange={(event) => setField('fullmoves', event.target.value)}
            />
          </label>
        </fieldset>
      )}
      {entry.warnings.length > 0 && (
        <ul className="import-warnings">
          {entry.warnings.map((warning, index) => (
            <li key={index}>{warning}</li>
          ))}
        </ul>
      )}
      {completed.errors.length > 0 && (
        <ul className="import-errors" role="status">
          {completed.errors.map((error, index) => (
            <li key={index}>{error}</li>
          ))}
        </ul>
      )}
      {nodes.length > 1 && (
        <label>
          Posición de la partida para importar
          <select
            aria-label="Posición de la partida para importar"
            value={cursor}
            onChange={(event) => setCursor(Number(event.target.value))}
          >
            {nodes.map((node, index) => (
              <option key={index} value={index}>
                {node.variation ? 'Variante · ' : ''}
                {node.label}
              </option>
            ))}
          </select>
        </label>
      )}
      {current && (
        <label>
          FEN de vista previa
          <textarea
            aria-label="FEN de vista previa"
            value={current.fen}
            readOnly
            rows={3}
          />
        </label>
      )}
      <p className="muted">
        La posición actual se conserva hasta que pulses «Importar posición».
      </p>
      <button
        type="button"
        className="analyze-button"
        disabled={completed.errors.length > 0 || !current}
        onClick={() =>
          onApply({ ...entry, nodes, errors: completed.errors }, cursor)
        }
      >
        Importar posición
      </button>
    </section>
  );
}

export function ImportDialog({
  open,
  onOpenChange,
  onApply,
}: ImportDialogProps) {
  const dialog = useRef<HTMLDialogElement>(null);
  const [text, setText] = useState('');
  const [report, setReport] = useState<ImportReport | null>(null);
  const [selected, setSelected] = useState(0);
  const [busy, setBusy] = useState(false);
  const generation = useRef(0);

  useEffect(() => {
    if (open && !dialog.current?.open) dialog.current?.showModal();
    else if (!open && dialog.current?.open) dialog.current.close();
  }, [open]);

  const loadFiles = useCallback(
    async (files: File[]) => {
      const request = ++generation.current;
      setBusy(true);
      setReport(null);
      setSelected(0);
      onOpenChange(true);
      const result = await importFiles(files);
      if (request !== generation.current) return;
      setReport(result);
      setBusy(false);
    },
    [onOpenChange],
  );

  useEffect(() => {
    const over = (event: DragEvent) => {
      if (event.dataTransfer?.types.includes('Files')) {
        event.preventDefault();
        event.dataTransfer.dropEffect = 'copy';
      }
    };
    const drop = (event: DragEvent) => {
      if (!event.dataTransfer?.types.includes('Files')) return;
      event.preventDefault();
      void loadFiles(Array.from(event.dataTransfer.files));
    };
    window.addEventListener('dragover', over);
    window.addEventListener('drop', drop);
    return () => {
      window.removeEventListener('dragover', over);
      window.removeEventListener('drop', drop);
    };
  }, [loadFiles]);

  const entry = report?.entries[selected];
  return (
    <dialog
      className="import-dialog"
      ref={dialog}
      aria-labelledby="import-heading"
      onClose={() => onOpenChange(false)}
    >
      <header className="import-header">
        <h2 id="import-heading">Importar posiciones</h2>
        <button type="button" onClick={() => onOpenChange(false)}>
          Cerrar
        </button>
      </header>
      <p>
        FEN, PGN o ASCII. Pega texto, selecciona archivos o suéltalos sobre la
        aplicación. Todo se procesa en este navegador.
      </p>
      <label>
        Archivos del dispositivo
        <input
          type="file"
          accept=".fen,.pgn,.txt"
          multiple
          onChange={(event) => {
            const files = Array.from(event.target.files ?? []);
            event.target.value = '';
            if (files.length) void loadFiles(files);
          }}
        />
      </label>
      <form
        onSubmit={(event) => {
          event.preventDefault();
          generation.current++;
          setBusy(false);
          setSelected(0);
          setReport(importContent(text));
        }}
      >
        <label>
          Texto FEN, PGN o ASCII
          <textarea
            aria-label="Texto FEN, PGN o ASCII"
            rows={7}
            value={text}
            onChange={(event) => {
              setText(event.target.value);
              generation.current++;
              setReport(null);
              setBusy(false);
            }}
            spellCheck={false}
          />
        </label>
        <button type="submit">Validar contenido</button>
      </form>
      <details className="ascii-guide">
        <summary>Formato ASCII y ejemplos</summary>
        <p>
          Ocho filas, desde la fila 8 hasta la 1; columnas a–h de izquierda a
          derecha. Letras inglesas: K rey, Q dama, R torre, B alfil, N caballo,
          P peón. Mayúsculas blancas, minúsculas negras; punto para cada casilla
          vacía. Se permiten espacios entre casillas.
        </p>
        <pre>
          {
            'rnbqkbnr\npppppppp\n........\n........\n........\n........\nPPPPPPPP\nRNBQKBNR'
          }
        </pre>
        <p>
          Tras las ocho filas puedes añadir turn: w, castling: KQkq, ep: -,
          halfmoves: 0 y fullmoves: 1, cada uno en su línea. Si faltan, se
          solicitan antes de importar.
        </p>
        <p>
          Ejemplos:{' '}
          <a href="/examples/positions.fen" download>
            FEN
          </a>{' '}
          ·{' '}
          <a href="/examples/games.pgn" download>
            PGN
          </a>{' '}
          ·{' '}
          <a href="/examples/board.txt" download>
            ASCII
          </a>
        </p>
      </details>
      {busy && <p role="status">Leyendo y validando archivos locales…</p>}
      {report && (
        <div aria-live="polite">
          {report.errors.length > 0 && (
            <ul className="import-errors">
              {report.errors.map((error, index) => (
                <li key={index}>{error}</li>
              ))}
            </ul>
          )}
          {report.entries.length > 1 && (
            <label>
              Posición o partida detectada
              <select
                aria-label="Posición o partida detectada"
                value={selected}
                onChange={(event) => setSelected(Number(event.target.value))}
              >
                {report.entries.map((item, index) => (
                  <option value={index} key={index}>
                    {item.source} · {item.label}
                    {item.errors.length ? ' · Inválida' : ''}
                  </option>
                ))}
              </select>
            </label>
          )}
          {entry && (
            <ImportPreview
              key={`${generation.current}-${selected}`}
              entry={entry}
              onApply={(validated, cursor) => {
                onApply(validated, cursor);
                onOpenChange(false);
              }}
            />
          )}
        </div>
      )}
    </dialog>
  );
}
