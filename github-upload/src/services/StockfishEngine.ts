import runtimeUrl from './engineRuntime.worker.js?url&no-inline';
import type { Chess } from 'chessops/chess';
import { parseUci } from 'chessops/util';
import { chessFen } from './chessPosition';
import { ENGINE_DIRECTORY } from '../features/engine/assets.generated';
import {
  goCommand,
  parseInfo,
  parseOption,
  positionCommand,
} from '../features/engine/uci';
import {
  VARIANTS,
  createIdleSnapshot,
  type DownloadProgress,
  type EngineRequest,
  type EngineResult,
  type EngineSnapshot,
  type EngineVariant,
} from '../features/engine/types';

export interface EngineCapabilities {
  wasm: boolean;
  isolated: boolean;
  sharedArrayBuffer: boolean;
  sharedMemory: boolean;
  cores: number;
}
export function detectEngineCapabilities(): EngineCapabilities {
  const wasm =
    typeof WebAssembly === 'object' &&
    WebAssembly.validate(new Uint8Array([0, 97, 115, 109, 1, 0, 0, 0]));
  const isolated = globalThis.crossOriginIsolated === true;
  const sharedArrayBuffer = typeof SharedArrayBuffer === 'function';
  let sharedMemory = false;
  if (wasm && isolated && sharedArrayBuffer) {
    try {
      sharedMemory =
        new WebAssembly.Memory({ initial: 1, maximum: 1, shared: true })
          .buffer instanceof SharedArrayBuffer;
    } catch {
      /* Unsupported shared WASM. */
    }
  }
  return {
    wasm,
    isolated,
    sharedArrayBuffer,
    sharedMemory,
    cores:
      typeof navigator === 'undefined' ? 1 : navigator.hardwareConcurrency || 1,
  };
}

export interface EngineWorker {
  send: (command: string) => void;
  subscribe: (
    line: (text: string) => void,
    error: (message: string) => void,
  ) => () => void;
  terminate: () => void | Promise<void>;
  subscribeProgress?: (
    listener: (progress: DownloadProgress) => void,
  ) => () => void;
}
function browserWorker(url: string): EngineWorker {
  const runtime = new URL(runtimeUrl, location.href);
  runtime.searchParams.set('engine', url);
  runtime.hash = encodeURIComponent(url.replace(/\.js$/, '.wasm'));
  const worker = new Worker(runtime, {
    type: 'classic',
    name: 'StockfishEngine',
  });
  let channel: MessageChannel | null = null;
  return {
    send: (command) => worker.postMessage(command),
    terminate: () => {
      channel?.port1.close();
      channel?.port2.close();
      channel = null;
      try {
        worker.postMessage({ type: 'domina-dispose' });
      } catch {
        /* Already closed. */
      }
      return new Promise<void>((resolve) =>
        setTimeout(() => {
          worker.terminate();
          resolve();
        }, 500),
      );
    },
    subscribeProgress: (listener) => {
      channel = new MessageChannel();
      const port = channel.port1;
      port.onmessage = (event) => {
        const data = event.data;
        if (!data || !Number.isFinite(data.loaded) || data.loaded < 0) return;
        const total =
          Number.isFinite(data.total) && data.total > 0 ? data.total : null;
        listener({
          loaded: data.loaded,
          total,
          percent: total ? Math.min(1, data.loaded / total) : null,
        });
      };
      worker.postMessage({ progressPort: channel.port2 }, [channel.port2]);
      return () => {
        port.onmessage = null;
        port.close();
      };
    },
    subscribe: (line, error) => {
      const message = (event: MessageEvent<unknown>) => {
        if (typeof event.data === 'string')
          for (const text of event.data.split(/\r?\n/))
            if (text.trim()) line(text.trim());
      };
      const failure = (event: ErrorEvent) => {
        event.preventDefault();
        error(event.message || 'No se pudo ejecutar el Worker.');
      };
      const malformed = () =>
        error('No se pudo decodificar un mensaje del Worker.');
      worker.addEventListener('message', message);
      worker.addEventListener('error', failure);
      worker.addEventListener('messageerror', malformed);
      return () => {
        worker.removeEventListener('message', message);
        worker.removeEventListener('error', failure);
        worker.removeEventListener('messageerror', malformed);
      };
    },
  };
}

interface EngineConfig {
  family?: 'full' | 'lite';
  baseUrl?: string;
  createWorker?: (url: string) => EngineWorker;
  fetch?: typeof fetch;
  capabilities?: () => EngineCapabilities;
  initializationTimeoutMs?: number;
  commandTimeoutMs?: number;
}
class EngineFailure extends Error {}
const aborted = () =>
  new DOMException(
    'La solicitud de análisis fue reemplazada o detenida.',
    'AbortError',
  );
const deferred = <T>() => {
  let resolve!: (value: T) => void;
  let reject!: (error: Error) => void;
  const promise = new Promise<T>((yes, no) => {
    resolve = yes;
    reject = no;
  });
  return { promise, resolve, reject };
};

interface ActiveSearch {
  id: number;
  chess: Chess;
  fen: string;
  cancelled: boolean;
  result: ReturnType<typeof deferred<EngineResult>>;
  finished: ReturnType<typeof deferred<void>>;
}

export class StockfishEngine {
  private snapshot: EngineSnapshot = createIdleSnapshot();
  private listeners = new Set<(snapshot: EngineSnapshot) => void>();
  private worker: EngineWorker | null = null;
  private unsubscribeProgress: (() => void) | null = null;
  private notificationTimer: ReturnType<typeof setTimeout> | null = null;
  private unsubscribeWorker: (() => void) | null = null;
  private waiters = new Set<{
    test: (line: string) => boolean;
    resolve: () => void;
    reject: (error: Error) => void;
    timer: ReturnType<typeof setTimeout>;
  }>();
  private queue: Promise<unknown> = Promise.resolve();
  private initialization: Promise<void> | null = null;
  private ready = false;
  private disposed = false;
  private generation = 0;
  private desired = 0;
  private active: ActiveSearch | null = null;
  private blocked = new Set<EngineVariant>();
  private gameId: string | null = null;
  private controller: AbortController | null = null;
  private capabilities: EngineCapabilities | null = null;
  private values = new Map<string, string>();
  private readonly config: EngineConfig;
  private cleanupTask: Promise<void> = Promise.resolve();

  constructor(config: EngineConfig = {}) {
    this.config = config;
  }
  getSnapshot(): EngineSnapshot {
    return this.snapshot;
  }
  subscribe(listener: (snapshot: EngineSnapshot) => void): () => void {
    this.listeners.add(listener);
    listener(this.snapshot);
    return () => {
      this.listeners.delete(listener);
    };
  }
  private notify() {
    if (this.notificationTimer) clearTimeout(this.notificationTimer);
    this.notificationTimer = null;
    for (const listener of this.listeners) listener(this.snapshot);
  }
  private publish(patch: Partial<EngineSnapshot>, progressive = false) {
    this.snapshot = { ...this.snapshot, ...patch };
    // UCI responses/validation remain immediate; only view notifications are coalesced.
    if (progressive) {
      if (!this.notificationTimer)
        this.notificationTimer = setTimeout(() => this.notify(), 100);
    } else this.notify();
  }
  private enqueue<T>(operation: () => Promise<T>): Promise<T> {
    const result = this.queue.then(operation);
    this.queue = result.catch(() => undefined);
    return result;
  }
  private canFallback() {
    const variants: EngineVariant[] =
      this.config.family === 'lite'
        ? ['lite-single']
        : this.capabilities?.isolated &&
            this.capabilities.sharedArrayBuffer &&
            this.capabilities.sharedMemory
          ? ['full-multi', 'full-single', 'lite-single']
          : ['full-single', 'lite-single'];
    return variants.some((variant) => !this.blocked.has(variant));
  }
  private send(command: string) {
    if (!this.worker) throw new EngineFailure('El Worker no está disponible.');
    this.worker.send(command);
  }
  private rejectWaiters(error: Error) {
    for (const waiter of this.waiters) {
      clearTimeout(waiter.timer);
      waiter.reject(error);
    }
    this.waiters.clear();
  }
  private cleanupWorker() {
    this.generation++;
    this.unsubscribeProgress?.();
    this.unsubscribeProgress = null;
    this.unsubscribeWorker?.();
    this.unsubscribeWorker = null;
    if (this.worker)
      this.cleanupTask = Promise.resolve(this.worker.terminate());
    this.worker = null;
    this.ready = false;
    this.gameId = null;
    this.values.clear();
    return this.cleanupTask;
  }
  private fatal(error: Error) {
    if (this.disposed) return;
    const variant = this.snapshot.variant;
    if (variant && error instanceof EngineFailure) this.blocked.add(variant);
    this.rejectWaiters(error);
    const active = this.active;
    this.active = null;
    active?.result.reject(error);
    active?.finished.resolve();
    this.cleanupWorker();
    this.publish({ phase: 'error', error: error.message });
  }
  private async exchange(
    command: string,
    expected: string,
    timeout = this.config.commandTimeoutMs ?? 10_000,
  ) {
    const response = deferred<void>();
    const waiter = {
      test: (line: string) => line === expected,
      resolve: () => response.resolve(),
      reject: response.reject,
      timer: setTimeout(() => {
        this.waiters.delete(waiter);
        response.reject(
          new EngineFailure(`Tiempo agotado esperando ${expected}.`),
        );
      }, timeout),
    };
    this.waiters.add(waiter);
    try {
      this.send(command);
    } catch (error) {
      clearTimeout(waiter.timer);
      this.waiters.delete(waiter);
      throw error;
    }
    await response.promise;
  }
  private receive(line: string) {
    if (
      /^(?:info string )?(?:ERROR|CRITICAL ERROR|Aborted|RuntimeError)/i.test(
        line,
      )
    ) {
      this.fatal(new EngineFailure(line));
      return;
    }
    if (line.startsWith('id name ')) this.publish({ name: line.slice(8) });
    const option = parseOption(line);
    if (option)
      this.publish({
        options: [
          ...this.snapshot.options.filter((item) => item.name !== option.name),
          option,
        ],
      });
    for (const waiter of [...this.waiters]) {
      if (waiter.test(line)) {
        clearTimeout(waiter.timer);
        this.waiters.delete(waiter);
        waiter.resolve();
      }
    }
    const active = this.active;
    if (!active) return;
    if (line.startsWith('bestmove ')) {
      const parts = line.split(/\s+/);
      const bestmove = ['(none)', '0000'].includes(parts[1]) ? null : parts[1];
      const ponder = parts[2] === 'ponder' ? parts[3] : undefined;
      try {
        const pos = active.chess.clone();
        if (bestmove) {
          const move = parseUci(bestmove);
          if (!move || !pos.isLegal(move))
            throw new Error(
              'Stockfish devolvió una mejor jugada ilegal para la posición solicitada.',
            );
          pos.play(move);
        } else if (pos.hasDests())
          throw new Error(
            'Stockfish no devolvió jugada en una posición con movimientos legales.',
          );
        if (ponder && bestmove) {
          const move = parseUci(ponder);
          if (!move || !pos.isLegal(move))
            throw new Error('Stockfish devolvió una respuesta ponder ilegal.');
        }
        const result: EngineResult = {
          searchId: active.id,
          fen: active.fen,
          bestmove,
          ponder,
          cancelled: active.cancelled || active.id !== this.desired,
        };
        this.active = null;
        this.publish({
          phase: 'ready',
          ...(active.id === this.desired ? { best: result } : {}),
        });
        active.result.resolve(result);
        active.finished.resolve();
      } catch (error) {
        this.fatal(
          error instanceof Error ? error : new Error('Respuesta UCI inválida.'),
        );
      }
      return;
    }
    if (active.id !== this.desired || active.cancelled) return;
    const info = parseInfo(line);
    if (info) {
      if (info.pv?.length) {
        const pos = active.chess.clone();
        for (const uci of info.pv) {
          const move = parseUci(uci);
          if (!move || !pos.isLegal(move)) {
            this.fatal(
              new Error('Stockfish devolvió una variante principal ilegal.'),
            );
            return;
          }
          pos.play(move);
        }
      }
      const previous = this.snapshot.lines.find(
        (item) => item.multipv === info.multipv,
      );
      // Do not attach a score from one iteration to a PV from another.
      const merged = info.pv || info.score ? info : { ...previous, ...info };
      this.publish(
        {
          lines: [
            ...this.snapshot.lines.filter(
              (item) => item.multipv !== info.multipv,
            ),
            merged,
          ].sort((a, b) => a.multipv - b.multipv),
        },
        true,
      );
    }
  }

  initialize(): Promise<void> {
    if (this.disposed)
      return Promise.reject(new Error('El motor ya se ha liberado.'));
    if (this.ready) return Promise.resolve();
    if (this.initialization) return this.initialization;
    this.initialization = this.load().finally(() => {
      this.initialization = null;
    });
    return this.initialization;
  }
  private async load() {
    this.publish({ phase: 'checking', error: null });
    const capabilities = (
      this.config.capabilities ?? detectEngineCapabilities
    )();
    this.capabilities = capabilities;
    if (!capabilities.wasm) {
      const error = new Error(
        'Este navegador no dispone de WebAssembly compatible. No se puede ejecutar Stockfish.',
      );
      this.publish({ phase: 'error', error: error.message });
      throw error;
    }
    const candidates: EngineVariant[] = [];
    const liteOnly = this.config.family === 'lite';
    if (
      !liteOnly &&
      capabilities.isolated &&
      capabilities.sharedArrayBuffer &&
      capabilities.sharedMemory
    )
      candidates.push('full-multi');
    else if (
      !liteOnly &&
      !this.snapshot.notices.some((notice) =>
        notice.startsWith('Full multihilo no disponible'),
      )
    ) {
      this.publish({
        notices: [
          ...this.snapshot.notices,
          'Full multihilo no disponible: faltan aislamiento de origen, SharedArrayBuffer o memoria WASM compartida. Se intenta Full de un hilo.',
        ],
      });
    }
    if (!liteOnly) candidates.push('full-single');
    candidates.push('lite-single');
    for (const variant of candidates) {
      if (this.disposed) throw new Error('Motor liberado durante la carga.');
      if (this.blocked.has(variant)) continue;
      await this.cleanupWorker();
      this.publish({
        phase: 'loading',
        download: null,
        variant,
        options: [],
        appliedOptions: {},
        name: null,
        error: null,
      });
      let loadTimer: ReturnType<typeof setTimeout> | undefined;
      try {
        const base =
          this.config.baseUrl ??
          new URL(
            `engine/${ENGINE_DIRECTORY}/`,
            new URL(import.meta.env.BASE_URL, window.location.href),
          ).href;
        this.controller = new AbortController();
        loadTimer = setTimeout(
          () => this.controller?.abort(),
          this.config.initializationTimeoutMs ?? 90_000,
        );
        const paths = ['js', 'wasm'].map(
          (extension) =>
            new URL(`${VARIANTS[variant].file}.${extension}`, base).href,
        );
        for (const [index, path] of paths.entries()) {
          const response = await (this.config.fetch ?? fetch)(path, {
            method: 'HEAD',
            signal: this.controller.signal,
          });
          if (!response.ok)
            throw new EngineFailure(
              `No se encuentra ${path} (${response.status}).`,
            );
          const mime = response.headers.get('content-type') ?? '';
          if (
            index === 0
              ? !/(?:java|ecma)script/i.test(mime)
              : !/^application\/wasm(?:;|$)/i.test(mime)
          )
            throw new EngineFailure(
              `MIME incorrecto en ${path}: ${mime || 'ausente'}.`,
            );
        }
        const token = this.generation;
        this.worker = (this.config.createWorker ?? browserWorker)(paths[0]);
        this.unsubscribeWorker = this.worker.subscribe(
          (line) => {
            if (token === this.generation) this.receive(line);
          },
          (message) => {
            if (token === this.generation)
              this.fatal(new EngineFailure(message));
          },
        );
        this.unsubscribeProgress =
          this.worker.subscribeProgress?.((download) => {
            if (
              token === this.generation &&
              this.snapshot.phase === 'initializing'
            )
              this.publish({ download }, true);
          }) ?? null;
        this.publish({ phase: 'initializing' });
        await this.exchange(
          'uci',
          'uciok',
          this.config.initializationTimeoutMs ?? 300_000,
        );
        await this.exchange('isready', 'readyok');
        this.ready = true;
        if (variant === 'lite-single')
          this.publish({
            notices: [
              ...this.snapshot.notices,
              liteOnly
                ? 'Se utiliza Lite por selección explícita. Su red NNUE es reducida y tiene menor fuerza que Full.'
                : 'Se utiliza Lite como último recurso. Su red NNUE es reducida y tiene menor fuerza que Full.',
            ],
          });
        this.publish({ phase: 'ready', error: null, download: null });
        return;
      } catch (error) {
        if (this.disposed) throw aborted();
        this.rejectWaiters(
          error instanceof Error ? error : new EngineFailure('Carga fallida.'),
        );
        this.blocked.add(variant);
        await this.cleanupWorker();
        this.publish({
          notices: [
            ...this.snapshot.notices,
            `${VARIANTS[variant].label} no pudo ejecutarse: ${error instanceof Error ? error.message : 'error desconocido'}.`,
          ],
        });
      } finally {
        clearTimeout(loadTimer);
        this.controller = null;
      }
    }
    const error = new EngineFailure(
      'No se pudo ejecutar ninguna variante de Stockfish. Revisa compatibilidad, memoria y archivos JS/WASM.',
    );
    this.publish({ phase: 'error', error: error.message });
    throw error;
  }

  private writeOption(name: string, value?: string | number | boolean) {
    const option = this.snapshot.options.find((item) => item.name === name);
    if (!option) throw new Error(`El motor no anuncia la opción ${name}.`);
    const text = value === undefined ? '' : String(value);
    if (/[\r\n]/.test(name + text)) throw new Error('Valor UCI inválido.');
    if (
      option.type === 'spin' &&
      (!Number.isSafeInteger(Number(text)) ||
        Number(text) < (option.min ?? -Infinity) ||
        Number(text) > (option.max ?? Infinity))
    )
      throw new Error(`Valor fuera de rango para ${name}.`);
    if (option.type === 'check' && !['true', 'false'].includes(text))
      throw new Error(`Valor booleano inválido para ${name}.`);
    if (option.type === 'combo' && !option.vars.includes(text))
      throw new Error(`Valor no admitido para ${name}.`);
    if (this.values.get(name) === text && option.type !== 'button') return;
    this.send(
      `setoption name ${name}${option.type === 'button' ? '' : ` value ${text}`}`,
    );
    this.values.set(name, text);
  }
  async isReady() {
    return this.enqueue(async () => {
      await this.initialize();
      await this.exchange('isready', 'readyok');
    });
  }
  async setOption(name: string, value?: string | number | boolean) {
    return this.enqueue(async () => {
      await this.initialize();
      await this.stopInternal();
      this.writeOption(name, value);
      await this.exchange('isready', 'readyok');
    });
  }
  async newGame() {
    return this.enqueue(async () => {
      await this.initialize();
      await this.stopInternal();
      this.send('ucinewgame');
      this.gameId = null;
      await this.exchange('isready', 'readyok');
    });
  }
  async analyse(request: EngineRequest): Promise<EngineResult> {
    const prepared = positionCommand(request.position);
    const go = goCommand(request.limit);
    const id = ++this.desired;
    this.publish({
      requestKey: `${request.gameId ?? ''}|${JSON.stringify(request.position)}`,
      searchId: id,
      sessionId: request.sessionId ?? null,
      fen: null,
      lines: [],
      best: null,
    });
    if (this.active) this.active.cancelled = true;
    const result = deferred<EngineResult>();
    // Attach immediately: worker errors can arrive before the queue finishes.
    const outcome = result.promise.catch((error: Error) => {
      throw error;
    });
    void outcome.catch(() => undefined);
    try {
      await this.enqueue(async () => {
        if (id !== this.desired) throw aborted();
        await this.initialize();
        if (id !== this.desired) throw aborted();
        await this.stopInternal();
        if (id !== this.desired) throw aborted();
        // Reuse for positions/Hash/MultiPV, but rebuild the pthread group when
        // Threads changes. Resizing a live Emscripten pool can retain old tasks.
        const requested =
          request.options?.threads ??
          Math.max(
            1,
            Math.min(4, Math.floor((this.capabilities?.cores ?? 2) / 2)),
          );
        const advertised = this.snapshot.options.find(
          (option) => option.name === 'Threads',
        );
        const targetThreads =
          this.snapshot.variant === 'full-multi'
            ? Math.max(
                advertised?.min ?? 1,
                Math.min(advertised?.max ?? requested, requested),
              )
            : 1;
        const previousThreads = this.values.get('Threads');
        if (
          previousThreads !== undefined &&
          Number(previousThreads) !== targetThreads
        ) {
          await this.cleanupWorker();
          await this.initialize();
          if (id !== this.desired) throw aborted();
        }
        const gameId =
          request.gameId ??
          (request.position.type === 'startpos'
            ? 'startpos'
            : request.position.fen);
        if (gameId !== this.gameId) {
          this.send('ucinewgame');
          await this.exchange('isready', 'readyok');
          this.gameId = gameId;
        }
        const requestedThreads =
          this.snapshot.variant === 'full-multi'
            ? (request.options?.threads ??
              Math.max(
                1,
                Math.min(4, Math.floor((this.capabilities?.cores ?? 2) / 2)),
              ))
            : 1;
        const defaults: Record<string, number | boolean> = {
          Threads: requestedThreads,
          Hash: request.options?.hashMb ?? 128,
          MultiPV: request.options?.multiPv ?? 3,
          UCI_Chess960: false,
          UCI_LimitStrength: false,
          'Skill Level':
            this.snapshot.options.find(
              (option) => option.name === 'Skill Level',
            )?.max ?? 20,
        };
        const appliedOptions: Record<string, string> = {};
        for (const [name, value] of Object.entries(defaults)) {
          const option = this.snapshot.options.find(
            (option) => option.name === name,
          );
          if (!option) continue;
          const actual =
            option.type === 'spin' && typeof value === 'number'
              ? Math.max(
                  option.min ?? value,
                  Math.min(option.max ?? value, value),
                )
              : value;
          if (actual !== value)
            this.publish({
              notices: [
                ...this.snapshot.notices,
                `${name}: solicitado ${value}; aplicado ${actual} según el rango UCI.`,
              ],
            });
          this.writeOption(name, actual);
          appliedOptions[name] = String(actual);
        }
        const threads = Number(appliedOptions.Threads ?? 1);
        await this.exchange('isready', 'readyok');
        if (id !== this.desired) throw aborted();
        this.active = {
          id,
          chess: prepared.chess,
          fen: chessFen(prepared.chess),
          cancelled: false,
          result,
          finished: deferred<void>(),
        };
        this.publish({
          phase: 'analyzing',
          fen: this.active.fen,
          searchId: id,
          lines: [],
          best: null,
          error: null,
          threads,
          appliedOptions,
        });
        this.send(prepared.command);
        this.send(go);
      });
      return await outcome;
    } catch (error) {
      const failure =
        error instanceof Error ? error : new Error('Error de análisis.');
      if (
        id === this.desired &&
        failure instanceof EngineFailure &&
        !this.disposed &&
        this.canFallback()
      ) {
        const variant = this.snapshot.variant;
        if (variant) this.blocked.add(variant);
        await this.cleanupWorker();
        this.publish({
          notices: [
            ...this.snapshot.notices,
            `La variante ${variant ?? ''} falló durante la ejecución: ${failure.message}. Se intenta la siguiente variante disponible.`,
          ],
        });
        return this.analyse(request);
      }
      if (
        id === this.desired &&
        failure.name !== 'AbortError' &&
        !this.disposed
      )
        this.publish({ phase: 'error', error: failure.message });
      throw failure;
    }
  }
  private async stopInternal() {
    const active = this.active;
    if (!active) return;
    active.cancelled = true;
    this.publish({ phase: 'stopping' });
    this.send('stop');
    let timer: ReturnType<typeof setTimeout> | undefined;
    try {
      await Promise.race([
        active.finished.promise,
        new Promise<never>((_, reject) => {
          timer = setTimeout(
            () => reject(new EngineFailure('Stockfish no respondió a stop.')),
            this.config.commandTimeoutMs ?? 10_000,
          );
        }),
      ]);
      if (this.worker) await this.exchange('isready', 'readyok');
    } catch (error) {
      const failure =
        error instanceof Error
          ? error
          : new EngineFailure('Cancelación fallida.');
      this.fatal(failure);
      throw failure;
    } finally {
      clearTimeout(timer);
    }
  }
  stop(): Promise<void> {
    this.desired++;
    if (this.active) this.active.cancelled = true;
    return this.enqueue(() => this.stopInternal());
  }
  async quit(): Promise<void> {
    await this.dispose();
  }
  async dispose(): Promise<void> {
    if (this.disposed) return;
    this.disposed = true;
    this.desired++;
    this.controller?.abort();
    this.rejectWaiters(new Error('Motor liberado.'));
    const active = this.active;
    this.active = null;
    active?.result.reject(aborted());
    active?.finished.resolve();
    try {
      this.worker?.send('stop');
      this.worker?.send('quit');
    } catch {
      /* Terminate even if the worker has already exited. */
    }
    // Let the official loader terminate its pthread pool, then force release.
    if (this.worker && this.ready)
      await new Promise<void>((resolve) => setTimeout(resolve, 150));
    await this.cleanupWorker();
    this.publish({ phase: 'disposed', download: null, lines: [], best: null });
    this.listeners.clear();
  }
}
