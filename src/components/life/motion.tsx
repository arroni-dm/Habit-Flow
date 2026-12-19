import React, { useEffect, useRef, useState } from 'react';
import { AnimatePresence, animate, motion, useReducedMotion } from 'motion/react';
import { PALETTE } from '../../lib/life.ts';

/** Slides/fades the whole page in whenever the route key changes. */
export function PageTransition({ routeKey, children }: { routeKey: string; children: React.ReactNode }) {
  const reduce = useReducedMotion();
  return (
    <AnimatePresence mode="wait" initial={false}>
      <motion.div
        key={routeKey}
        initial={reduce ? false : { opacity: 0, y: 14, filter: 'blur(4px)' }}
        animate={{ opacity: 1, y: 0, filter: 'blur(0px)' }}
        exit={reduce ? undefined : { opacity: 0, y: -8, filter: 'blur(2px)' }}
        transition={{ duration: 0.28, ease: [0.22, 1, 0.36, 1] }}
      >
        {children}
      </motion.div>
    </AnimatePresence>
  );
}

/** Fades content up the first time it scrolls into view. */
export function Reveal({
  children,
  delay = 0,
  className,
}: {
  children: React.ReactNode;
  delay?: number;
  className?: string;
}) {
  const reduce = useReducedMotion();
  return (
    <motion.div
      className={className}
      initial={reduce ? false : { opacity: 0, y: 24, scale: 0.98 }}
      whileInView={{ opacity: 1, y: 0, scale: 1 }}
      viewport={{ once: true, margin: '-40px' }}
      transition={{ duration: 0.5, delay, ease: [0.22, 1, 0.36, 1] }}
    >
      {children}
    </motion.div>
  );
}

/** Animates a number from its previous value to the new one. */
export function CountUp({
  value,
  format = (v) => Math.round(v).toLocaleString('en-IN'),
  duration = 0.8,
}: {
  value: number;
  format?: (v: number) => string;
  duration?: number;
}) {
  const [display, setDisplay] = useState(value);
  const from = useRef(0);
  const reduce = useReducedMotion();
  useEffect(() => {
    if (reduce) {
      setDisplay(value);
      from.current = value;
      return;
    }
    const controls = animate(from.current, value, {
      duration,
      ease: [0.22, 1, 0.36, 1],
      onUpdate: (v) => setDisplay(v),
    });
    from.current = value;
    return () => controls.stop();
  }, [value, duration, reduce]);
  return <>{format(display)}</>;
}

/** A one-shot confetti burst. Change `fireKey` to fire again. */
export function Confetti({ fireKey }: { fireKey: number }) {
  const reduce = useReducedMotion();
  if (!fireKey || reduce) return null;
  return (
    <div className="pointer-events-none absolute inset-0 overflow-visible z-40" aria-hidden="true">
      {Array.from({ length: 26 }).map((_, i) => {
        const angle = (i / 26) * Math.PI * 2;
        const dist = 70 + ((i * 37) % 60);
        return (
          <motion.span
            key={`${fireKey}-${i}`}
            className="absolute left-1/2 top-1/2 w-2 h-3 rounded-sm"
            style={{ background: PALETTE[i % PALETTE.length] }}
            initial={{ x: 0, y: 0, opacity: 1, rotate: 0, scale: 1 }}
            animate={{
              x: Math.cos(angle) * dist,
              y: Math.sin(angle) * dist + 60,
              opacity: 0,
              rotate: 360 + i * 40,
              scale: 0.6,
            }}
            transition={{ duration: 1.3, ease: 'easeOut' }}
          />
        );
      })}
    </div>
  );
}

/** Fires confetti once when `reached` turns from false to true. */
export function useGoalCelebration(reached: boolean) {
  const [fireKey, setFireKey] = useState(0);
  const prev = useRef<boolean | null>(null);
  useEffect(() => {
    if (prev.current === false && reached) setFireKey((k) => k + 1);
    prev.current = reached;
  }, [reached]);
  return fireKey;
}

export { motion, AnimatePresence };
