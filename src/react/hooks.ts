import { RefObject, useEffect, useRef, useState } from 'react';
import { animateSpring, SpringConfig, springPresets } from '../core/spring';
import { tween } from '../core/tween';
import { easeOutExpo } from '../core/easing';
import { onFrame } from '../core/frameloop';
import { decodeText } from '../core/decode';
import { useMotion, useRichMotion } from './MotionProvider';

/** Animated number that counts toward `value` whenever it changes. */
export function useCountUp(value: number, duration = 1100): number {
  const { reducedMotion } = useMotion();
  const [display, setDisplay] = useState(reducedMotion ? value : 0);
  const current = useRef(display);
  useEffect(() => {
    if (reducedMotion) {
      current.current = value;
      setDisplay(value);
      return;
    }
    const c = tween(current.current, value, (v) => {
      current.current = v;
      setDisplay(v);
    }, { duration, easing: easeOutExpo });
    return () => c.stop();
  }, [value, duration, reducedMotion]);
  return display;
}

/** Spring-driven value: returns the animated number. */
export function useSpringValue(target: number, config: SpringConfig = springPresets.smooth): number {
  const [v, setV] = useState(target);
  const cur = useRef(target);
  useEffect(() => {
    const c = animateSpring(cur.current, target, (x) => {
      cur.current = x;
      setV(x);
    }, config);
    return () => c.stop();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [target]);
  return v;
}

export interface TiltOptions {
  /** Max rotation in degrees. */
  max?: number;
  /** Scale while hovered. */
  scale?: number;
  enabled?: boolean;
}

/**
 * 3D tilt that follows the pointer. Writes CSS custom properties on the element
 * (--umx-rx, --umx-ry in deg, --umx-px, --umx-py in 0..1, --umx-hover 0..1)
 * and springs them every frame, so styling stays in CSS and no React re-render happens.
 */
export function useTilt<T extends HTMLElement>(ref: RefObject<T>, { max = 12, scale = 1.02, enabled = true }: TiltOptions = {}) {
  const rich = useRichMotion();
  useEffect(() => {
    const el = ref.current;
    if (!el || !enabled || !rich) return;
    const state = { rx: 0, ry: 0, px: 0.5, py: 0.5, h: 0 };
    const target = { rx: 0, ry: 0, px: 0.5, py: 0.5, h: 0 };
    let off: (() => void) | null = null;
    const run = () => {
      if (off) return;
      off = onFrame((dt) => {
        const k = 1 - Math.pow(0.0008, dt); // frame-rate independent smoothing
        let moving = false;
        (Object.keys(state) as (keyof typeof state)[]).forEach((key) => {
          const d = target[key] - state[key];
          if (Math.abs(d) > 0.0005) moving = true;
          state[key] += d * k;
        });
        el.style.setProperty('--umx-rx', `${state.rx.toFixed(2)}deg`);
        el.style.setProperty('--umx-ry', `${state.ry.toFixed(2)}deg`);
        el.style.setProperty('--umx-px', state.px.toFixed(3));
        el.style.setProperty('--umx-py', state.py.toFixed(3));
        el.style.setProperty('--umx-hover', state.h.toFixed(3));
        el.style.setProperty('--umx-scale', (1 + (scale - 1) * state.h).toFixed(4));
        if (!moving) off = null;
        return moving;
      });
    };
    const move = (e: PointerEvent) => {
      const r = el.getBoundingClientRect();
      const px = (e.clientX - r.left) / r.width;
      const py = (e.clientY - r.top) / r.height;
      target.px = px;
      target.py = py;
      target.ry = (px - 0.5) * 2 * max;
      target.rx = -(py - 0.5) * 2 * max;
      target.h = 1;
      run();
    };
    const leave = () => {
      target.rx = 0;
      target.ry = 0;
      target.px = 0.5;
      target.py = 0.5;
      target.h = 0;
      run();
    };
    el.addEventListener('pointermove', move);
    el.addEventListener('pointerleave', leave);
    return () => {
      el.removeEventListener('pointermove', move);
      el.removeEventListener('pointerleave', leave);
      off?.();
    };
  }, [ref, max, scale, enabled, rich]);
}

export interface SwipeHandlers {
  onSwipeLeft?: () => void;
  onSwipeRight?: () => void;
  onSwipeUp?: () => void;
  onSwipeDown?: () => void;
  /** Minimum distance in px. */
  threshold?: number;
}

/** Pointer-based swipe detection (touch, pen and mouse). */
export function useSwipe<T extends HTMLElement>(ref: RefObject<T>, h: SwipeHandlers) {
  const handlers = useRef(h);
  handlers.current = h;
  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    let sx = 0, sy = 0, st = 0, active = false;
    const down = (e: PointerEvent) => {
      if (e.pointerType === 'mouse' && e.button !== 0) return;
      active = true;
      sx = e.clientX;
      sy = e.clientY;
      st = performance.now();
    };
    const up = (e: PointerEvent) => {
      if (!active) return;
      active = false;
      const dx = e.clientX - sx;
      const dy = e.clientY - sy;
      const dt = performance.now() - st;
      const th = handlers.current.threshold ?? 50;
      const fast = dt < 300 && (Math.abs(dx) > th / 2 || Math.abs(dy) > th / 2);
      if (Math.abs(dx) > Math.abs(dy)) {
        if (dx < -th || (fast && dx < 0)) handlers.current.onSwipeLeft?.();
        else if (dx > th || (fast && dx > 0)) handlers.current.onSwipeRight?.();
      } else {
        if (dy < -th || (fast && dy < 0)) handlers.current.onSwipeUp?.();
        else if (dy > th || (fast && dy > 0)) handlers.current.onSwipeDown?.();
      }
    };
    const cancel = () => (active = false);
    el.addEventListener('pointerdown', down);
    el.addEventListener('pointerup', up);
    el.addEventListener('pointercancel', cancel);
    return () => {
      el.removeEventListener('pointerdown', down);
      el.removeEventListener('pointerup', up);
      el.removeEventListener('pointercancel', cancel);
    };
  }, [ref]);
}

/** True once the element has entered the viewport (with optional rootMargin). */
export function useInView<T extends Element>(ref: RefObject<T>, rootMargin = '0px', once = true): boolean {
  const [inView, setInView] = useState(false);
  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    if (typeof IntersectionObserver === 'undefined') {
      setInView(true);
      return;
    }
    const io = new IntersectionObserver(
      ([e]) => {
        if (e.isIntersecting) {
          setInView(true);
          if (once) io.disconnect();
        } else if (!once) setInView(false);
      },
      { rootMargin },
    );
    io.observe(el);
    return () => io.disconnect();
  }, [ref, rootMargin, once]);
  return inView;
}

/** Magnetic pull toward the pointer (buttons, CTAs). */
export function useMagnetic<T extends HTMLElement>(ref: RefObject<T>, strength = 0.25) {
  const rich = useRichMotion();
  useEffect(() => {
    const el = ref.current;
    if (!el || !rich) return;
    const move = (e: PointerEvent) => {
      const r = el.getBoundingClientRect();
      const x = (e.clientX - r.left - r.width / 2) * strength;
      const y = (e.clientY - r.top - r.height / 2) * strength;
      el.style.transform = `translate3d(${x}px, ${y}px, 0)`;
    };
    const leave = () => {
      el.style.transition = 'transform .5s cubic-bezier(.16,1,.3,1)';
      el.style.transform = '';
      setTimeout(() => (el.style.transition = ''), 500);
    };
    el.addEventListener('pointermove', move);
    el.addEventListener('pointerleave', leave);
    return () => {
      el.removeEventListener('pointermove', move);
      el.removeEventListener('pointerleave', leave);
    };
  }, [ref, strength, rich]);
}

/** Decodes `text` with a scramble effect whenever it changes (or when `trigger` changes). */
export function useDecode(text: string, { duration = 900, delay = 0, enabled = true }: { duration?: number; delay?: number; enabled?: boolean } = {}): string {
  const { reducedMotion } = useMotion();
  const [out, setOut] = useState(text);
  useEffect(() => {
    if (!enabled || reducedMotion) {
      setOut(text);
      return;
    }
    const c = decodeText(text, setOut, { duration, delay });
    return () => c.stop();
  }, [text, duration, delay, enabled, reducedMotion]);
  return out;
}
