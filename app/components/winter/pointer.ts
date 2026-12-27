// One pointer listener and one "loose snow" channel shared by the falling snow and every heading.
export type PointerMove = { x: number; y: number; dx: number; dy: number };
type Listener = (move: PointerMove) => void;
type Clump = { x: number; y: number; dx: number; size: number };

const listeners = new Set<Listener>();
let pending: PointerMove | null = null;
let last: { x: number; y: number } | null = null;

// Moves are merged into at most one per frame, and nothing runs while the pointer is still.
function onMove({ clientX: x, clientY: y }: PointerEvent) {
  const dx = last ? x - last.x : 0;
  const dy = last ? y - last.y : 0;
  last = { x, y };
  if (pending) {
    pending = { x, y, dx: pending.dx + dx, dy: pending.dy + dy };
    return;
  }
  pending = { x, y, dx, dy };
  requestAnimationFrame(() => {
    const move = pending;
    pending = null;
    if (move) listeners.forEach((listener) => listener(move));
  });
}

export function onPointer(listener: Listener) {
  if (!listeners.size) window.addEventListener("pointermove", onMove, { passive: true });
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
    if (!listeners.size) {
      window.removeEventListener("pointermove", onMove);
      last = null;
    }
  };
}

let lastScroll = 0;
let watchingScroll = false;
/** Milliseconds since the page last moved, so heavier work can wait until it is still. */
export function stillFor() {
  if (!watchingScroll) {
    watchingScroll = true;
    window.addEventListener("scroll", () => (lastScroll = performance.now()), { passive: true });
  }
  return performance.now() - lastScroll;
}

let catchClump: ((clump: Clump) => void) | null = null;
export const setClumpCatcher = (catcher: typeof catchClump) => {
  catchClump = catcher;
};
/** Hands snow that was brushed off a heading to the falling-snow canvas. */
export const dropClump = (clump: Clump) => catchClump?.(clump);
