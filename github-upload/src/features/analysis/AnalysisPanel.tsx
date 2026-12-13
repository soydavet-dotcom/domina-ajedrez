import type { PrincipalPlayback } from '../../hooks/usePrincipalPlayback';
import type { Dispatch } from 'react';
import type { Piece } from 'chessops/types';
import type { WorkspaceMode } from '../../types/workspace';
import { MoveHistory } from '../history/MoveHistory';
import { EditorPanel } from '../editor/EditorPanel';
import type { EditorAction, EditorHistory } from '../editor/editorReducer';
import type { EditorPosition, EditorTool } from '../editor/position';
import { analysisStatus, type AnalysisState } from './analysisState';
import { PositionStatus } from './PositionStatus';
import type { StockfishController } from '../../hooks/useStockfishEngine';
import { EnginePanel } from '../engine/EnginePanel';

interface AnalysisPanelProps {
  mode: WorkspaceMode;
  onModeChange: (mode: WorkspaceMode) => void;
  history: EditorHistory;
  dispatch: Dispatch<EditorAction>;
  tool: EditorTool;
  onToolChange: (tool: EditorTool) => void;
  onDrag: (piece: Piece, event: MouseEvent | TouchEvent) => void;
  errors: string[];
  fen: string;
  analysis: AnalysisState;
  engine: StockfishController;
  position: EditorPosition;
  playback: PrincipalPlayback;
  onPlayBest: () => void;
  onPlayPrincipal: () => void;
  onExplore: (moves: string[]) => void;
  onClaim: (uci?: string) => void;
  onNavigate: (cursor: number) => void;
}

export function AnalysisPanel({
  mode,
  onModeChange,
  history,
  dispatch,
  tool,
  onToolChange,
  onDrag,
  errors,
  fen,
  analysis,
  engine,
  position,
  onClaim,
  onExplore,
  playback,
  onPlayBest,
  onPlayPrincipal,
  onNavigate,
}: AnalysisPanelProps) {
  return (
    <aside className="analysis-panel" aria-label="Panel de posición y análisis">
      <nav className="mode-selector" aria-label="Modo de trabajo">
        <button
          type="button"
          aria-pressed={mode === 'editor'}
          onClick={() => onModeChange('editor')}
        >
          Editor
        </button>
        <button
          type="button"
          aria-pressed={mode === 'analysis'}
          disabled={errors.length > 0}
          title={
            errors.length > 0
              ? 'Corrige la posición antes de analizar'
              : 'Ver la posición en modo análisis'
          }
          onClick={() => onModeChange('analysis')}
        >
          Análisis
        </button>
      </nav>
      {mode === 'editor' ? (
        <EditorPanel
          history={history}
          dispatch={dispatch}
          tool={tool}
          onToolChange={onToolChange}
          onDrag={onDrag}
          errors={errors}
          onAnalyze={() => onModeChange('analysis')}
        />
      ) : (
        <section className="mode-content" aria-labelledby="mode-heading">
          <h2 id="mode-heading">Análisis de posición</h2>
          <div className="position-summary">
            <span
              className={`turn-indicator ${position.turn}`}
              aria-hidden="true"
            />
            Juegan {position.turn === 'white' ? 'blancas' : 'negras'}
          </div>
          <PositionStatus state={analysis} onClaim={onClaim} />
          <EnginePanel
            controller={engine}
            playback={playback}
            onPlayBest={onPlayBest}
            onPlayPrincipal={onPlayPrincipal}
            onExplore={onExplore}
            terminalMessage={
              analysisStatus(analysis).terminal
                ? analysisStatus(analysis).message
                : undefined
            }
            chess={analysis.nodes[analysis.cursor].chess}
          />
        </section>
      )}
      {(mode === 'analysis' || analysis.origin === 'pgn') && (
        <MoveHistory
          state={analysis}
          fen={fen}
          onNavigate={onNavigate}
          onAnalyze={() => onModeChange('analysis')}
          canAnalyze={errors.length === 0}
          showAnalyze={mode === 'editor'}
        />
      )}
      <section className="fen-section" aria-labelledby="fen-heading">
        <h2 id="fen-heading">FEN</h2>
        <label className="sr-only" htmlFor="position-fen">
          FEN de la posición actual
        </label>
        <textarea
          id="position-fen"
          value={fen}
          readOnly
          spellCheck={false}
          rows={3}
        />
      </section>
    </aside>
  );
}
