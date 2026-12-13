import { useCallback, useEffect, useState, type Dispatch } from 'react';
import {
  analysisReducer,
  analysisStatus,
  type AnalysisAction,
  type AnalysisState,
} from '../features/analysis/analysisState';
import { pvMoves } from '../features/engine/presentation';

export function usePrincipalPlayback(
  analysis: AnalysisState,
  mode: 'editor' | 'analysis',
  dispatch: Dispatch<AnalysisAction>,
) {
  const [sequence, setSequence] = useState<{
    moves: string[];
    index: number;
    cursor: number;
    fen: string;
    root: AnalysisState['nodes'][number]['chess'];
  } | null>(null);
  const stop = useCallback(() => setSequence(null), []);
  useEffect(() => {
    const hidden = () => {
      if (document.hidden) stop();
    };
    document.addEventListener('visibilitychange', hidden);
    return () => document.removeEventListener('visibilitychange', hidden);
  }, [stop]);
  const root = analysis.nodes[0].chess;
  const node = analysis.nodes[analysis.cursor];
  const active = Boolean(
    sequence &&
    mode === 'analysis' &&
    sequence.root === root &&
    sequence.cursor === analysis.cursor &&
    sequence.fen === node.fen &&
    !analysis.pendingPromotion &&
    !analysisStatus(analysis).terminal,
  );
  useEffect(() => {
    if (!sequence) return;
    if (!active) {
      setSequence(null);
      return;
    }
    const timer = setTimeout(() => {
      const action: AnalysisAction = {
        type: 'explore',
        moves: [sequence.moves[sequence.index]],
        fen: sequence.fen,
        cursor: sequence.cursor,
        root: sequence.root,
      };
      const next = analysisReducer(analysis, action);
      if (
        next === analysis ||
        sequence.index + 1 >= sequence.moves.length ||
        analysisStatus(next).terminal
      )
        setSequence(null);
      else
        setSequence({
          ...sequence,
          index: sequence.index + 1,
          cursor: next.cursor,
          fen: next.nodes[next.cursor].fen,
        });
      if (next !== analysis) dispatch(action);
    }, 900);
    return () => clearTimeout(timer);
  }, [sequence, active, analysis, dispatch]);
  return {
    active,
    progress: sequence ? `${sequence.index}/${sequence.moves.length}` : '',
    stop,
    start: (moves: string[]) => {
      if (
        mode !== 'analysis' ||
        analysis.pendingPromotion ||
        analysisStatus(analysis).terminal ||
        !moves.length ||
        pvMoves(node.chess, moves).length !== moves.length
      )
        return;
      setSequence({
        moves: [...moves],
        index: 0,
        cursor: analysis.cursor,
        fen: node.fen,
        root,
      });
    },
  };
}
export type PrincipalPlayback = ReturnType<typeof usePrincipalPlayback>;
