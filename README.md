# ULTRA-MOTION-X

A small, dependency-free motion engine for the web. All animations share one `requestAnimationFrame` loop, motion is physically based (springs plus time-based tweens), effects scale to the device with **adaptive quality**, and optional **React bindings** provide tilt, swipe, count-up, reveal, decode and particle effects.

It powers the motion in [RADIANITA](https://github.com/Andresilvadev-br/radianita).

- **One frame loop.** Every animation, spring and particle field runs from a single shared rAF. The loop sleeps when nothing is animating, and `dt` is clamped so a background tab can't make springs jump.
- **Adaptive quality.** `detectQuality()` reads CPU cores, device memory, `saveData` and connection type; `MotionProvider` then samples real FPS and steps down a tier when the device struggles. The result is mirrored on `<html data-umx-quality="low|medium|high">` and `data-umx-reduced`, so CSS can scale effects without JS.
- **Accessible by default.** Honors `prefers-reduced-motion`: count-ups and decodes resolve immediately, and tilt, magnetic and particles turn off.
- **Cheap to render.** Effects write CSS variables or `transform` and `opacity` only, so React doesn't re-render per frame. Particles stop drawing while their canvas is off-screen and cap DPR at 2.

## Install

```bash
npm i github:Andresilvadev-br/ULTRA-MOTION-X
npm run build   # inside the package, if your tooling doesn't compile TS sources
```

Or vendor `src/` into your project and alias it (this is what RADIANITA does; see its `packages/ultra-motion-x/SYNC.md`).

```ts
import { MotionProvider, useTilt, tween } from 'ultra-motion-x';
import 'ultra-motion-x/styles.css'; // keyframes for Reveal / Glitch
```

## Core (framework-agnostic)

| Export | Description |
| --- | --- |
| `onFrame(cb)` | Subscribe to the shared loop. `cb(dt, now)` gets `dt` in seconds; return `false` to unsubscribe. Returns an unsubscribe function. |
| `nextFrame(fn)` | Run once on the next frame. |
| `Spring` / `springPresets` | Semi-implicit Euler spring (`stiffness`, `damping`, `mass`, `precision`). Presets: `snappy`, `smooth`, `gentle`, `bouncy`. |
| `animateSpring(from, to, onUpdate, config?)` | Returns `{ stop(), finished }`. |
| `tween(from, to, onUpdate, { duration, delay, easing })` | Time-based interpolation. Returns `{ stop(), finished }`. |
| Easings | `linear`, `easeOutCubic`, `easeInOutCubic`, `easeOutExpo`, `easeInOutExpo`, `easeOutBack`, `bezier(x1,y1,x2,y2)`, `tactical` (the default). |
| `mix`, `clamp` | Numeric helpers. |
| `detectQuality()`, `measureFps(ms)`, `downgrade(q)`, `prefersReducedMotion()` | Adaptive quality primitives. |
| `createParticleField(canvas, { count, colors, speed, size, shape: 'dot' \| 'shard', lift })` | Canvas particles on the shared loop. Returns `{ burst(x?, y?, n?), destroy() }`. |
| `decodeText(target, onUpdate, { duration, delay, glyphs })` | "Decrypting" text effect: characters lock in left to right. Returns a cancel function. |

```ts
import { tween, easeOutExpo } from 'ultra-motion-x';

const anim = tween(0, 1775, (v) => (el.textContent = Math.round(v).toString()), {
  duration: 1200,
  easing: easeOutExpo,
});
await anim.finished;
```

## React bindings

| Export | Description |
| --- | --- |
| `<MotionProvider setting="auto" \| "low" \| "medium" \| "high">` | Provides `{ quality, reducedMotion }` and writes the `data-umx-*` attributes. |
| `useMotion()` / `useRichMotion()` | Read the context. `useRichMotion()` is `true` when quality isn't `low` and reduced motion is off. |
| `useTilt(ref, { max, scale, enabled })` | Pointer 3D tilt with springs. Writes `--umx-rx`, `--umx-ry`, `--umx-px`, `--umx-py`, `--umx-hover` and `--umx-scale` on the element (use them for holo and glare). |
| `useSwipe(ref, { onSwipeLeft, onSwipeRight, onSwipeUp, onSwipeDown, threshold })` | Pointer-based swipe for touch, pen and mouse. |
| `useCountUp(value, duration)` | Animated number that re-animates from the current value whenever `value` changes. |
| `useSpringValue(target, config)` | Number that follows `target` with a spring. |
| `useInView(ref, rootMargin, once)` | IntersectionObserver boolean. |
| `useMagnetic(ref, strength)` | Element drifts toward the pointer. |
| `useDecode(text, { duration, delay, enabled })` | Hook version of `decodeText`. |
| `<Reveal variant="rise" \| "fade" \| "slash" \| "scale" delay>` | Enter animation when the element scrolls into view. |
| `<Presence show exitMs>` | Keeps children mounted during the exit animation (`data-umx-state="enter" \| "exit"`). |
| `<Particles count colors burstKey shape … />` | Canvas particle layer. Changing `burstKey` fires a burst. Count is halved below `high`; not rendered on `low` or with reduced motion. |
| `<DecodeText text duration delay as>` | Decoding text with an accessible label (screen readers get the final text). |
| `<Glitch trigger as>` | Short clip/RGB-split glitch on mount and whenever `trigger` changes (skipped on `low` or reduced motion). |

```tsx
function Card() {
  const ref = useRef<HTMLDivElement>(null);
  useTilt(ref, { max: 10 });
  const vp = useCountUp(1775);
  return (
    <div ref={ref} className="card" style={{ transform: 'rotateX(var(--umx-rx)) rotateY(var(--umx-ry))' }}>
      <DecodeText text="TOTAL" /> {Math.round(vp)} VP
    </div>
  );
}
```

## Build

```bash
npm install --no-save typescript @types/react react
npm run build   # tsc → dist/
```

## License

MIT
