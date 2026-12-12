import { describe, expect, it } from 'vitest';
import { INITIAL_FEN } from 'chessops/fen';
import { parseSan } from 'chessops/san';
import { makeSquare } from 'chessops/util';
import {
  goCommand,
  parseInfo,
  parseOption,
  positionCommand,
  enginePositionFromAnalysis,
} from '../features/engine/uci';
import {
  createAnalysis,
  analysisReducer,
} from '../features/analysis/analysisState';
import {
  StockfishEngine,
  type EngineWorker,
} from '../services/StockfishEngine';
import { scoreLabel } from '../features/engine/EnginePanel';

describe('protocolo UCI', () => {
  it('procesa todos los campos de información y los límites', () => {
    expect(
      parseInfo(
        'info depth 19 seldepth 28 multipv 2 score cp -45 lowerbound nodes 120000 nps 450000 time 267 pv e2e4 e7e5',
      ),
    ).toEqual({
      depth: 19,
      seldepth: 28,
      multipv: 2,
      score: { type: 'cp', value: -45, bound: 'lowerbound' },
      nodes: 120000,
      nps: 450000,
      time: 267,
      pv: ['e2e4', 'e7e5'],
    });
    expect(parseInfo('info score mate -3 upperbound depth 8')).toMatchObject({
      score: { type: 'mate', value: -3, bound: 'upperbound' },
    });
    expect(parseInfo('info string NNUE loaded')).toBeNull();
    expect(parseInfo('readyok')).toBeNull();
  });
  it('interpreta opciones con nombres y valores de varias palabras', () => {
    expect(
      parseOption('option name Skill Level type spin default 20 min 0 max 20'),
    ).toEqual({
      name: 'Skill Level',
      type: 'spin',
      default: '20',
      min: 0,
      max: 20,
      vars: [],
    });
    expect(
      parseOption(
        'option name Style type combo default Normal var Normal var Very Aggressive',
      )?.vars,
    ).toEqual(['Normal', 'Very Aggressive']);
    expect(parseOption('option name Clear Hash type button')?.type).toBe(
      'button',
    );
  });
  it('genera límites seguros', () => {
    expect(goCommand({ type: 'depth', depth: 12 })).toBe('go depth 12');
    expect(goCommand({ type: 'movetime', milliseconds: 500 })).toBe(
      'go movetime 500',
    );
    expect(goCommand({ type: 'infinite' })).toBe('go infinite');
    expect(() => goCommand({ type: 'depth', depth: NaN })).toThrow();
    expect(() => goCommand({ type: 'depth', depth: 129 })).toThrow();
  });
  it('valida FEN e historial antes de enviar comandos', () => {
    expect(
      positionCommand({ type: 'startpos', moves: ['e2e4', 'e7e5'] }).command,
    ).toBe('position startpos moves e2e4 e7e5');
    expect(positionCommand({ type: 'fen', fen: INITIAL_FEN }).command).toBe(
      `position fen ${INITIAL_FEN}`,
    );
    expect(() =>
      positionCommand({ type: 'startpos', moves: ['e2e5'] }),
    ).toThrow('ilegal');
    expect(() =>
      positionCommand({ type: 'startpos', moves: ['e2e4\ngo infinite'] }),
    ).toThrow();
    expect(() => positionCommand({ type: 'fen', fen: 'invalid' })).toThrow();
  });
  it('conserva la raíz observada y convierte enroques al UCI estándar', () => {
    let state = createAnalysis(INITIAL_FEN);
    for (const san of ['e4', 'e5', 'Nf3', 'Nc6', 'Bc4', 'Nf6', 'O-O']) {
      const move = parseSan(state.nodes[state.cursor].chess, san)!;
      if (!('from' in move)) throw new Error('Invalid test move');
      state = analysisReducer(state, {
        type: 'attempt',
        from: makeSquare(move.from),
        to: makeSquare(move.to),
      });
    }
    expect(enginePositionFromAnalysis(state)).toEqual({
      type: 'startpos',
      moves: ['e2e4', 'e7e5', 'g1f3', 'b8c6', 'f1c4', 'g8f6', 'e1g1'],
    });
    const fen = state.nodes[state.cursor].fen;
    expect(enginePositionFromAnalysis(createAnalysis(fen))).toEqual({
      type: 'fen',
      fen,
      moves: [],
    });
  });
  it('muestra puntuaciones y cotas desde blancas', () => {
    expect(scoreLabel({ type: 'cp', value: 45 }, 'black')).toBe('-0.45');
    expect(scoreLabel({ type: 'mate', value: 3 }, 'white')).toBe('M+3');
    expect(
      scoreLabel({ type: 'cp', value: 45, bound: 'lowerbound' }, 'white'),
    ).toBe('≥ +0.45');
    expect(
      scoreLabel({ type: 'cp', value: 45, bound: 'lowerbound' }, 'black'),
    ).toBe('≤ -0.45');
  });
});

// Transport doubles only test protocol sequencing/failures; real NNUE calculation
// and move legality are exercised separately by engine.spec.ts in Chrome.
function harness(failFirst = false) {
  const commands: string[] = [];
  let line: (text: string) => void = () => undefined;
  let created = 0;
  let terminated = 0;
  const engine = new StockfishEngine({
    baseUrl: 'http://localhost/engine/',
    capabilities: () => ({
      wasm: true,
      isolated: true,
      sharedArrayBuffer: true,
      sharedMemory: true,
      cores: 4,
    }),
    fetch: (async (url) =>
      new Response(null, {
        headers: {
          'Content-Type': String(url).endsWith('.wasm')
            ? 'application/wasm'
            : 'text/javascript',
        },
      })) as typeof fetch,
    createWorker: (): EngineWorker => {
      const fail = failFirst && created++ === 0;
      return {
        subscribe: (onLine) => {
          line = onLine;
          return () => undefined;
        },
        terminate: () => {
          terminated++;
        },
        send: (command) => {
          commands.push(command);
          queueMicrotask(() => {
            if (command === 'uci') {
              if (fail) {
                line('RuntimeError: unavailable');
                return;
              }
              line('option name Hash type spin default 16 min 1 max 1024');
              line('option name Threads type spin default 1 min 1 max 16');
              line('option name MultiPV type spin default 1 min 1 max 256');
              line('uciok');
            }
            if (command === 'isready') line('readyok');
            if (command === 'stop') line('bestmove e2e4 ponder e7e5');
          });
        },
      };
    },
  });
  return {
    engine,
    commands,
    emit: (text: string) => line(text),
    terminated: () => terminated,
  };
}

describe('StockfishEngine: estados y sincronización', () => {
  it('cancela solicitudes pendientes sin enviar go', async () => {
    const h = harness();
    const search = h.engine.analyse({
      position: { type: 'startpos' },
      limit: { type: 'depth', depth: 4 },
    });
    const outcome = expect(search).rejects.toMatchObject({
      name: 'AbortError',
    });
    await h.engine.stop();
    await outcome;
    expect(h.commands.some((command) => command.startsWith('go '))).toBe(false);
    await h.engine.dispose();
  });
  it('recupera un fallo de ejecución con Full de un hilo y aviso visible', async () => {
    const h = harness();
    const search = h.engine.analyse({
      position: { type: 'startpos' },
      limit: { type: 'depth', depth: 4 },
    });
    await new Promise((resolve) => setTimeout(resolve, 10));
    h.emit('RuntimeError: memory unavailable');
    await new Promise((resolve) => setTimeout(resolve, 10));
    expect(h.engine.getSnapshot().variant).toBe('full-single');
    expect(h.engine.getSnapshot().notices[0]).toContain(
      'falló durante la ejecución',
    );
    h.emit('bestmove e2e4');
    expect((await search).bestmove).toBe('e2e4');
    await h.engine.dispose();
  });
  it('agota variantes ante timeout de uciok sin quedar bloqueado', async () => {
    let terminated = 0;
    const engine = new StockfishEngine({
      baseUrl: 'http://localhost/engine/',
      initializationTimeoutMs: 10,
      capabilities: () => ({
        wasm: true,
        isolated: true,
        sharedArrayBuffer: true,
        sharedMemory: true,
        cores: 2,
      }),
      fetch: (async (url) =>
        new Response(null, {
          headers: {
            'Content-Type': String(url).endsWith('.wasm')
              ? 'application/wasm'
              : 'text/javascript',
          },
        })) as typeof fetch,
      createWorker: () => ({
        send: () => undefined,
        subscribe: () => () => undefined,
        terminate: () => {
          terminated++;
        },
      }),
    });
    await expect(engine.initialize()).rejects.toThrow('ninguna variante');
    expect(engine.getSnapshot().notices).toHaveLength(3);
    expect(terminated).toBe(3);
    expect(engine.getSnapshot().phase).toBe('error');
    await engine.dispose();
  });
  it('inicializa una vez y valida opciones anunciadas', async () => {
    const h = harness();
    await Promise.all([h.engine.initialize(), h.engine.initialize()]);
    expect(h.commands).toEqual(['uci', 'isready']);
    await h.engine.setOption('Hash', 32);
    await expect(h.engine.setOption('Hash', 0)).rejects.toThrow('rango');
    await expect(h.engine.setOption('Unknown', 1)).rejects.toThrow('anuncia');
    await h.engine.quit();
    expect(h.commands.slice(-2)).toEqual(['stop', 'quit']);
    expect(h.terminated()).toBe(1);
  });
  it('espera bestmove y readyok antes de reemplazar una búsqueda', async () => {
    const h = harness();
    const first = h.engine.analyse({
      position: { type: 'startpos' },
      limit: { type: 'infinite' },
    });
    await new Promise((resolve) => setTimeout(resolve, 10));
    const second = h.engine.analyse({
      position: { type: 'startpos' },
      limit: { type: 'depth', depth: 4 },
    });
    await new Promise((resolve) => setTimeout(resolve, 10));
    expect((await first).cancelled).toBe(true);
    const stop = h.commands.indexOf('stop');
    const next = h.commands.indexOf('go depth 4');
    expect(h.commands.slice(stop, next)).toContain('isready');
    h.emit('info depth 4 score cp 20 pv e2e4 e7e5');
    h.emit('bestmove e2e4 ponder e7e5');
    expect((await second).cancelled).toBe(false);
    expect(h.engine.getSnapshot().lines[0].depth).toBe(4);
    await h.engine.dispose();
  });
  it('rechaza resultados ilegales', async () => {
    const h = harness();
    const search = h.engine.analyse({
      position: { type: 'startpos' },
      limit: { type: 'depth', depth: 4 },
    });
    const outcome = expect(search).rejects.toThrow('ilegal');
    await new Promise((resolve) => setTimeout(resolve, 10));
    h.emit('bestmove e2e5');
    await outcome;
    expect(h.engine.getSnapshot().phase).toBe('error');
    await h.engine.dispose();
  });
  it('anuncia explícitamente una reserva tras fallo de carga', async () => {
    const h = harness(true);
    await h.engine.initialize();
    expect(h.engine.getSnapshot().variant).toBe('full-single');
    expect(h.engine.getSnapshot().notices[0]).toContain('no pudo ejecutarse');
    await h.engine.dispose();
  });
});
