import { onFrame } from './frameloop';
import { Easing, tactical } from './easing';
import type { AnimationControls } from './spring';

export interface TweenOptions {
  duration?: number; // ms
  delay?: number; // ms
  easing?: Easing;
}

/** Time-based interpolation between two numbers. */
export function tween(
  from: number,
  to: number,
  onUpdate: (v: number) => void,
  { duration = 600, delay = 0, easing = tactical }: TweenOptions = {},
): AnimationControls {
  let elapsed = -delay / 1000;
  let resolve!: () => void;
  const finished = new Promise<void>((r) => (resolve = r));
  if (duration <= 0) {
    onUpdate(to);
    resolve();
    return { stop() {}, finished };
  }
  const off = onFrame((dt) => {
    elapsed += dt;
    if (elapsed < 0) return true;
    const t = Math.min(1, (elapsed * 1000) / duration);
    onUpdate(from + (to - from) * easing(t));
    if (t >= 1) {
      resolve();
      return false;
    }
    return true;
  });
  return {
    stop() {
      off();
      resolve();
    },
    finished,
  };
}

/** Linear interpolation helper. */
export const mix = (a: number, b: number, t: number) => a + (b - a) * t;
export const clamp = (v: number, min: number, max: number) => Math.min(max, Math.max(min, v));
