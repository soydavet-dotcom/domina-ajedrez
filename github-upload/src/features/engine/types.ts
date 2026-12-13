export type EngineVariant = 'full-multi' | 'full-single' | 'lite-single';
export type EnginePhase =
  | 'idle'
  | 'checking'
  | 'loading'
  | 'initializing'
  | 'ready'
  | 'analyzing'
  | 'stopping'
  | 'error'
  | 'disposed';
export type EnginePosition =
  | { type: 'startpos'; moves?: string[] }
  | { type: 'fen'; fen: string; moves?: string[] };
export type SearchLimit =
  | { type: 'depth'; depth: number }
  | { type: 'movetime'; milliseconds: number }
  | { type: 'infinite' };

export interface EngineScore {
  type: 'cp' | 'mate';
  value: number;
  bound?: 'lowerbound' | 'upperbound';
}
export interface EngineInfo {
  depth?: number;
  seldepth?: number;
  score?: EngineScore;
  nodes?: number;
  nps?: number;
  multipv: number;
  pv?: string[];
  time?: number;
}
export interface EngineOption {
  name: string;
  type: 'spin' | 'check' | 'combo' | 'button' | 'string';
  default?: string;
  min?: number;
  max?: number;
  vars: string[];
}
export interface EngineRequest {
  sessionId?: string;
  position: EnginePosition;
  limit: SearchLimit;
  gameId?: string;
  options?: { threads?: number; hashMb?: number; multiPv?: number };
}
export interface EngineResult {
  searchId: number;
  fen: string;
  bestmove: string | null;
  ponder?: string;
  cancelled: boolean;
}
export interface DownloadProgress {
  loaded: number;
  total: number | null;
  percent: number | null;
}
export interface EngineSnapshot {
  download: DownloadProgress | null;
  phase: EnginePhase;
  variant: EngineVariant | null;
  name: string | null;
  notices: string[];
  error: string | null;
  searchId: number | null;
  requestKey: string | null;
  sessionId: string | null;
  fen: string | null;
  lines: EngineInfo[];
  best: EngineResult | null;
  options: EngineOption[];
  threads: number;
  appliedOptions: Record<string, string>;
}

export const VARIANTS = {
  'full-multi': {
    label: 'Stockfish 19 Full NNUE · multihilo',
    file: 'stockfish-19',
  },
  'full-single': {
    label: 'Stockfish 19 Full NNUE · un hilo',
    file: 'stockfish-19-single',
  },
  'lite-single': {
    label: 'Stockfish 19 Lite · un hilo · red reducida',
    file: 'stockfish-19-lite-single',
  },
} as const;

export function createIdleSnapshot(): EngineSnapshot {
  return {
    phase: 'idle',
    download: null,
    variant: null,
    name: null,
    notices: [],
    error: null,
    searchId: null,
    requestKey: null,
    sessionId: null,
    fen: null,
    lines: [],
    best: null,
    options: [],
    threads: 1,
    appliedOptions: {},
  };
}
