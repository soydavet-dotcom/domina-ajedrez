// GPL-3.0-or-later. Resource ownership only; chess calculation stays in Stockfish.js.
// The official loader can create pthread Workers from its own script URL. Keep
// ownership of that entire group, including idle threads after Threads shrinks.
const NativeWorker = self.Worker;
const nativeClose = self.close.bind(self);
const children = new Set();
let closing = false;
self.Worker = class OwnedWorker extends NativeWorker {
  constructor(url, options) {
    super(url, options);
    if (closing) super.terminate();
    else children.add(this);
  }
  terminate() {
    children.delete(this);
    super.terminate();
  }
};
const closeGroup = () => {
  closing = true;
  for (const child of children) child.terminate();
  children.clear();
  nativeClose();
};
self.close = closeGroup;
self.addEventListener('message', (event) => {
  if (event.data?.type === 'domina-dispose') {
    event.stopImmediatePropagation();
    closeGroup();
  }
});
const engine = new URL(self.location.href).searchParams.get('engine');
if (!engine) throw new Error('Falta la ruta del motor.');
const target = new URL(engine);
if (
  target.origin !== self.location.origin ||
  !target.pathname.includes('/engine/') ||
  !target.pathname.endsWith('.js')
) {
  throw new Error('Ruta de motor no permitida.');
}
self.importScripts(target.href);
