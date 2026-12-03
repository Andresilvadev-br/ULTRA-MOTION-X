import { CSSProperties, ElementType, ReactNode, useEffect, useRef, useState } from 'react';
import { createParticleField, ParticleFieldOptions } from '../core/particles';
import { useDecode, useInView } from './hooks';
import { useMotion, useRichMotion } from './MotionProvider';

export interface RevealProps {
  children: ReactNode;
  as?: ElementType;
  /** Delay in ms (use for stagger). */
  delay?: number;
  /** Variant of the entrance. */
  variant?: 'rise' | 'fade' | 'slash' | 'scale';
  className?: string;
  style?: CSSProperties;
}

/**
 * Entrance animation triggered when the element scrolls into view.
 * Pure CSS transitions driven by a data attribute; zero JS per frame.
 */
export function Reveal({ children, as: Tag = 'div', delay = 0, variant = 'rise', className = '', style }: RevealProps) {
  const ref = useRef<HTMLElement>(null);
  const seen = useInView(ref, '0px 0px -8% 0px');
  const { reducedMotion } = useMotion();
  return (
    <Tag
      ref={ref}
      className={`umx-reveal umx-${variant} ${className}`}
      data-umx-in={seen || reducedMotion ? 'true' : 'false'}
      style={{ ...style, transitionDelay: `${delay}ms` }}
    >
      {children}
    </Tag>
  );
}

/** Keeps a child mounted during its exit animation. */
export function Presence({ show, children, exitMs = 280 }: { show: boolean; children: ReactNode; exitMs?: number }) {
  const [mounted, setMounted] = useState(show);
  const [state, setState] = useState<'enter' | 'exit'>(show ? 'enter' : 'exit');
  useEffect(() => {
    if (show) {
      setMounted(true);
      requestAnimationFrame(() => setState('enter'));
    } else {
      setState('exit');
      const t = setTimeout(() => setMounted(false), exitMs);
      return () => clearTimeout(t);
    }
  }, [show, exitMs]);
  if (!mounted) return null;
  return <div className="umx-presence" data-umx-state={state} style={{ display: 'contents' }}>{children}</div>;
}

export interface ParticlesProps extends Partial<ParticleFieldOptions> {
  className?: string;
  /** Changing this value fires a burst from the center. */
  burstKey?: unknown;
}

/** Canvas particle layer that scales with the adaptive quality tier. */
export function Particles({ className = '', burstKey, count = 40, colors = ['#FF4655', '#ECE8E1'], ...rest }: ParticlesProps) {
  const ref = useRef<HTMLCanvasElement>(null);
  const field = useRef<ReturnType<typeof createParticleField> | null>(null);
  const rich = useRichMotion();
  const { quality } = useMotion();
  const effective = quality === 'high' ? count : Math.round(count * 0.5);
  useEffect(() => {
    if (!rich || !ref.current) return;
    field.current = createParticleField(ref.current, { count: effective, colors, ...rest });
    return () => field.current?.destroy();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [rich, effective, colors.join()]);
  useEffect(() => {
    if (burstKey !== undefined) field.current?.burst();
  }, [burstKey]);
  if (!rich) return null;
  return <canvas ref={ref} className={`umx-particles ${className}`} aria-hidden="true" />;
}

/** Inline text that decodes in when it enters the viewport (and whenever its content changes). */
export function DecodeText({ text, duration = 900, delay = 0, className = '', as: Tag = 'span' }: { text: string; duration?: number; delay?: number; className?: string; as?: ElementType }) {
  const ref = useRef<HTMLElement>(null);
  const seen = useInView(ref);
  const out = useDecode(seen ? text : text.replace(/\S/g, ' '), { duration, delay, enabled: seen });
  return <Tag ref={ref} className={`umx-decode ${className}`} aria-label={text}><span aria-hidden="true">{out}</span></Tag>;
}

/** Fires a short CSS glitch (data-umx-glitch attribute) on mount and whenever `trigger` changes. */
export function Glitch({ children, trigger, className = '', as: Tag = 'div' }: { children: ReactNode; trigger?: unknown; className?: string; as?: ElementType }) {
  const ref = useRef<HTMLElement>(null);
  const rich = useRichMotion();
  useEffect(() => {
    const el = ref.current;
    if (!el || !rich) return;
    el.dataset.umxGlitch = 'on';
    const t = setTimeout(() => (el.dataset.umxGlitch = 'off'), 420);
    return () => clearTimeout(t);
  }, [trigger, rich]);
  return <Tag ref={ref} className={`umx-glitch ${className}`}>{children}</Tag>;
}
