import { onFrame } from './frameloop';

const GLYPHS = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ0123456789#%&@$/\\<>[]{}=+*';

export interface DecodeOptions {
  /** Total duration in ms. */
  duration?: number;
  delay?: number;
  glyphs?: string;
}

/**
 * Text decode ("scramble → resolve") effect. Characters resolve left to right while the
 * unresolved tail cycles through random glyphs. Whitespace is preserved so layout stays stable.
 */
export function decodeText(target: string, onUpdate: (s: string) => void, { duration = 900, delay = 0, glyphs = GLYPHS }: DecodeOptions = {}) {
  let elapsed = -delay / 1000;
  let lastSwap = 0;
  let noise = '';
  const off = onFrame((dt, now) => {
    elapsed += dt;
    if (elapsed < 0) return true;
    const p = Math.min(1, (elapsed * 1000) / duration);
    const resolved = Math.floor(p * target.length);
    if (now - lastSwap > 45 || !noise) {
      lastSwap = now;
      noise = Array.from(target, (c) => (c.trim() ? glyphs[(Math.random() * glyphs.length) | 0] : c)).join('');
    }
    onUpdate(target.slice(0, resolved) + noise.slice(resolved));
    if (p >= 1) {
      onUpdate(target);
      return false;
    }
    return true;
  });
  return { stop: () => { off(); onUpdate(target); } };
}
