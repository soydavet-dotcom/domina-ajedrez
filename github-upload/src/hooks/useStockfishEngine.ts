import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import type { AnalysisState } from '../features/analysis/analysisState';
import { analysisStatus } from '../features/analysis/analysisState';
import { enginePositionFromAnalysis } from '../features/engine/uci';
import {
  createIdleSnapshot,
  type EngineSnapshot,
  type SearchLimit,
} from '../features/engine/types';
import {
  applyProfile,
  defaults,
  deviceBudget,
  PREFERENCES_KEY,
  preferenceLimit,
  sanitizePreferences,
  spinRange,
  type EnginePreferences,
  type Profile,
  type EngineFamily,
} from '../features/engine/preferences';
import type { StockfishEngine } from '../services/StockfishEngine';

export function useStockfishEngine(
  analysis: AnalysisState,
  mode: 'editor' | 'analysis',
) {
  const engine = useRef<StockfishEngine | null>(null);
  const unsubscribe = useRef<(() => void) | null>(null);
  const requestGeneration = useRef(0);
  const [snapshot, setSnapshot] = useState<EngineSnapshot>(() =>
    createIdleSnapshot(),
  );
  const [enabled, setEnabled] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [budget] = useState(deviceBudget);
  const [storageError, setStorageError] = useState<string | null>(null);
  const [preferences, setPreferences] = useState(() => {
    try {
      return sanitizePreferences(
        JSON.parse(localStorage.getItem(PREFERENCES_KEY) ?? 'null'),
        budget,
      );
    } catch {
      return defaults(budget);
    }
  });
  useEffect(() => {
    try {
      localStorage.setItem(PREFERENCES_KEY, JSON.stringify(preferences));
      setStorageError(null);
    } catch {
      setStorageError(
        'No se pudieron guardar las preferencias en este navegador.',
      );
    }
  }, [preferences]);
  const update = (patch: Partial<EnginePreferences>) =>
    setPreferences((old) =>
      sanitizePreferences({ ...old, ...patch, profile: 'custom' }, budget),
    );
  const { multiPv, threads, hashMb } = preferences;
  const limit = useMemo(() => preferenceLimit(preferences), [preferences]);
  const setLimit = (
    next: SearchLimit | ((previous: SearchLimit) => SearchLimit),
  ) => {
    const value = typeof next === 'function' ? next(limit) : next;
    update({
      mode: value.type,
      ...(value.type === 'depth'
        ? { depth: value.depth }
        : value.type === 'movetime'
          ? { timeMs: value.milliseconds }
          : {}),
    });
  };
  const [visible, setVisible] = useState(() => !document.hidden);
  useEffect(() => {
    let releaseTimer: ReturnType<typeof setTimeout> | undefined;
    const visibility = () => {
      clearTimeout(releaseTimer);
      setVisible(!document.hidden);
      if (document.hidden) {
        void engine.current?.stop().catch(() => undefined);
        releaseTimer = setTimeout(() => {
          if (!document.hidden) return;
          const old = engine.current;
          unsubscribe.current?.();
          unsubscribe.current = null;
          engine.current = null;
          void old?.dispose();
          setSnapshot(createIdleSnapshot());
        }, 60_000);
      }
    };
    document.addEventListener('visibilitychange', visibility);
    return () => {
      clearTimeout(releaseTimer);
      document.removeEventListener('visibilitychange', visibility);
    };
  }, []);
  const [manualContext, setManualContext] = useState<string | null>(null);
  const [runNumber, setRunNumber] = useState(0);
  const root = analysis.nodes[0].chess;
  const gameId = useMemo(() => crypto.randomUUID(), [root]);
  const node = analysis.nodes[analysis.cursor];
  const position = useMemo(
    () => enginePositionFromAnalysis(analysis),
    [analysis],
  );
  const key = JSON.stringify(position);
  const blocked = useMemo(
    () =>
      analysisStatus(analysis).terminal || Boolean(analysis.pendingPromotion),
    [analysis],
  );

  const configurationKey = JSON.stringify({
    limit,
    multiPv,
    threads,
    hashMb,
    family: preferences.variant,
  });
  const contextId = useMemo(
    () => crypto.randomUUID(),
    [gameId, key, analysis.cursor, mode, blocked, configurationKey],
  );
  const sessionId = useMemo(() => crypto.randomUUID(), [contextId, runNumber]);
  useEffect(() => {
    const generation = ++requestGeneration.current;
    // Invalidate the search immediately, including while the navigation debounce runs.
    const stopped =
      engine.current?.stop().then(
        () => null,
        (failure) => failure,
      ) ?? Promise.resolve(null);
    const allowed =
      enabled &&
      visible &&
      mode === 'analysis' &&
      !blocked &&
      (preferences.autoAnalysis || manualContext === contextId);
    const report = (failure: unknown) => {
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
    };
    if (!allowed) {
      if (
        engine.current &&
        ['checking', 'loading', 'initializing'].includes(
          engine.current.getSnapshot().phase,
        )
      ) {
        const old = engine.current;
        unsubscribe.current?.();
        unsubscribe.current = null;
        engine.current = null;
        void old.dispose();
        setSnapshot(createIdleSnapshot());
      }
      void stopped.then((failure) => {
        if (failure) report(failure);
      });
      return;
    }
    setError(null);
    const timer = setTimeout(() => {
      void (async () => {
        const stopFailure = await stopped;
        if (generation !== requestGeneration.current) return;
        if (stopFailure) throw stopFailure;
        if (
          !engine.current ||
          engine.current.getSnapshot().phase === 'disposed'
        ) {
          const { StockfishEngine } =
            await import('../services/StockfishEngine');
          if (generation !== requestGeneration.current) return;
          engine.current = new StockfishEngine({ family: preferences.variant });
          unsubscribe.current = engine.current.subscribe(setSnapshot);
        }
        await engine.current.analyse({
          position,
          limit,
          gameId,
          sessionId,
          options: { multiPv, threads, hashMb },
        });
      })().catch(report);
    }, 200);
    return () => {
      clearTimeout(timer);
      requestGeneration.current++;
    };
  }, [
    enabled,
    visible,
    mode,
    blocked,
    contextId,
    sessionId,
    preferences.autoAnalysis,
    manualContext,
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
    setSnapshot(createIdleSnapshot());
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
    snapshot.sessionId === sessionId &&
    snapshot.fen === node.fen &&
    snapshot.requestKey === `${gameId}|${key}`;
  return {
    snapshot,
    sessionId,
    backgroundPaused: !visible && enabled,
    enabled,
    error,
    fresh,
    blocked,
    limit,
    setLimit,
    multiPv,
    setMultiPv: (value: number) => update({ multiPv: value }),
    threads,
    setThreads: (value: number) => update({ threads: value }),
    hashMb,
    setHashMb: (value: number) => update({ hashMb: value }),
    preferences,
    budget,
    storageError,
    ranges: {
      threads: spinRange(
        snapshot.options,
        'Threads',
        1,
        snapshot.variant && snapshot.variant !== 'full-multi'
          ? 1
          : budget.cores,
      ),
      hash: spinRange(snapshot.options, 'Hash', 1, budget.hashMax),
      multiPv: spinRange(snapshot.options, 'MultiPV', 1, 5),
    },
    applyProfile: (profile: Exclude<Profile, 'custom'>) =>
      setPreferences((old) => applyProfile(old, profile)),
    setVariant: (variant: EngineFamily) => {
      release();
      update({ variant });
    },
    setAutomatic: (automatic: boolean) => {
      setPreferences((old) => ({ ...old, autoAnalysis: automatic }));
      setEnabled(automatic);
      if (automatic) {
        setManualContext(contextId);
        setRunNumber((value) => value + 1);
      }
    },
    start: () => {
      setError(null);
      setManualContext(contextId);
      setRunNumber((value) => value + 1);
      setEnabled(true);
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
