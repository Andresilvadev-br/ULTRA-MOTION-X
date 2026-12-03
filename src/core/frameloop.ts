/**
 * Ultra Motion X — frame loop.
 * A single requestAnimationFrame loop shared by every animation, so N animations
 * cost one rAF callback. The loop sleeps when there is nothing to animate and
 * pauses while the document is hidden.
 */
export type FrameCallback = (dt: number, now: number) => boolean | void;

const callbacks = new Set<FrameCallback>();
let rafId = 0;
let last = 0;

const hasWindow = typeof window !== 'undefined';

function tick(now: number) {
  // Clamp dt so a background tab or a long task does not make springs explode.
  const dt = Math.min(64, last ? now - last : 16.67) / 1000;
  last = now;
  for (const cb of Array.from(callbacks)) {
    if (cb(dt, now) === false) callbacks.delete(cb);
  }
  rafId = callbacks.size ? requestAnimationFrame(tick) : 0;
  if (!rafId) last = 0;
}

/** Register a per-frame callback. Return `false` from it to stop. Returns an unsubscribe function. */
export function onFrame(cb: FrameCallback): () => void {
  callbacks.add(cb);
  if (hasWindow && !rafId) {
    last = 0;
    rafId = requestAnimationFrame(tick);
  }
  return () => {
    callbacks.delete(cb);
  };
}

/** Run once on the next frame (batched with all other animations). */
export function nextFrame(fn: () => void): void {
  onFrame(() => {
    fn();
    return false;
  });
}

if (hasWindow && typeof document !== 'undefined') {
  document.addEventListener('visibilitychange', () => {
    if (document.hidden && rafId) {
      cancelAnimationFrame(rafId);
      rafId = 0;
      last = 0;
    } else if (!document.hidden && callbacks.size && !rafId) {
      rafId = requestAnimationFrame(tick);
    }
  });
}
