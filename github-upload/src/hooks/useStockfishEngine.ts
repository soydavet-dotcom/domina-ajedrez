import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import type { AnalysisState } from '../features/analysis/analysisState';
import { analysisStatus } from '../features/analysis/analysisState';
import { enginePositionFromAnalysis } from '../features/engine/uci';
import type { EngineSnapshot, SearchLimit } from '../features/engine/types';
import { StockfishEngine } from '../services/StockfishEngine';

export function useStockfishEngine(
  analysis: AnalysisState,
  mode: 'editor' | 'analysis',
) {
  const engine = useRef<StockfishEngine | null>(null);
  const unsubscribe = useRef<(() => void) | null>(null);
  const requestGeneration = useRef(0);
  const [snapshot, setSnapshot] = useState<EngineSnapshot>(() =>
    new StockfishEngine().getSnapshot(),
  );
  const [enabled, setEnabled] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [limit, setLimit] = useState<SearchLimit>({ type: 'depth', depth: 18 });
  const [multiPv, setMultiPv] = useState(3);
  const [threads, setThreads] = useState(() =>
    Math.max(
      1,
      Math.min(4, Math.floor((navigator.hardwareConcurrency || 2) / 2)),
    ),
  );
  const [hashMb, setHashMb] = useState(128);
  const root = analysis.nodes[0].chess;
  const gameId = useMemo(() => crypto.randomUUID(), [root]);
  const node = analysis.nodes[analysis.cursor];
  const position = useMemo(
    () => enginePositionFromAnalysis(analysis),
    [analysis],
  );
  const key = JSON.stringify(position);
  const blocked =
    analysisStatus(analysis).terminal || Boolean(analysis.pendingPromotion);

  useEffect(() => {
    const generation = ++requestGeneration.current;
    if (!enabled || mode !== 'analysis' || blocked) {
      void engine.current?.stop().catch(() => undefined);
      return;
    }
    if (!engine.current || engine.current.getSnapshot().phase === 'disposed') {
      engine.current = new StockfishEngine();
      unsubscribe.current = engine.current.subscribe(setSnapshot);
    }
    const instance = engine.current;
    setError(null);
    void instance
      .analyse({
        position,
        limit,
        gameId,
        options: { multiPv, threads, hashMb },
      })
      .catch((failure: unknown) => {
        if (
          generation !== requestGeneration.current ||
          (failure instanceof Error && failure.name === 'AbortError')
        )
          return;
        setError(
          failure instanceof Error
            ? failure.message
            : 'No se pudo analizar la posición.',
        );
      });
    // A new request invalidates the UI immediately; the service serializes UCI.
    // key includes the complete observed history, not merely the current board.
  }, [
    enabled,
    mode,
    blocked,
    node.chess,
    key,
    limit,
    gameId,
    multiPv,
    threads,
    hashMb,
  ]);

  const release = useCallback(() => {
    requestGeneration.current++;
    setEnabled(false);
    setError(null);
    unsubscribe.current?.();
    unsubscribe.current = null;
    const old = engine.current;
    engine.current = null;
    void old?.dispose();
    setSnapshot(new StockfishEngine().getSnapshot());
  }, []);

  useEffect(
    () => () => {
      requestGeneration.current++;
      unsubscribe.current?.();
      void engine.current?.dispose();
      engine.current = null;
    },
    [],
  );

  const fresh =
    snapshot.fen === node.fen && snapshot.requestKey === `${gameId}|${key}`;
  return {
    snapshot,
    enabled,
    error,
    fresh,
    blocked,
    limit,
    setLimit,
    multiPv,
    setMultiPv,
    threads,
    setThreads,
    hashMb,
    setHashMb,
    start: () => {
      setError(null);
      setEnabled(true);
      if (enabled) setLimit((value) => ({ ...value }));
    },
    stop: () => {
      requestGeneration.current++;
      setEnabled(false);
      void engine.current
        ?.stop()
        .catch((failure: unknown) =>
          setError(
            failure instanceof Error
              ? failure.message
              : 'No se pudo detener el motor.',
          ),
        );
    },
    release,
  };
}

export type StockfishController = ReturnType<typeof useStockfishEngine>;
