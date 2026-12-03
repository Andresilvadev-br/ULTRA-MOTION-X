import { onFrame } from './frameloop';

export interface SpringConfig {
  stiffness?: number;
  damping?: number;
  mass?: number;
  /** Distance under which the spring is considered at rest. */
  precision?: number;
}

export const springPresets = {
  snappy: { stiffness: 420, damping: 34, mass: 1 },
  smooth: { stiffness: 170, damping: 26, mass: 1 },
  gentle: { stiffness: 90, damping: 20, mass: 1 },
  bouncy: { stiffness: 300, damping: 14, mass: 1 },
} satisfies Record<string, SpringConfig>;

/**
 * Damped harmonic oscillator integrated with semi-implicit Euler in fixed sub-steps,
 * which stays stable for the stiffness range used by UI motion.
 */
export class Spring {
  value: number;
  velocity = 0;
  target: number;
  private cfg: Required<SpringConfig>;

  constructor(initial: number, config: SpringConfig = springPresets.smooth) {
    this.value = initial;
    this.target = initial;
    this.cfg = { stiffness: 170, damping: 26, mass: 1, precision: 0.001, ...config };
  }

  configure(config: SpringConfig) {
    this.cfg = { ...this.cfg, ...config };
  }

  /** Advance by dt seconds. Returns true while moving. */
  step(dt: number): boolean {
    const { stiffness, damping, mass, precision } = this.cfg;
    const steps = Math.max(1, Math.ceil(dt / (1 / 240)));
    const h = dt / steps;
    for (let i = 0; i < steps; i++) {
      const force = -stiffness * (this.value - this.target) - damping * this.velocity;
      this.velocity += (force / mass) * h;
      this.value += this.velocity * h;
    }
    const resting = Math.abs(this.velocity) < precision * 10 && Math.abs(this.value - this.target) < precision;
    if (resting) {
      this.value = this.target;
      this.velocity = 0;
    }
    return !resting;
  }
}

export interface AnimationControls {
  stop(): void;
  /** Resolves when the animation settles or is stopped. */
  finished: Promise<void>;
}

/** Animate a number with a spring. */
export function animateSpring(
  from: number,
  to: number,
  onUpdate: (v: number) => void,
  config?: SpringConfig,
): AnimationControls {
  const s = new Spring(from, config);
  s.target = to;
  let resolve!: () => void;
  const finished = new Promise<void>((r) => (resolve = r));
  const off = onFrame((dt) => {
    const moving = s.step(dt);
    onUpdate(s.value);
    if (!moving) resolve();
    return moving;
  });
  return {
    stop() {
      off();
      resolve();
    },
    finished,
  };
}
