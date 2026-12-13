import type { Piece, SquareName } from 'chessops/types';
import { version } from '../../package.json';
import { LibraryDialog } from '../features/library/LibraryDialog';
import {
  initialWorkspace,
  restoreWorkspaceAnalysis,
} from '../features/library/storage';
import {
  restoreHistory,
  sharedFen,
  storageMessage,
  storeHistory,
  type LibraryPosition,
  type SavedEvaluation,
  type WorkspaceSession,
} from '../features/library/model';
import { useWorkspacePersistence } from '../hooks/useWorkspacePersistence';
import { whiteScore } from '../features/engine/presentation';
import { usePrincipalPlayback } from '../hooks/usePrincipalPlayback';
import {
  useCallback,
  useEffect,
  useMemo,
  useReducer,
  useRef,
  useState,
} from 'react';
import { ChessBoard, type GroundApi } from '../features/board/ChessBoard';
import { BoardToolbar } from '../features/board/BoardToolbar';
import { AnalysisPanel } from '../features/analysis/AnalysisPanel';
import type { WorkspaceMode } from '../types/workspace';
import {
  createEditorHistory,
  editorReducer,
} from '../features/editor/editorReducer';
import {
  type EditorTool,
  positionFen,
  validatePosition,
} from '../features/editor/position';
import { ImportDialog } from '../features/import-export/ImportDialog';
import { readFen } from '../features/import-export/fen';
import type { ImportEntry } from '../features/import-export/types';
import {
  analysisFromImport,
  analysisReducer,
  createAnalysis,
  analysisStatus,
} from '../features/analysis/analysisState';
import { editorPositionFromChess } from '../services/chessPosition';
import { PromotionDialog } from '../features/analysis/PromotionDialog';
import { EvaluationBar } from '../features/engine/EvaluationBar';
import { useStockfishEngine } from '../hooks/useStockfishEngine';

export function App() {
  const [initial] = useState(initialWorkspace);
  const [restorationNotice, setRestorationNotice] = useState(initial.error);
  const [mode, setMode] = useState<WorkspaceMode>(initial.workspace.mode);
  const [libraryOpen, setLibraryOpen] = useState(false);
  const [workingName, setWorkingName] = useState(initial.workspace.name);
  const [notes, setNotes] = useState(initial.workspace.notes);
  const [activeId, setActiveId] = useState<string | null>(
    initial.workspace.activeId,
  );
  const [lastEvaluation, setLastEvaluation] = useState<SavedEvaluation | null>(
    initial.workspace.evaluation,
  );
  const [orientation, setOrientation] = useState<'white' | 'black'>(
    initial.workspace.orientation,
  );
  const [coordinates, setCoordinates] = useState(initial.workspace.coordinates);
  const [importOpen, setImportOpen] = useState(false);
  const [analysis, analysisDispatch] = useReducer(
    analysisReducer,
    initial.workspace,
    restoreWorkspaceAnalysis,
  );
  const [tool, setTool] = useState<EditorTool>('move');
  const [history, dispatch] = useReducer(
    editorReducer,
    initial.workspace.editor,
    (present) => ({ ...createEditorHistory(), present }),
  );
  const apiRef = useRef<GroundApi | null>(null);
  const engine = useStockfishEngine(analysis, mode);
  const playback = usePrincipalPlayback(analysis, mode, analysisDispatch);
  const onBoardMove = useCallback(
    (from: SquareName, to: SquareName) => {
      playback.stop();
      analysisDispatch({ type: 'attempt', from, to });
    },
    [playback.stop],
  );
  const onBoardChange = useCallback(
    (boardFen: string) => dispatch({ type: 'board', boardFen }),
    [],
  );
  const onBoardPlace = useCallback(
    (key: string, piece: Piece | null) =>
      dispatch({ type: 'place', key, piece }),
    [],
  );
  const status = useMemo(() => analysisStatus(analysis), [analysis]);
  const node = analysis.nodes[analysis.cursor];
  const primary =
    mode === 'analysis' && engine.fresh && !engine.blocked
      ? engine.snapshot.lines.find((line) => line.multipv === 1)
      : undefined;
  const bestMove =
    mode === 'analysis' && engine.fresh && !engine.blocked
      ? (engine.snapshot.best?.bestmove ?? primary?.pv?.[0])
      : undefined;
  const errors = useMemo(
    () => validatePosition(history.present),
    [history.present],
  );
  const position = useMemo(
    () =>
      mode === 'analysis'
        ? editorPositionFromChess(analysis.nodes[analysis.cursor].chess)
        : history.present,
    [mode, analysis, history.present],
  );
  const fen =
    mode === 'analysis'
      ? analysis.nodes[analysis.cursor].fen
      : positionFen(history.present);
  const storedHistory = useMemo(() => storeHistory(analysis), [analysis]);
  const captureHistory = useMemo(
    () => (mode === 'editor' && fen !== node.fen ? undefined : storedHistory),
    [mode, fen, node.fen, storedHistory],
  );
  useEffect(() => {
    if (!primary?.score || primary.depth === undefined || !engine.snapshot.name)
      return;
    const value: SavedEvaluation = {
      fen: node.fen,
      score: whiteScore(primary.score, node.chess.turn),
      engine: engine.snapshot.name,
      version: '19.0.2',
      depth: primary.depth,
      recordedAt: new Date().toISOString(),
    };
    setLastEvaluation((previous) =>
      previous &&
      previous.fen === value.fen &&
      previous.depth === value.depth &&
      previous.engine === value.engine &&
      JSON.stringify(previous.score) === JSON.stringify(value.score)
        ? previous
        : value,
    );
  }, [primary, node.fen, node.chess.turn, engine.snapshot.name]);
  const session: WorkspaceSession = {
    version: 1,
    mode,
    orientation,
    coordinates,
    editor: history.present,
    history: storedHistory,
    name: workingName,
    notes,
    activeId,
    evaluation: lastEvaluation?.fen === fen ? lastEvaluation : null,
  };
  const persistence = useWorkspacePersistence(session, initial.blocked);
  const loadSaved = (item: LibraryPosition) => {
    const restored = restoreHistory(item.history);
    playback.stop();
    engine.release();
    analysisDispatch({ type: 'load', state: restored });
    dispatch({
      type: 'load',
      position: editorPositionFromChess(restored.nodes[restored.cursor].chess),
    });
    setMode('analysis');
    setTool('move');
    setWorkingName(item.name);
    setNotes(item.notes);
    setActiveId(item.id);
    setLastEvaluation(item.evaluation);
  };
  useEffect(() => {
    const change = () => {
      try {
        const shared = sharedFen(location.hash);
        if (!shared) return;
        const state = createAnalysis(shared);
        playback.stop();
        engine.release();
        analysisDispatch({ type: 'load', state });
        dispatch({
          type: 'load',
          position: editorPositionFromChess(state.nodes[0].chess),
        });
        setMode('analysis');
        setTool('move');
        setWorkingName('Posición compartida');
        setNotes('');
        setActiveId(null);
        setLastEvaluation(null);
        setRestorationNotice(null);
      } catch (failure) {
        setRestorationNotice(`Enlace inválido: ${storageMessage(failure)}`);
      }
    };
    addEventListener('hashchange', change);
    return () => removeEventListener('hashchange', change);
  }, [engine.release, playback.stop]);
  const changeMode = (next: WorkspaceMode) => {
    if (next === mode) return;
    playback.stop();
    if (next === 'editor') {
      dispatch({
        type: 'load',
        position: editorPositionFromChess(
          analysis.nodes[analysis.cursor].chess,
        ),
      });
      analysisDispatch({ type: 'cancel-promotion' });
      setMode('editor');
    } else if (validatePosition(history.present).length === 0) {
      const draftFen = positionFen(history.present);
      if (draftFen !== analysis.nodes[analysis.cursor].fen)
        analysisDispatch({ type: 'load', state: createAnalysis(draftFen) });
      setMode('analysis');
    }
  };
  const applyImport = (entry: ImportEntry, cursor: number) => {
    playback.stop();
    const node = entry.nodes[cursor];
    if (entry.errors.length || !node) return;
    const imported =
      entry.format === 'PGN'
        ? analysisFromImport(entry, cursor)
        : createAnalysis(positionFen(readFen(node.fen)));
    dispatch({
      type: 'load',
      position: editorPositionFromChess(imported.nodes[imported.cursor].chess),
    });
    analysisDispatch({ type: 'load', state: imported });
    setMode(entry.format === 'PGN' ? 'analysis' : 'editor');
    setActiveId(null);
    setWorkingName(entry.label.slice(0, 200));
    setNotes('');
    setLastEvaluation(null);
    setTool('move');
  };
  const navigate = (cursor: number) => {
    playback.stop();
    const node = analysis.nodes[cursor];
    if (!node) return;
    analysisDispatch({ type: 'navigate', cursor });
    if (mode === 'editor')
      dispatch({ type: 'load', position: editorPositionFromChess(node.chess) });
  };

  return (
    <>
      <header className="app-header">
        <h1>DÓMINA | AJEDREZ</h1>
        <span>Editor y análisis de posiciones</span>
        <button
          type="button"
          onClick={() => {
            playback.stop();
            setLibraryOpen(true);
          }}
        >
          Biblioteca
        </button>
        <button
          type="button"
          className="import-open"
          onClick={() => setImportOpen(true)}
        >
          Importar
        </button>
      </header>
      {(restorationNotice || persistence.error) && (
        <p
          className="storage-warning"
          role="status"
          aria-label="Estado del almacenamiento"
        >
          {restorationNotice} {persistence.error}
        </p>
      )}
      <main className="workspace" aria-label="Espacio de trabajo de ajedrez">
        <section className="board-section" aria-label="Tablero y herramientas">
          <div className="board-row">
            <EvaluationBar
              score={primary?.score}
              turn={node.chess.turn}
              orientation={orientation}
              result={
                mode === 'analysis' && status.terminal
                  ? status.message
                  : undefined
              }
              winner={
                mode === 'analysis' && status.terminal
                  ? node.chess.isCheckmate()
                    ? node.chess.turn === 'white'
                      ? 'black'
                      : 'white'
                    : 'draw'
                  : undefined
              }
            />
            <ChessBoard
              bestMove={bestMove}
              orientation={orientation}
              coordinates={coordinates}
              position={position}
              analysis={analysis}
              onMove={onBoardMove}
              editable={mode === 'editor'}
              tool={tool}
              apiRef={apiRef}
              onBoardChange={onBoardChange}
              onPlace={onBoardPlace}
            />
          </div>
          <BoardToolbar
            coordinates={coordinates}
            onFlip={() =>
              setOrientation((value) => (value === 'white' ? 'black' : 'white'))
            }
            onToggleCoordinates={() => setCoordinates((value) => !value)}
          />
          <p className="board-caption">
            Ajedrez estándar · {orientation === 'white' ? 'Blancas' : 'Negras'}{' '}
            abajo
          </p>
        </section>
        <AnalysisPanel
          mode={mode}
          onModeChange={changeMode}
          history={history}
          dispatch={dispatch}
          tool={tool}
          onToolChange={setTool}
          errors={errors}
          fen={fen}
          analysis={analysis}
          engine={engine}
          playback={playback}
          onPlayBest={() => {
            if (!engine.fresh || engine.blocked || !bestMove) return;
            playback.stop();
            analysisDispatch({
              type: 'explore',
              moves: [bestMove],
              fen: node.fen,
              cursor: analysis.cursor,
              root: analysis.nodes[0].chess,
            });
          }}
          onPlayPrincipal={() => {
            if (engine.fresh && !engine.blocked && primary?.pv?.length)
              playback.start(primary.pv);
          }}
          onExplore={(moves) => {
            playback.stop();
            if (engine.fresh)
              analysisDispatch({
                type: 'explore',
                moves,
                fen: node.fen,
                cursor: analysis.cursor,
                root: analysis.nodes[0].chess,
              });
          }}
          position={position}
          onClaim={(uci) => analysisDispatch({ type: 'claim', uci })}
          onNavigate={navigate}
          onDrag={(piece, event) =>
            apiRef.current?.dragNewPiece(piece, event, true)
          }
        />
      </main>
      {libraryOpen && (
        <LibraryDialog
          open={libraryOpen}
          onClose={() => setLibraryOpen(false)}
          fen={fen}
          history={
            captureHistory ?? {
              rootFen: fen,
              cursor: 0,
              title: 'Análisis de posición',
              origin: 'position',
              nodes: [{ parent: null }],
            }
          }
          name={workingName}
          notes={notes}
          onName={setWorkingName}
          onNotes={setNotes}
          onLoad={loadSaved}
          evaluation={lastEvaluation?.fen === fen ? lastEvaluation : null}
          activeId={activeId}
          onSaved={setActiveId}
          onSaveSession={() => {
            if (persistence.saveNow()) setRestorationNotice(null);
          }}
        />
      )}
      <ImportDialog
        open={importOpen}
        onOpenChange={setImportOpen}
        onApply={applyImport}
      />
      <PromotionDialog
        pending={mode === 'analysis' ? analysis.pendingPromotion : null}
        onChoose={(role) => analysisDispatch({ type: 'promote', role })}
        onCancel={() => analysisDispatch({ type: 'cancel-promotion' })}
      />
      <footer className="app-footer">
        <span>v{version}</span> <span aria-hidden="true">/</span>{' '}
        <a href="/sources/index.html">Código fuente y licencias</a>{' '}
        <span aria-hidden="true">/</span> Chessground · GPLv3+{' '}
        <span aria-hidden="true">/</span> Piezas Cburnett © Colin M. L. Burnett
        · GPLv2+
      </footer>
    </>
  );
}
