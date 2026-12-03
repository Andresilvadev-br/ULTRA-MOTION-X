import { createContext, ReactNode, useContext, useEffect, useMemo, useState } from 'react';
import { detectQuality, downgrade, measureFps, prefersReducedMotion, Quality } from '../core/quality';

export type QualitySetting = Quality | 'auto';

interface MotionContextValue {
  /** Effective quality tier. */
  quality: Quality;
  /** True when the user asked the OS for reduced motion. */
  reducedMotion: boolean;
}

const MotionContext = createContext<MotionContextValue>({ quality: 'medium', reducedMotion: false });

/**
 * Provides adaptive quality to the tree and mirrors it on <html data-umx-quality="…">
 * plus data-umx-reduced so CSS can scale effects down without JS.
 */
export function MotionProvider({ children, setting = 'auto' }: { children: ReactNode; setting?: QualitySetting }) {
  const [auto, setAuto] = useState<Quality>(() => detectQuality());
  const [reducedMotion, setReduced] = useState(() => prefersReducedMotion());

  useEffect(() => {
    const mq = window.matchMedia?.('(prefers-reduced-motion: reduce)');
    const on = () => setReduced(mq.matches);
    mq?.addEventListener?.('change', on);
    return () => mq?.removeEventListener?.('change', on);
  }, []);

  useEffect(() => {
    if (setting !== 'auto') return;
    let cancelled = false;
    // Measure after first paint settles; downgrade once or twice if the device struggles.
    const t = setTimeout(async () => {
      let fps = await measureFps();
      if (cancelled) return;
      if (fps < 45) {
        setAuto((q) => downgrade(q));
        fps = await measureFps();
        if (!cancelled && fps < 30) setAuto('low');
      }
    }, 2500);
    return () => {
      cancelled = true;
      clearTimeout(t);
    };
  }, [setting]);

  const quality = setting === 'auto' ? auto : setting;
  useEffect(() => {
    document.documentElement.dataset.umxQuality = quality;
    document.documentElement.dataset.umxReduced = String(reducedMotion);
  }, [quality, reducedMotion]);

  const value = useMemo(() => ({ quality, reducedMotion }), [quality, reducedMotion]);
  return <MotionContext.Provider value={value}>{children}</MotionContext.Provider>;
}

export const useMotion = () => useContext(MotionContext);
/** Whether rich effects (particles, 3D tilt, holo) should run. */
export const useRichMotion = () => {
  const { quality, reducedMotion } = useMotion();
  return quality !== 'low' && !reducedMotion;
};
