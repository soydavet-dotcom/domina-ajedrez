import { useReducer, useRef, useState } from 'react';
import { INITIAL_FEN } from 'chessops/fen';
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
} from '../features/analysis/analysisState';
import { editorPositionFromChess } from '../services/chessPosition';
import { PromotionDialog } from '../features/analysis/PromotionDialog';
import { useStockfishEngine } from '../hooks/useStockfishEngine';

export function App() {
  const [mode, setMode] = useState<WorkspaceMode>('editor');
  const [orientation, setOrientation] = useState<'white' | 'black'>('white');
  const [coordinates, setCoordinates] = useState(true);
  const [importOpen, setImportOpen] = useState(false);
  const [analysis, analysisDispatch] = useReducer(
    analysisReducer,
    INITIAL_FEN,
    createAnalysis,
  );
  const [tool, setTool] = useState<EditorTool>('move');
  const [history, dispatch] = useReducer(
    editorReducer,
    undefined,
    createEditorHistory,
  );
  const apiRef = useRef<GroundApi | null>(null);
  const engine = useStockfishEngine(analysis, mode);
  const errors = validatePosition(history.present);
  const position =
    mode === 'analysis'
      ? editorPositionFromChess(analysis.nodes[analysis.cursor].chess)
      : history.present;
  const fen =
    mode === 'analysis'
      ? analysis.nodes[analysis.cursor].fen
      : positionFen(history.present);
  const changeMode = (next: WorkspaceMode) => {
    if (next === mode) return;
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
    setTool('move');
  };
  const navigate = (cursor: number) => {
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
          className="import-open"
          onClick={() => setImportOpen(true)}
        >
          Importar
        </button>
      </header>
      <main className="workspace" aria-label="Espacio de trabajo de ajedrez">
        <section className="board-section" aria-label="Tablero y herramientas">
          <div className="board-row">
            <div
              className="evaluation-space"
              aria-label="Espacio de evaluación, sin evaluación disponible"
            >
              <span aria-hidden="true">—</span>
            </div>
            <ChessBoard
              orientation={orientation}
              coordinates={coordinates}
              position={position}
              analysis={analysis}
              onMove={(from, to) =>
                analysisDispatch({ type: 'attempt', from, to })
              }
              editable={mode === 'editor'}
              tool={tool}
              apiRef={apiRef}
              onBoardChange={(boardFen) =>
                dispatch({ type: 'board', boardFen })
              }
              onPlace={(key, piece) => dispatch({ type: 'place', key, piece })}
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
          position={position}
          onClaim={(uci) => analysisDispatch({ type: 'claim', uci })}
          onNavigate={navigate}
          onDrag={(piece, event) =>
            apiRef.current?.dragNewPiece(piece, event, true)
          }
        />
      </main>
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
        Chessground · GPLv3+ <span aria-hidden="true">/</span> Piezas Cburnett ©
        Colin M. L. Burnett · GPLv2+
      </footer>
    </>
  );
}
