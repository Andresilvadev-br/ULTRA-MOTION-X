/**
 * Ultra Motion X — adaptive quality.
 * Picks a rendering tier from device hints and then watches real frame times:
 * if the device cannot hold the frame budget, the tier is downgraded at runtime.
 */
export type Quality = 'low' | 'medium' | 'high';

interface NavigatorHints extends Navigator {
  deviceMemory?: number;
  connection?: { saveData?: boolean; effectiveType?: string };
}

export function prefersReducedMotion(): boolean {
  return typeof window !== 'undefined' && !!window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;
}

export function detectQuality(): Quality {
  if (typeof navigator === 'undefined') return 'medium';
  const nav = navigator as NavigatorHints;
  const cores = nav.hardwareConcurrency ?? 4;
  const mem = nav.deviceMemory ?? 4;
  const saveData = !!nav.connection?.saveData;
  const slowNet = /2g/.test(nav.connection?.effectiveType ?? '');
  if (saveData || slowNet || cores <= 2 || mem <= 2) return 'low';
  if (cores <= 4 || mem <= 4) return 'medium';
  return 'high';
}

/**
 * Samples frame durations for `sampleMs` and reports the average FPS.
 * Used to downgrade quality on devices that underperform their hints.
 */
export function measureFps(sampleMs = 1500): Promise<number> {
  return new Promise((resolve) => {
    if (typeof requestAnimationFrame === 'undefined') return resolve(60);
    let frames = 0;
    const start = performance.now();
    const loop = (now: number) => {
      frames++;
      if (now - start < sampleMs) requestAnimationFrame(loop);
      else resolve((frames * 1000) / (now - start));
    };
    requestAnimationFrame(loop);
  });
}

export function downgrade(q: Quality): Quality {
  return q === 'high' ? 'medium' : 'low';
}
