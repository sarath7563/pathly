import { useEffect, useRef, useState, type CSSProperties, type ReactNode } from 'react';
import { animate, motion, useInView, useMotionValue, useMotionValueEvent, useReducedMotion } from 'framer-motion';

export const pathlyEase = [0.22, 1, 0.36, 1] as const;

export type RevealDirection = 'up' | 'down' | 'left' | 'right' | 'none';

export function Reveal({
  children,
  className,
  delay = 0,
  x = 0,
  y = 22,
  once = true,
  amount = 0.18
}: {
  children: ReactNode;
  className?: string;
  delay?: number;
  x?: number;
  y?: number;
  once?: boolean;
  amount?: number;
}) {
  const reduceMotion = useReducedMotion();
  if (reduceMotion) return <div className={className}>{children}</div>;
  return (
    <motion.div
      className={className}
      initial={{ opacity: 0, x, y }}
      whileInView={{ opacity: 1, x: 0, y: 0 }}
      viewport={{ once, amount, margin: '0px 0px -40px 0px' }}
      transition={{ duration: 0.7, delay, ease: pathlyEase }}
    >
      {children}
    </motion.div>
  );
}

export function RevealSection({
  children,
  className,
  direction = 'up',
  delay = 0,
  duration = 0.7,
  amount = 0.16,
  once = true
}: {
  children: ReactNode;
  className?: string;
  direction?: RevealDirection;
  delay?: number;
  duration?: number;
  amount?: number;
  once?: boolean;
}) {
  const reduceMotion = useReducedMotion();
  if (reduceMotion) return <section className={className}>{children}</section>;

  const offset = {
    up: { x: 0, y: 28 },
    down: { x: 0, y: -28 },
    left: { x: 34, y: 0 },
    right: { x: -34, y: 0 },
    none: { x: 0, y: 0 }
  }[direction];

  return (
    <motion.section
      className={className}
      initial={{ opacity: 0, ...offset }}
      whileInView={{ opacity: 1, x: 0, y: 0 }}
      viewport={{ once, amount, margin: '0px 0px -40px 0px' }}
      transition={{ duration, delay, ease: pathlyEase }}
    >
      {children}
    </motion.section>
  );
}

export function Stagger({
  children,
  className,
  delay = 0.08,
  y = 18
}: {
  children: ReactNode;
  className?: string;
  delay?: number;
  y?: number;
}) {
  const reduceMotion = useReducedMotion();
  if (reduceMotion) return <div className={className}>{children}</div>;
  return (
    <motion.div
      className={className}
      initial="hidden"
      whileInView="show"
      viewport={{ once: true, amount: 0.12 }}
      variants={{
        hidden: {},
        show: { transition: { staggerChildren: delay } }
      }}
    >
      {Array.isArray(children)
        ? children.map((child, index) => (
            <motion.div
              key={index}
              variants={{
                hidden: { opacity: 0, y },
                show: { opacity: 1, y: 0, transition: { duration: 0.55, ease: pathlyEase } }
              }}
            >
              {child}
            </motion.div>
          ))
        : children}
    </motion.div>
  );
}

export function StaggerContainer({
  children,
  className,
  delay = 0.08,
  y = 16
}: {
  children: ReactNode;
  className?: string;
  delay?: number;
  y?: number;
}) {
  return <Stagger className={className} delay={delay} y={y}>{children}</Stagger>;
}

export function AnimatedCard({
  children,
  className,
  delay = 0
}: {
  children: ReactNode;
  className?: string;
  delay?: number;
}) {
  const reduceMotion = useReducedMotion();
  if (reduceMotion) return <div className={className}>{children}</div>;
  return (
    <motion.div
      className={className}
      initial={{ opacity: 0, y: 16, scale: 0.98 }}
      whileInView={{ opacity: 1, y: 0, scale: 1 }}
      viewport={{ once: true, amount: 0.14 }}
      whileHover={{ y: -5, transition: { duration: 0.22, ease: pathlyEase } }}
      transition={{ duration: 0.5, delay, ease: pathlyEase }}
    >
      {children}
    </motion.div>
  );
}

export function FloatingElement({
  children,
  className,
  duration = 5,
  amplitude = 7,
  delay = 0
}: {
  children: ReactNode;
  className?: string;
  duration?: number;
  amplitude?: number;
  delay?: number;
}) {
  const reduceMotion = useReducedMotion();
  if (reduceMotion) return <div className={className}>{children}</div>;
  return (
    <motion.div
      className={className}
      animate={{ y: [0, -amplitude, 0] }}
      transition={{
        duration,
        delay,
        repeat: Infinity,
        repeatType: 'reverse',
        ease: 'easeInOut'
      }}
    >
      {children}
    </motion.div>
  );
}

export function WordReveal({ text, delay = 0, className }: { text: string; delay?: number; className?: string }) {
  const reduceMotion = useReducedMotion();
  const words = text.split(' ');
  if (reduceMotion) return <span className={className}>{text}</span>;
  return (
    <span className={className}>
      {words.map((word, index) => (
        <motion.span
          className="word-reveal"
          key={`${word}-${index}`}
          initial={{ opacity: 0, y: 18, filter: 'blur(6px)' }}
          animate={{ opacity: 1, y: 0, filter: 'blur(0px)' }}
          transition={{ duration: 0.55, delay: delay + index * 0.07, ease: pathlyEase }}
        >
          {word}{' '}
        </motion.span>
      ))}
    </span>
  );
}

export function AnimatedCounter({ value }: { value: string | number }) {
  const reduceMotion = useReducedMotion();
  const ref = useRef<HTMLSpanElement>(null);
  const inView = useInView(ref, { once: true, amount: 0.4 });
  const raw = String(value);
  const match = raw.match(/^(-?\d+(?:\.\d+)?)(.*)$/);
  const target = match ? Number(match[1]) : NaN;
  const suffix = match?.[2] ?? '';
  const [display, setDisplay] = useState(reduceMotion || Number.isNaN(target) ? raw : `0${suffix}`);

  useEffect(() => {
    if (reduceMotion || Number.isNaN(target) || !inView) {
      setDisplay(raw);
      return;
    }
    const controls = animate(0, target, {
      duration: 1,
      ease: pathlyEase,
      onUpdate: (latest) => {
        const rounded = Number.isInteger(target) ? Math.round(latest) : Number(latest.toFixed(1));
        setDisplay(`${rounded}${suffix}`);
      }
    });
    return () => controls.stop();
  }, [inView, raw, reduceMotion, suffix, target]);

  return <span ref={ref}>{display}</span>;
}

export function AnimatedProgress({ value }: { value: number }) {
  const reduceMotion = useReducedMotion();
  const safe = Math.min(100, Math.max(0, value));
  return (
    <div className="progress-track" role="progressbar" aria-valuenow={safe} aria-valuemin={0} aria-valuemax={100} aria-label={`${safe}% complete`}>
      <motion.i
        initial={reduceMotion ? false : { width: 0 }}
        whileInView={{ width: `${safe}%` }}
        viewport={{ once: true, amount: 0.4 }}
        transition={{ duration: 1, ease: pathlyEase }}
        style={reduceMotion ? { width: `${safe}%` } : undefined}
      />
    </div>
  );
}

export function PageTransition({
  children,
  pageKey,
  className
}: {
  children: ReactNode;
  pageKey: string;
  className?: string;
}) {
  const reduceMotion = useReducedMotion();
  if (reduceMotion) return <div className={className}>{children}</div>;
  return (
    <motion.div
      key={pageKey}
      className={className}
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
      exit={{ opacity: 0 }}
      transition={{ duration: 0.15, ease: 'easeOut' }}
    >
      {children}
    </motion.div>
  );
}

export function DrawnPath({
  d,
  viewBox,
  className,
  duration = 2.2,
  delay = 0.15,
  stroke = '#9b7bff',
  continuousTravel = true
}: {
  d: string;
  viewBox: string;
  className?: string;
  duration?: number;
  delay?: number;
  stroke?: string;
  continuousTravel?: boolean;
}) {
  const reduceMotion = useReducedMotion();
  const wrap = useRef<SVGSVGElement>(null);
  const pathRef = useRef<SVGPathElement>(null);
  const inView = useInView(wrap, { once: true, amount: 0.3 });
  const progress = useMotionValue(reduceMotion ? 1 : 0);
  const headX = useMotionValue(0);
  const headY = useMotionValue(0);
  const [drawn, setDrawn] = useState(false);

  useEffect(() => {
    if (reduceMotion || !inView) return;
    const controls = animate(progress, 1, {
      duration,
      delay,
      ease: pathlyEase,
      onComplete: () => setDrawn(true)
    });
    return () => controls.stop();
  }, [delay, duration, inView, progress, reduceMotion]);

  useMotionValueEvent(progress, 'change', (value) => {
    const path = pathRef.current;
    if (!path || typeof path.getTotalLength !== 'function') return;
    try {
      const length = path.getTotalLength();
      const point = path.getPointAtLength(Math.max(0, Math.min(1, value)) * length);
      headX.set(point.x);
      headY.set(point.y);
    } catch {
      // Ignore if element is momentarily unmounted
    }
  });

  return (
    <svg ref={wrap} className={className} viewBox={viewBox} preserveAspectRatio="none" aria-hidden="true">
      <path d={d} className="drawn-path-base" />
      <motion.path ref={pathRef} d={d} className="drawn-path-fill" style={{ pathLength: progress, stroke }} />
      <motion.circle
        className={`drawn-path-head ${drawn && continuousTravel ? 'path-head-pulse' : ''}`}
        r="5.5"
        cx={headX}
        cy={headY}
      />
    </svg>
  );
}

export function AmbientParticles({ count = 18 }: { count?: number }) {
  const reduceMotion = useReducedMotion();
  if (reduceMotion) return null;
  return (
    <div className="ambient-particles" aria-hidden="true">
      {Array.from({ length: count }, (_, index) => (
        <span key={index} className={`ambient-particle particle-${index % 6}`} style={{ '--i': index } as CSSProperties} />
      ))}
    </div>
  );
}

export function IntroSplash({ onDone }: { onDone: () => void }) {
  const reduceMotion = useReducedMotion();
  useEffect(() => {
    const timer = window.setTimeout(onDone, reduceMotion ? 40 : 350);
    return () => window.clearTimeout(timer);
  }, [onDone, reduceMotion]);
  if (reduceMotion) return null;
  return (
    <motion.div
      className="intro-splash"
      initial={{ opacity: 1 }}
      exit={{ opacity: 0 }}
      transition={{ duration: 0.5, ease: pathlyEase }}
    >
      <motion.div
        className="intro-mark"
        initial={{ scale: 0.86, opacity: 0, y: 8 }}
        animate={{ scale: 1, opacity: 1, y: 0 }}
        transition={{ duration: 0.6, ease: pathlyEase }}
      >
        <img src="/assets/pathly-logo.png" alt="PATHLY" />
      </motion.div>
      <motion.div
        className="intro-glow"
        initial={{ opacity: 0, scale: 0.7 }}
        animate={{ opacity: 0.8, scale: 1.2 }}
        transition={{ duration: 0.8, ease: 'easeOut' }}
      />
    </motion.div>
  );
}

export function FadeSwap({ id, children, className }: { id: string; children: ReactNode; className?: string }) {
  const reduceMotion = useReducedMotion();
  if (reduceMotion) return <div className={className}>{children}</div>;
  return (
    <motion.div
      key={id}
      className={className}
      initial={{ opacity: 0, y: 10 }}
      animate={{ opacity: 1, y: 0 }}
      exit={{ opacity: 0, y: -8 }}
      transition={{ duration: 0.28, ease: pathlyEase }}
    >
      {children}
    </motion.div>
  );
}
