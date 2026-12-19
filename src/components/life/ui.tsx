import React from 'react';
import { motion, useReducedMotion } from 'motion/react';

export function LifeCard({
  title,
  subtitle,
  icon: Icon,
  tint = '#6366F1',
  action,
  className = '',
  children,
}: {
  title: string;
  subtitle?: React.ReactNode;
  icon?: React.ComponentType<{ className?: string; style?: React.CSSProperties }>;
  tint?: string;
  action?: React.ReactNode;
  className?: string;
  children: React.ReactNode;
}) {
  const reduce = useReducedMotion();
  return (
    <motion.section
      className={`life-card p-5 ${className}`}
      initial={reduce ? false : { opacity: 0, y: 22 }}
      whileInView={{ opacity: 1, y: 0 }}
      viewport={{ once: true, margin: '-30px' }}
      transition={{ duration: 0.5, ease: [0.22, 1, 0.36, 1] }}
    >
      <header className="flex flex-wrap items-start justify-between gap-3 mb-4">
        <div className="flex items-start gap-3 min-w-0 flex-1 basis-48">
          {Icon && (
            <motion.span
              className="w-9 h-9 rounded-xl flex items-center justify-center shrink-0"
              style={{ background: `${tint}22`, color: tint }}
              whileHover={{ rotate: [0, -12, 10, 0], scale: 1.1 }}
              transition={{ duration: 0.5 }}
            >
              <Icon className="w-4.5 h-4.5" />
            </motion.span>
          )}
          <div className="min-w-0">
            <h2 className="life-serif text-lg leading-tight text-[var(--text-primary)]">{title}</h2>
            {subtitle && (
              <p className="text-xs text-[var(--text-secondary)] mt-0.5">{subtitle}</p>
            )}
          </div>
        </div>
        {action && <div className="shrink-0">{action}</div>}
      </header>
      {children}
    </motion.section>
  );
}

export function PageIntro({ eyebrow, title, children }: { eyebrow: string; title: string; children?: React.ReactNode }) {
  return (
    <div className="flex flex-wrap items-end justify-between gap-4 mb-6">
      <div>
        <p className="text-[11px] tracking-[0.2em] uppercase font-mono-num text-[var(--text-muted)]">{eyebrow}</p>
        <h1 className="text-2xl sm:text-3xl font-bold font-display text-[var(--text-primary)]">{title}</h1>
      </div>
      {children}
    </div>
  );
}

export function Pill({
  children,
  onClick,
  active,
  tone,
  title,
  type = 'button',
}: {
  children: React.ReactNode;
  onClick?: () => void;
  active?: boolean;
  tone?: 'primary' | 'ghost' | 'danger';
  title?: string;
  type?: 'button' | 'submit';
}) {
  const base =
    'inline-flex items-center justify-center gap-1.5 px-3 py-1.5 rounded-full text-xs font-semibold transition-colors whitespace-nowrap disabled:opacity-50';
  const style =
    tone === 'primary' || active
      ? 'bg-[var(--accent-lime)] text-[var(--accent-ink)] hover:bg-[var(--accent-lime-hover)]'
      : tone === 'danger'
        ? 'text-[var(--status-danger)] hover:bg-[var(--bg-surface-hover)]'
        : 'bg-[var(--bg-surface)] text-[var(--text-primary)] hover:bg-[var(--bg-surface-hover)] border border-[var(--border-subtle)]';
  return (
    <motion.button
      type={type}
      onClick={onClick}
      title={title}
      className={`${base} ${style}`}
      whileHover={{ y: -1 }}
      whileTap={{ scale: 0.92 }}
    >
      {children}
    </motion.button>
  );
}

export const inputClass =
  'min-w-0 px-3 py-2 rounded-lg text-sm bg-[var(--bg-surface)] border border-[var(--border-subtle)] text-[var(--text-primary)] placeholder:text-[var(--text-muted)] focus:border-[var(--accent-lime)]';

export function InlineForm({
  onSubmit,
  children,
}: {
  onSubmit: () => void;
  children: React.ReactNode;
}) {
  return (
    <form
      className="flex flex-wrap gap-2 items-center"
      onSubmit={(e) => {
        e.preventDefault();
        onSubmit();
      }}
    >
      {children}
    </form>
  );
}

export function Empty({ children }: { children: React.ReactNode }) {
  return (
    <p className="text-sm text-[var(--text-muted)] py-6 text-center border border-dashed border-[var(--border-subtle)] rounded-xl">
      {children}
    </p>
  );
}

export function Stat({ label, value, hint }: { label: string; value: React.ReactNode; hint?: string }) {
  return (
    <div className="rounded-xl bg-[var(--bg-surface)] px-3 py-2.5 min-w-0">
      <p className="text-[11px] text-[var(--text-muted)] truncate">{label}</p>
      <p className="life-serif text-xl text-[var(--text-primary)] tabular-nums truncate">{value}</p>
      {hint && <p className="text-[11px] text-[var(--text-secondary)] truncate">{hint}</p>}
    </div>
  );
}

export function ProgressBar({ value, color = 'var(--accent-lime)' }: { value: number; color?: string }) {
  const pct = Math.max(0, Math.min(100, value));
  return (
    <div className="h-1.5 rounded-full bg-[var(--bg-surface-hover)] overflow-hidden">
      <motion.div
        className="h-full rounded-full"
        style={{ background: color }}
        initial={{ width: 0 }}
        animate={{ width: `${pct}%` }}
        transition={{ type: 'spring', stiffness: 90, damping: 18 }}
      />
    </div>
  );
}

export function LoadingBlock() {
  return <div className="h-40 rounded-2xl bg-[var(--bg-surface)] animate-pulse" />;
}
