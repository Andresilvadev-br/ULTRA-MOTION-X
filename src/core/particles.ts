import { onFrame } from './frameloop';

export interface ParticleFieldOptions {
  count: number;
  colors: string[];
  /** Base speed in px/s. */
  speed?: number;
  /** Max particle radius in CSS px. */
  size?: number;
  /** Shape of particles. */
  shape?: 'dot' | 'shard';
  /** 0..1 — how strongly particles drift upward. */
  lift?: number;
}

interface P {
  x: number; y: number; vx: number; vy: number; r: number; a: number; c: string; rot: number; vr: number; life: number;
}

/**
 * Lightweight canvas particle field. Runs on the shared frame loop, respects devicePixelRatio
 * (capped at 2) and stops drawing while the canvas is off-screen.
 */
export function createParticleField(canvas: HTMLCanvasElement, opts: ParticleFieldOptions) {
  const ctx = canvas.getContext('2d');
  if (!ctx) return { destroy() {}, burst() {} };
  const { speed = 18, size = 2.2, shape = 'dot', lift = 0.6 } = opts;
  let w = 0, h = 0, dpr = 1, visible = true;
  const ps: P[] = [];

  const spawn = (p?: P, x?: number, y?: number, burst = false): P => {
    const angle = burst ? Math.random() * Math.PI * 2 : -Math.PI / 2 + (Math.random() - 0.5) * 1.6;
    const v = (burst ? 4 + Math.random() * 6 : 0.3 + Math.random()) * speed;
    const n: P = p ?? ({} as P);
    n.x = x ?? Math.random() * w;
    n.y = y ?? Math.random() * h;
    n.vx = Math.cos(angle) * v * (burst ? 1 : 1 - lift);
    n.vy = Math.sin(angle) * v;
    n.r = (0.4 + Math.random()) * size;
    n.a = 0;
    n.c = opts.colors[(Math.random() * opts.colors.length) | 0];
    n.rot = Math.random() * Math.PI;
    n.vr = (Math.random() - 0.5) * 2;
    n.life = burst ? 1 : 0.6 + Math.random() * 0.4;
    return n;
  };

  const resize = () => {
    const rect = canvas.getBoundingClientRect();
    dpr = Math.min(2, window.devicePixelRatio || 1);
    w = rect.width;
    h = rect.height;
    canvas.width = Math.max(1, Math.round(w * dpr));
    canvas.height = Math.max(1, Math.round(h * dpr));
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  };
  resize();
  for (let i = 0; i < opts.count; i++) ps.push(spawn());

  const ro = typeof ResizeObserver !== 'undefined' ? new ResizeObserver(resize) : null;
  ro?.observe(canvas);
  const io =
    typeof IntersectionObserver !== 'undefined'
      ? new IntersectionObserver(([e]) => {
          visible = e.isIntersecting;
          if (visible) start();
        })
      : null;
  io?.observe(canvas);

  let off: (() => void) | null = null;
  const start = () => {
    if (off) return;
    off = onFrame((dt) => {
      if (!visible) {
        off = null;
        return false;
      }
      ctx.clearRect(0, 0, w, h);
      for (let i = ps.length - 1; i >= 0; i--) {
        const p = ps[i];
        p.x += p.vx * dt;
        p.y += p.vy * dt;
        p.rot += p.vr * dt;
        p.life -= dt * 0.12;
        p.a = Math.min(1, p.a + dt * 1.5) * Math.max(0, Math.min(1, p.life * 2));
        if (p.life <= 0 || p.y < -10 || p.x < -10 || p.x > w + 10 || p.y > h + 10) {
          if (i >= opts.count) {
            ps.splice(i, 1);
            continue;
          }
          spawn(p, Math.random() * w, h + 5);
        }
        ctx.globalAlpha = p.a * 0.9;
        ctx.fillStyle = p.c;
        if (shape === 'shard') {
          ctx.save();
          ctx.translate(p.x, p.y);
          ctx.rotate(p.rot);
          ctx.beginPath();
          ctx.moveTo(0, -p.r * 2);
          ctx.lineTo(p.r, 0);
          ctx.lineTo(0, p.r * 2);
          ctx.lineTo(-p.r, 0);
          ctx.closePath();
          ctx.fill();
          ctx.restore();
        } else {
          ctx.beginPath();
          ctx.arc(p.x, p.y, p.r, 0, Math.PI * 2);
          ctx.fill();
        }
      }
      ctx.globalAlpha = 1;
      return true;
    });
  };
  start();

  return {
    /** Emit a radial burst of extra particles from a point (CSS px, canvas space). */
    burst(x = w / 2, y = h / 2, n = 24) {
      for (let i = 0; i < n; i++) ps.push(spawn(undefined, x, y, true));
      start();
    },
    destroy() {
      off?.();
      ro?.disconnect();
      io?.disconnect();
    },
  };
}
