import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  CalendarClock,
  Cake,
  CheckSquare,
  Droplets,
  Footprints,
  ListTodo,
  Pause,
  Play,
  Plus,
  RotateCcw,
  Star,
  Timer,
  Trash2,
  Wallet,
} from 'lucide-react';
import { apiFetch } from '../../lib/api.ts';
import {
  PALETTE,
  daysUntilAnnual,
  formatDuration,
  formatMoney,
  hhmmToMinutes,
  minutesToHHMM,
  useDailyValue,
  useLifeClock,
  useLifeItems,
  useLifePrefs,
  useResetDaily,
  useT,
} from '../../lib/life.ts';
import { addDays } from '../../shared/dates.ts';
import type { DaySummaryMetrics, LifeItem } from '../../shared/types.ts';
import { Empty, InlineForm, LifeCard, Pill, ProgressBar, inputClass } from '../../components/life/ui.tsx';
import { useAnimationControls } from 'motion/react';
import { Confetti, CountUp, motion, useGoalCelebration } from '../../components/life/motion.tsx';

interface Block {
  title: string;
  start: string;
  end: string;
  color: string;
  done?: boolean;
  doneAt?: string; // HH:MM when it was ticked
}

type BlockState = 'done' | 'live' | 'missed' | 'upcoming';
const blockState = (b: Block, minutes: number): BlockState => {
  if (b.done) return 'done';
  const s = hhmmToMinutes(b.start);
  const e = hhmmToMinutes(b.end);
  if (minutes >= e) return 'missed';
  if (minutes >= s) return 'live';
  return 'upcoming';
};

interface Task {
  title: string;
  done: boolean;
  starred?: boolean;
}

const DAY_START = 6 * 60;
const DAY_END = 24 * 60;
const PX_PER_MIN = 1.6;

/* ------------------------------------------------------------------ */
/* Sky hero                                                            */
/* ------------------------------------------------------------------ */

function skyFor(hour: number) {
  if (hour < 5 || hour >= 20)
    return { sky: 'linear-gradient(180deg,#0B1030 0%,#1E2A6B 55%,#3B3F8F 100%)', hill: '#1F3B4D', hill2: '#16303F', orb: '#F4F1DE', night: true };
  if (hour < 8)
    return { sky: 'linear-gradient(180deg,#FDB99B 0%,#F7C59F 40%,#9AD0EC 100%)', hill: '#7BC47F', hill2: '#5AA469', orb: '#FFE08A', night: false };
  if (hour < 17)
    return { sky: 'linear-gradient(180deg,#5AB2FF 0%,#9ED8FF 60%,#E3F4FF 100%)', hill: '#6CC070', hill2: '#3E9E5A', orb: '#FFD84D', night: false };
  return { sky: 'linear-gradient(180deg,#2E2A6B 0%,#C0587E 55%,#F7A072 100%)', hill: '#4F7A5A', hill2: '#3B5E46', orb: '#FFB86B', night: false };
}

function SkyHero({
  name,
  minutes,
  hour,
  currentBlock,
  dayProgress,
}: {
  name: string;
  minutes: number;
  hour: number;
  currentBlock: Block | null;
  dayProgress: number;
}) {
  const t = useT();
  const sky = skyFor(hour);
  const greet =
    hour < 5 ? t('Good night', 'শুভ রাত্রি') : hour < 12 ? t('Good morning', 'শুভ সকাল') : hour < 17 ? t('Good afternoon', 'শুভ দুপুর') : hour < 20 ? t('Good evening', 'শুভ সন্ধ্যা') : t('Good night', 'শুভ রাত্রি');
  // sun/moon travels across the sky through the day
  const arc = sky.night ? ((minutes + 240) % 1440) / 600 : (minutes - 300) / 900;
  const orbX = 8 + Math.max(0, Math.min(1, arc)) * 84;
  const orbY = 70 - Math.sin(Math.max(0, Math.min(1, arc)) * Math.PI) * 55;
  const ring = 2 * Math.PI * 42;
  const blockLeft = currentBlock ? hhmmToMinutes(currentBlock.end) - minutes : 0;
  const blockLen = currentBlock ? hhmmToMinutes(currentBlock.end) - hhmmToMinutes(currentBlock.start) : 1;

  return (
    <div className="relative overflow-hidden rounded-[1.5rem] h-56 sm:h-64" style={{ background: sky.sky }}>
      {sky.night &&
        Array.from({ length: 28 }).map((_, i) => (
          <span
            key={i}
            className="absolute rounded-full bg-white"
            style={{ width: 2, height: 2, left: `${(i * 37) % 100}%`, top: `${(i * 53) % 55}%`, opacity: 0.4 + ((i * 7) % 6) / 10 }}
          />
        ))}
      <div
        className="absolute w-12 h-12 rounded-full transition-all duration-1000"
        style={{ left: `${orbX}%`, top: `${orbY}%`, background: sky.orb, boxShadow: `0 0 50px 12px ${sky.orb}88` }}
      />
      <svg className="absolute bottom-0 left-0 w-full h-28" viewBox="0 0 400 100" preserveAspectRatio="none" aria-hidden="true">
        <path d="M0 55 Q 60 20 130 50 T 260 45 T 400 40 V100 H0Z" fill={sky.hill} opacity="0.85" />
        <path d="M0 75 Q 90 45 180 70 T 400 65 V100 H0Z" fill={sky.hill2} />
      </svg>
      <div className="absolute bottom-6 left-[48%] life-sway" aria-hidden="true">
        <div className="w-5 h-7 rounded-full" style={{ background: sky.night ? '#2C5545' : '#2F8F4E' }} />
        <div className="w-1 h-3 mx-auto bg-[#6B4F2A]" />
      </div>
      <div className="relative z-10 p-5 sm:p-7 max-w-[60%]">
        <p className="text-[11px] tracking-[0.2em] uppercase font-mono-num text-white/80">
          {t('Live · follows your day', 'লাইভ · আপনার দিনের সাথে')}
        </p>
        <h2 className="life-serif italic text-3xl sm:text-5xl text-white drop-shadow-sm mt-1 leading-tight">
          {greet},
          <br />
          {name.split(' ')[0]}.
        </h2>
        <div className="mt-4 w-40 sm:w-56">
          <ProgressBar value={dayProgress} color="rgba(255,255,255,0.9)" />
          <p className="text-[11px] text-white/80 mt-1">
            {Math.round(dayProgress)}% {t('of your day done', 'দিন শেষ')}
          </p>
        </div>
      </div>
      <div className="absolute right-4 sm:right-8 top-1/2 -translate-y-1/2 z-10">
        <div className="relative w-28 h-28 sm:w-36 sm:h-36 rounded-full bg-white/20 backdrop-blur-md border border-white/40 flex items-center justify-center">
          <svg className="absolute inset-0 -rotate-90" viewBox="0 0 100 100">
            <circle cx="50" cy="50" r="42" fill="none" stroke="rgba(255,255,255,.25)" strokeWidth="5" />
            <circle
              cx="50"
              cy="50"
              r="42"
              fill="none"
              stroke="white"
              strokeWidth="5"
              strokeLinecap="round"
              strokeDasharray={ring}
              strokeDashoffset={ring * (currentBlock ? Math.max(0, blockLeft) / blockLen : 1)}
            />
          </svg>
          <div className="text-center text-white px-2">
            <p className="text-[10px] uppercase tracking-wider opacity-80">{currentBlock ? t('Now', 'এখন') : t('Free', 'ফ্রি')}</p>
            <p className="text-xs font-semibold leading-tight line-clamp-2">{currentBlock?.title || t('No block', 'কোনো ব্লক নেই')}</p>
            {currentBlock && <p className="life-serif text-2xl">{formatDuration(Math.max(0, blockLeft))}</p>}
          </div>
        </div>
      </div>
    </div>
  );
}

/* ------------------------------------------------------------------ */
/* Quick tiles                                                         */
/* ------------------------------------------------------------------ */

function Tile({
  icon: Icon,
  color,
  label,
  value,
  hint,
  progress,
  onPlus,
  onReset,
  celebrate = false,
}: {
  icon: React.ComponentType<{ className?: string }>;
  color: string;
  label: string;
  value: React.ReactNode;
  hint: string;
  progress: number;
  onPlus?: () => void;
  onReset?: () => void;
  celebrate?: boolean;
}) {
  const pop = useAnimationControls();
  const fireKey = useGoalCelebration(celebrate);
  return (
    <motion.div
      className="life-card p-4 relative"
      style={{ background: `linear-gradient(160deg, ${color}1f, var(--bg-panel) 70%)` }}
      whileHover={{ y: -4, boxShadow: `0 18px 40px -18px ${color}` }}
      transition={{ type: 'spring', stiffness: 300, damping: 22 }}
    >
      <Confetti fireKey={fireKey} />
      <div className="flex items-center justify-between gap-1">
        <span className="flex items-center gap-2 text-xs font-semibold" style={{ color }}>
          <span className="w-7 h-7 rounded-lg flex items-center justify-center" style={{ background: `${color}26` }}>
            <Icon className="w-4 h-4" />
          </span>
          {label}
        </span>
        <span className="flex items-center gap-1">
        {onReset && (
          <button
            type="button"
            aria-label={`Reset ${label}`}
            title="Reset"
            onClick={onReset}
            className="w-7 h-7 rounded-full flex items-center justify-center text-[var(--text-muted)] hover:text-[var(--text-primary)] hover:bg-[var(--bg-surface-hover)] transition-colors"
          >
            <RotateCcw className="w-3.5 h-3.5" />
          </button>
        )}
        {onPlus && (
          <motion.button
            whileTap={{ scale: 0.8, rotate: 90 }}
            type="button"
            aria-label={`Add ${label}`}
            onClick={() => {
              void pop.start({ scale: [1, 1.12, 1], transition: { duration: 0.35 } });
              onPlus();
            }}
            className="w-7 h-7 rounded-full flex items-center justify-center text-white hover:scale-110 transition-transform"
            style={{ background: color }}
          >
            <Plus className="w-4 h-4" />
          </motion.button>
        )}
        </span>
      </div>
      <motion.p animate={pop} className="life-serif text-3xl mt-2 text-[var(--text-primary)] tabular-nums origin-left">
        {value}
      </motion.p>
      <p className="text-[11px] text-[var(--text-secondary)] mb-2 truncate">{hint}</p>
      <ProgressBar value={progress} color={color} />
    </motion.div>
  );
}

/* ------------------------------------------------------------------ */
/* Day timeline with drag                                              */
/* ------------------------------------------------------------------ */

function assignLanes(blocks: LifeItem<Block>[]) {
  const sorted = [...blocks].sort((a, b) => hhmmToMinutes(a.data.start) - hhmmToMinutes(b.data.start));
  const laneEnds: number[] = [];
  const lanes = new Map<number, number>();
  for (const b of sorted) {
    const s = hhmmToMinutes(b.data.start);
    let lane = laneEnds.findIndex((end) => end <= s);
    if (lane === -1) {
      lane = laneEnds.length;
      laneEnds.push(0);
    }
    laneEnds[lane] = hhmmToMinutes(b.data.end);
    lanes.set(b.id, lane);
  }
  return { lanes, laneCount: Math.max(1, laneEnds.length) };
}

function DayTimeline({
  blocks,
  minutes,
  onMove,
  onSelect,
  selectedId,
}: {
  blocks: LifeItem<Block>[];
  minutes: number;
  onMove: (id: number, start: string, end: string) => void;
  onSelect: (id: number | null) => void;
  selectedId: number | null;
}) {
  const scrollRef = useRef<HTMLDivElement>(null);
  const [drag, setDrag] = useState<{ id: number; startX: number; delta: number } | null>(null);
  const { lanes, laneCount } = assignLanes(blocks);
  const laneH = 52;

  useEffect(() => {
    const el = scrollRef.current;
    if (el) el.scrollLeft = Math.max(0, (minutes - DAY_START - 90) * PX_PER_MIN);
    // only on mount
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const snap = (px: number) => Math.round(px / PX_PER_MIN / 15) * 15;

  return (
    <div ref={scrollRef} className="overflow-x-auto pb-2">
      <div className="relative" style={{ width: (DAY_END - DAY_START) * PX_PER_MIN, height: laneCount * laneH + 34 }}>
        {Array.from({ length: (DAY_END - DAY_START) / 60 + 1 }).map((_, i) => (
          <div key={i} className="absolute top-0 bottom-0 border-l border-dashed border-[var(--border-subtle)]" style={{ left: i * 60 * PX_PER_MIN }}>
            <span className="absolute top-0 left-1 text-[10px] font-mono-num text-[var(--text-muted)]">
              {String((DAY_START / 60 + i) % 24).padStart(2, '0')}:00
            </span>
          </div>
        ))}
        {minutes >= DAY_START && (
          <div className="absolute top-0 bottom-0 w-0.5 bg-[var(--status-danger)] z-20" style={{ left: (minutes - DAY_START) * PX_PER_MIN }}>
            <span className="absolute -top-0.5 -translate-x-1/2 px-1.5 rounded-full text-[10px] font-mono-num text-white bg-[var(--status-danger)]">
              {minutesToHHMM(minutes)}
            </span>
          </div>
        )}
        {blocks.map((b) => {
          const s = hhmmToMinutes(b.data.start);
          const e = hhmmToMinutes(b.data.end);
          const delta = drag?.id === b.id ? drag.delta : 0;
          const left = (Math.max(DAY_START, s) - DAY_START + delta) * PX_PER_MIN;
          const width = Math.max(30, (e - Math.max(DAY_START, s)) * PX_PER_MIN);
          const live = minutes >= s && minutes < e;
          const st = blockState(b.data, minutes);
          return (
            <button
              key={b.id}
              type="button"
              className={`absolute rounded-xl px-2.5 py-1.5 text-left text-white text-xs shadow-md touch-none select-none cursor-grab active:cursor-grabbing transition-shadow ${
                selectedId === b.id ? 'ring-2 ring-offset-2 ring-[var(--text-primary)] ring-offset-[var(--bg-panel)]' : ''
              } ${drag?.id === b.id ? 'z-30 shadow-xl' : 'z-10'}`}
              style={{
                left, width, top: 22 + (lanes.get(b.id) ?? 0) * laneH, height: laneH - 8, background: b.data.color,
                opacity: st === 'done' ? 0.55 : 1,
                outline: st === 'missed' ? '2px dashed var(--status-danger)' : undefined,
                outlineOffset: st === 'missed' ? 2 : undefined,
              }}
              onPointerDown={(ev) => {
                (ev.target as HTMLElement).setPointerCapture(ev.pointerId);
                setDrag({ id: b.id, startX: ev.clientX, delta: 0 });
              }}
              onPointerMove={(ev) => {
                if (!drag || drag.id !== b.id) return;
                const d = snap(ev.clientX - drag.startX);
                const bounded = Math.max(DAY_START - s, Math.min(DAY_END - e, d));
                if (bounded !== drag.delta) setDrag({ ...drag, delta: bounded });
              }}
              onPointerUp={() => {
                if (!drag) return;
                if (drag.delta !== 0) onMove(b.id, minutesToHHMM(s + drag.delta), minutesToHHMM(e + drag.delta));
                else onSelect(selectedId === b.id ? null : b.id);
                setDrag(null);
              }}
              onPointerCancel={() => setDrag(null)}
            >
              <span className={`block font-semibold truncate ${st === 'done' ? 'line-through' : ''}`}>
                {st === 'done' && '✓ '}
                {b.data.title}
              </span>
              <span className="block text-[10px] opacity-85 font-mono-num truncate">
                {minutesToHHMM(s + delta)}–{minutesToHHMM(e + delta)} {live && !b.data.done && '· NOW'}
                {st === 'missed' && ' · NOT DONE'}
              </span>
            </button>
          );
        })}
      </div>
    </div>
  );
}

/* ------------------------------------------------------------------ */
/* Focus timer                                                         */
/* ------------------------------------------------------------------ */

const FOCUS_KEY = 'lifeflow_focus_timer';

interface TimerState {
  mode: 'focus' | 'break';
  length: number; // seconds
  endAt: number | null;
  remaining: number;
  label: string;
}

function FocusTimer({ onFocusComplete, sessionsToday }: { onFocusComplete: (minutes: number, label: string) => void; sessionsToday: number }) {
  const t = useT();
  const [state, setState] = useState<TimerState>(() => {
    try {
      const raw = localStorage.getItem(FOCUS_KEY);
      if (raw) return JSON.parse(raw) as TimerState;
    } catch {
      /* ignore */
    }
    return { mode: 'focus', length: 25 * 60, endAt: null, remaining: 25 * 60, label: '' };
  });
  const [, tick] = useState(0);
  const finishedRef = useRef<number | null>(null);

  useEffect(() => {
    try {
      localStorage.setItem(FOCUS_KEY, JSON.stringify(state));
    } catch {
      /* ignore */
    }
  }, [state]);

  const remaining = state.endAt ? Math.max(0, Math.round((state.endAt - Date.now()) / 1000)) : state.remaining;

  useEffect(() => {
    if (!state.endAt) return;
    const timer = setInterval(() => tick((n) => n + 1), 1000);
    return () => clearInterval(timer);
  }, [state.endAt]);

  useEffect(() => {
    if (state.endAt && remaining === 0) {
      if (finishedRef.current === state.endAt) return;
      finishedRef.current = state.endAt;
      if (state.mode === 'focus') {
        onFocusComplete(Math.round(state.length / 60), state.label);
        setState({ mode: 'break', length: 5 * 60, endAt: null, remaining: 5 * 60, label: state.label });
      } else {
        setState({ mode: 'focus', length: 25 * 60, endAt: null, remaining: 25 * 60, label: state.label });
      }
    }
  }, [remaining, state, onFocusComplete]);

  const setLength = (min: number) => setState((s) => ({ ...s, length: min * 60, remaining: min * 60, endAt: null }));
  const ring = 2 * Math.PI * 70;
  const mm = String(Math.floor(remaining / 60)).padStart(2, '0');
  const ss = String(remaining % 60).padStart(2, '0');

  return (
    <LifeCard title={t('Focus timer', 'ফোকাস টাইমার')} subtitle={`${sessionsToday} ${t('sessions today', 'সেশন আজ')}`} icon={Timer} tint="#22C55E">
      <div className="flex flex-col items-center">
        <div className="relative w-44 h-44">
          <svg className="absolute inset-0 -rotate-90" viewBox="0 0 160 160">
            <circle cx="80" cy="80" r="70" fill="none" stroke="var(--bg-surface-hover)" strokeWidth="8" />
            <circle
              cx="80"
              cy="80"
              r="70"
              fill="none"
              stroke={state.mode === 'focus' ? '#22C55E' : '#06B6D4'}
              strokeWidth="8"
              strokeLinecap="round"
              strokeDasharray={ring}
              strokeDashoffset={ring * (1 - remaining / state.length)}
              style={{ transition: 'stroke-dashoffset 1s linear' }}
            />
          </svg>
          <div className="absolute inset-0 flex flex-col items-center justify-center">
            <span className="text-[10px] uppercase tracking-wider text-[var(--text-muted)]">
              {state.mode === 'focus' ? t('Focus', 'ফোকাস') : t('Break', 'বিরতি')}
            </span>
            <span className="life-serif text-5xl tabular-nums text-[var(--text-primary)]">
              {mm}:{ss}
            </span>
          </div>
        </div>
        <input
          className={`${inputClass} w-full mt-3 text-center`}
          placeholder={t('Working on…', 'কী নিয়ে কাজ করছেন…')}
          value={state.label}
          onChange={(e) => setState((s) => ({ ...s, label: e.target.value }))}
        />
        <div className="flex gap-2 mt-3">
          {[15, 25, 50].map((m) => (
            <Pill key={m} active={state.length === m * 60 && state.mode === 'focus'} onClick={() => setLength(m)}>
              {m}m
            </Pill>
          ))}
        </div>
        <div className="flex gap-2 mt-3">
          {state.endAt ? (
            <Pill tone="primary" onClick={() => setState((s) => ({ ...s, endAt: null, remaining }))}>
              <Pause className="w-3.5 h-3.5" /> {t('Pause', 'থামান')}
            </Pill>
          ) : (
            <Pill tone="primary" onClick={() => setState((s) => ({ ...s, endAt: Date.now() + s.remaining * 1000 }))}>
              <Play className="w-3.5 h-3.5" /> {t('Start', 'শুরু')}
            </Pill>
          )}
          <Pill onClick={() => setState((s) => ({ ...s, endAt: null, remaining: s.length }))}>
            <RotateCcw className="w-3.5 h-3.5" /> {t('Reset', 'রিসেট')}
          </Pill>
        </div>
      </div>
    </LifeCard>
  );
}

/* ------------------------------------------------------------------ */
/* Page                                                                */
/* ------------------------------------------------------------------ */

export function TodayPage({ onNavigate }: { onNavigate: (route: any) => void }) {
  const t = useT();
  const { today, minutes, hour, user } = useLifeClock();
  const { prefs } = useLifePrefs();
  const monthStart = `${today.slice(0, 8)}01`;

  const dayLife = useLifeItems(['block', 'water', 'steps', 'focus'], { from: today, to: today });
  const tasksLife = useLifeItems(['task'], { from: addDays(today, -60) });
  const monthLife = useLifeItems(['expense'], { from: monthStart, to: today });
  const birthdayLife = useLifeItems(['birthday']);

  const resetDaily = useResetDaily();
  const water = useDailyValue(dayLife, 'water', today);
  const steps = useDailyValue(dayLife, 'steps', today);

  const [habitSummary, setHabitSummary] = useState<DaySummaryMetrics | null>(null);
  useEffect(() => {
    apiFetch<{ summary: DaySummaryMetrics }>('/api/tracking/day')
      .then((r) => setHabitSummary(r.summary))
      .catch(() => setHabitSummary(null));
  }, []);

  const blocks = dayLife.byModule<Block>('block');
  const focusSessions = dayLife.byModule<{ minutes: number }>('focus');
  const currentBlock =
    blocks.find((b) => minutes >= hhmmToMinutes(b.data.start) && minutes < hhmmToMinutes(b.data.end))?.data ?? null;

  const [selectedBlock, setSelectedBlock] = useState<number | null>(null);
  const [blockForm, setBlockForm] = useState({ title: '', start: minutesToHHMM(Math.ceil(minutes / 30) * 30), duration: 60 });

  const plannedMin = blocks.reduce((sum, b) => sum + hhmmToMinutes(b.data.end) - hhmmToMinutes(b.data.start), 0);
  const doneBlocks = blocks.filter((b) => b.data.done);
  const doneMin = doneBlocks.reduce((sum, b) => sum + hhmmToMinutes(b.data.end) - hhmmToMinutes(b.data.start), 0);
  const missedBlocks = blocks.filter((b) => blockState(b.data, minutes) === 'missed');
  const sortedBlocks = [...blocks].sort((a, b) => hhmmToMinutes(a.data.start) - hhmmToMinutes(b.data.start));
  const toggleBlock = (b: LifeItem<Block>) =>
    void dayLife.update(b.id, b.data.done ? { ...b.data, done: false, doneAt: undefined } : { ...b.data, done: true, doneAt: minutesToHHMM(minutes) });
  const busyByHour = useMemo(() => {
    const arr = Array.from({ length: 18 }, () => 0);
    for (const b of blocks) {
      const s = hhmmToMinutes(b.data.start);
      const e = hhmmToMinutes(b.data.end);
      for (let h = 0; h < 18; h++) {
        const hs = DAY_START + h * 60;
        arr[h] += Math.max(0, Math.min(e, hs + 60) - Math.max(s, hs));
      }
    }
    return arr;
  }, [blocks]);

  const tasks = tasksLife
    .byModule<Task>('task')
    .filter((x) => x.itemDate === today || (!x.data.done && (x.itemDate ?? today) < today))
    .sort((a, b) => Number(a.data.done) - Number(b.data.done) || Number(!!b.data.starred) - Number(!!a.data.starred));
  const [taskTitle, setTaskTitle] = useState('');

  const spentMonth = monthLife.byModule<{ amount: number }>('expense').reduce((s, x) => s + Number(x.data.amount || 0), 0);
  const [, , dayOfMonthStr] = today.split('-');
  const daysInMonth = new Date(Number(today.slice(0, 4)), Number(today.slice(5, 7)), 0).getDate();
  const daysLeft = daysInMonth - Number(dayOfMonthStr) + 1;
  const leftToday = Math.max(0, (prefs.monthlyBudget - spentMonth) / daysLeft);

  const nextBirthday = birthdayLife
    .byModule<{ name: string; date: string }>('birthday')
    .map((b) => ({ name: b.data.name, ...daysUntilAnnual(b.data.date, today) }))
    .sort((a, b) => a.days - b.days)[0];

  const glasses = Number(water.data.glasses || 0);
  const stepCount = Number(steps.data.steps || 0);
  const dayProgress = Math.max(0, Math.min(100, ((minutes - DAY_START) / (DAY_END - DAY_START)) * 100));

  return (
    <div className="space-y-5">
      <SkyHero name={user?.name || ''} minutes={minutes} hour={hour} currentBlock={currentBlock} dayProgress={dayProgress} />

      <div className="grid grid-cols-2 md:grid-cols-3 xl:grid-cols-5 gap-3">
        <Tile
          icon={Droplets}
          color="#0EA5E9"
          label={t('Water', 'পানি')}
          value={
            <>
              <CountUp value={glasses} />/{prefs.waterGoal}
            </>
          }
          hint={glasses >= prefs.waterGoal ? t('Goal reached!', 'লক্ষ্য পূরণ!') : `${prefs.waterGoal - glasses} ${t('more to go', 'বাকি')}`}
          progress={(glasses / prefs.waterGoal) * 100}
          onPlus={() => water.set({ glasses: glasses + 1 })}
          onReset={glasses > 0 ? () => resetDaily(water, { glasses: 0 }, t('Water', 'পানি')) : undefined}
          celebrate={glasses >= prefs.waterGoal}
        />
        <Tile
          icon={Footprints}
          color="#22C55E"
          label={t('Steps', 'হাঁটা')}
          value={<CountUp value={stepCount} />}
          hint={`${t('of', 'লক্ষ্য')} ${prefs.stepGoal.toLocaleString('en-IN')}`}
          progress={(stepCount / prefs.stepGoal) * 100}
          onPlus={() => steps.set({ steps: stepCount + 1000 })}
          onReset={stepCount > 0 ? () => resetDaily(steps, { steps: 0 }, t('Steps', 'হাঁটা')) : undefined}
          celebrate={stepCount >= prefs.stepGoal}
        />
        <Tile
          icon={CheckSquare}
          color="#8B5CF6"
          label={t('Habits', 'হ্যাবিট')}
          value={habitSummary ? `${habitSummary.completedCount}/${habitSummary.eligibleCount}` : '–'}
          hint={t('Tap to open habits', 'হ্যাবিট খুলুন')}
          progress={habitSummary?.overallCompletionRate ?? 0}
          onPlus={() => onNavigate('/habits')}
        />
        <Tile
          icon={Wallet}
          color="#F59E0B"
          label={t('Left today', 'আজ খরচ করা যাবে')}
          value={<CountUp value={leftToday} format={(v) => formatMoney(v, prefs.currency)} />}
          hint={`${formatMoney(spentMonth, prefs.currency)} ${t('spent this month', 'এ মাসে খরচ')}`}
          progress={(spentMonth / Math.max(1, prefs.monthlyBudget)) * 100}
          onPlus={() => onNavigate('/life/money')}
        />
        <Tile
          icon={Cake}
          color="#EC4899"
          label={t('Coming up', 'আসছে')}
          value={nextBirthday ? `${nextBirthday.days}d` : '–'}
          hint={nextBirthday ? `${nextBirthday.name}'s ${t('birthday', 'জন্মদিন')}` : t('Add birthdays in Family', 'ফ্যামিলিতে জন্মদিন যোগ করুন')}
          progress={nextBirthday ? 100 - Math.min(100, nextBirthday.days) : 0}
          onPlus={() => onNavigate('/life/family')}
        />
      </div>

      <LifeCard
        title={t('Your day', 'আপনার দিন')}
        subtitle={`${doneBlocks.length}/${blocks.length} ${t('blocks done', 'ব্লক সম্পন্ন')} · ${formatDuration(plannedMin)} ${t('planned', 'পরিকল্পিত')} · ${t('drag to move, tap to select', 'সরাতে টানুন, বাছাই করতে ট্যাপ')}`}
        icon={CalendarClock}
        tint="#6366F1"
      >
        {blocks.length === 0 ? (
          <Empty>{t('No blocks yet. Plan your first one below.', 'এখনো কোনো ব্লক নেই। নিচে প্রথমটি যোগ করুন।')}</Empty>
        ) : (
          <DayTimeline
            blocks={blocks}
            minutes={minutes}
            selectedId={selectedBlock}
            onSelect={setSelectedBlock}
            onMove={(id, start, end) => {
              const b = blocks.find((x) => x.id === id);
              if (b) void dayLife.update(id, { ...b.data, start, end });
            }}
          />
        )}

        {selectedBlock !== null && (
          <div className="flex items-center gap-2 mt-2 text-xs">
            <span className="text-[var(--text-secondary)]">{blocks.find((b) => b.id === selectedBlock)?.data.title}</span>
            {(() => {
              const b = blocks.find((x) => x.id === selectedBlock);
              return b ? (
                <Pill tone={b.data.done ? 'ghost' : 'primary'} onClick={() => toggleBlock(b)}>
                  {b.data.done ? <RotateCcw className="w-3.5 h-3.5" /> : <CheckSquare className="w-3.5 h-3.5" />}{' '}
                  {b.data.done ? t('Mark not done', 'হয়নি করুন') : t('Mark done', 'সম্পন্ন করুন')}
                </Pill>
              ) : null;
            })()}
            <Pill
              tone="danger"
              onClick={() => {
                void dayLife.remove(selectedBlock);
                setSelectedBlock(null);
              }}
            >
              <Trash2 className="w-3.5 h-3.5" /> {t('Delete block', 'ব্লক মুছুন')}
            </Pill>
          </div>
        )}

        {sortedBlocks.length > 0 && (
          <div className="mt-4">
            <div className="flex items-center justify-between mb-1.5">
              <p className="text-[11px] uppercase tracking-wider text-[var(--text-muted)]">{t('Block checklist', 'ব্লক চেকলিস্ট')}</p>
              <span className="text-[11px] font-mono-num text-[var(--text-secondary)]">
                {doneBlocks.length}/{blocks.length} {t('done', 'সম্পন্ন')}
              </span>
            </div>
            <ProgressBar value={blocks.length ? (doneBlocks.length / blocks.length) * 100 : 0} color="#22C55E" />
            <ul className="mt-2 divide-y divide-[var(--border-subtle)]">
              {sortedBlocks.map((b) => {
                const st = blockState(b.data, minutes);
                const badge = {
                  done: { text: `${t('Done', 'সম্পন্ন')}${b.data.doneAt ? ` · ${b.data.doneAt}` : ''}`, color: 'var(--status-success)' },
                  live: { text: t('Now', 'এখন চলছে'), color: '#6366F1' },
                  missed: { text: t('Not done', 'হয়নি'), color: 'var(--status-danger)' },
                  upcoming: { text: t('Upcoming', 'সামনে'), color: 'var(--text-muted)' },
                }[st];
                return (
                  <li key={b.id} className="flex items-center gap-3 py-2">
                    <button
                      type="button"
                      aria-label={b.data.done ? 'Mark not done' : 'Mark done'}
                      onClick={() => toggleBlock(b)}
                      className={`w-5 h-5 rounded-md border-2 flex items-center justify-center shrink-0 transition-colors ${
                        b.data.done ? 'bg-[var(--status-success)] border-[var(--status-success)] text-white' : 'border-[var(--border-strong)]'
                      }`}
                    >
                      {b.data.done && '✓'}
                    </button>
                    <span className="w-2 h-2 rounded-full shrink-0" style={{ background: b.data.color }} />
                    <span className="text-xs font-mono-num text-[var(--text-secondary)] shrink-0">
                      {b.data.start}–{b.data.end}
                    </span>
                    <span className={`flex-1 text-sm truncate ${b.data.done ? 'line-through text-[var(--text-muted)]' : 'text-[var(--text-primary)]'}`}>
                      {b.data.title}
                    </span>
                    <span
                      className="text-[10px] font-semibold rounded-full px-2 py-0.5 shrink-0"
                      style={{ color: badge.color, background: `color-mix(in srgb, ${badge.color} 14%, transparent)` }}
                    >
                      {badge.text}
                    </span>
                  </li>
                );
              })}
            </ul>
          </div>
        )}

        <div className="mt-4">
          <p className="text-[11px] uppercase tracking-wider text-[var(--text-muted)] mb-1.5">{t('Busy hours', 'ব্যস্ত সময়')}</p>
          <div className="flex items-end gap-1 h-12">
            {busyByHour.map((m, i) => (
              <div
                key={i}
                title={`${String(6 + i).padStart(2, '0')}:00 · ${m}m`}
                className="flex-1 rounded-md transition-all"
                style={{ height: `${Math.max(8, (m / 60) * 100)}%`, background: m ? PALETTE[i % PALETTE.length] : 'var(--bg-surface-hover)', opacity: m ? 0.85 : 1 }}
              />
            ))}
          </div>
        </div>

        <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 mt-4">
          <div className="rounded-xl p-3" style={{ background: '#6366F11f' }}>
            <p className="text-[11px] text-[var(--text-secondary)]">{t('Planned', 'পরিকল্পিত')}</p>
            <p className="life-serif text-xl">{formatDuration(plannedMin)}</p>
          </div>
          <div className="rounded-xl p-3" style={{ background: '#22C55E1f' }}>
            <p className="text-[11px] text-[var(--text-secondary)]">{t('Free time', 'ফ্রি সময়')}</p>
            <p className="life-serif text-xl">{formatDuration(Math.max(0, DAY_END - DAY_START - plannedMin))}</p>
          </div>
          <div className="rounded-xl p-3" style={{ background: '#A855F71f' }}>
            <p className="text-[11px] text-[var(--text-secondary)]">{t('Completed', 'সম্পন্ন')}</p>
            <p className="life-serif text-xl">
              {doneBlocks.length}/{blocks.length} <span className="text-xs text-[var(--text-secondary)]">· {formatDuration(doneMin)}</span>
            </p>
          </div>
          <div className="rounded-xl p-3" style={{ background: '#EF44441f' }}>
            <p className="text-[11px] text-[var(--text-secondary)]">{t('Not done (time passed)', 'হয়নি (সময় শেষ)')}</p>
            <p className="life-serif text-xl">{missedBlocks.length}</p>
          </div>
        </div>

        <div className="mt-4">
          <InlineForm
            onSubmit={() => {
              if (!blockForm.title.trim()) return;
              const s = hhmmToMinutes(blockForm.start);
              void dayLife.create(
                'block',
                {
                  title: blockForm.title.trim(),
                  start: blockForm.start,
                  end: minutesToHHMM(Math.min(DAY_END - 1, s + blockForm.duration)),
                  color: PALETTE[blocks.length % PALETTE.length],
                },
                today
              );
              setBlockForm((f) => ({ ...f, title: '', start: minutesToHHMM(Math.min(DAY_END - 60, s + f.duration)) }));
            }}
          >
            <input
              className={`${inputClass} flex-1 min-w-[160px]`}
              placeholder={t('Block title, e.g. Deep work', 'ব্লকের নাম, যেমন গভীর কাজ')}
              value={blockForm.title}
              onChange={(e) => setBlockForm({ ...blockForm, title: e.target.value })}
            />
            <input type="time" className={`${inputClass} w-28`} value={blockForm.start} onChange={(e) => setBlockForm({ ...blockForm, start: e.target.value })} />
            <select
              className={`${inputClass} w-28`}
              value={blockForm.duration}
              onChange={(e) => setBlockForm({ ...blockForm, duration: Number(e.target.value) })}
            >
              {[15, 30, 45, 60, 90, 120, 180].map((d) => (
                <option key={d} value={d}>
                  {formatDuration(d)}
                </option>
              ))}
            </select>
            <Pill tone="primary" type="submit">
              <Plus className="w-3.5 h-3.5" /> {t('Add block', 'ব্লক যোগ')}
            </Pill>
          </InlineForm>
        </div>
      </LifeCard>

      <div className="grid lg:grid-cols-[1fr_340px] gap-5">
        <LifeCard
          title={t("Today's list", 'আজকের তালিকা')}
          subtitle={`${tasks.filter((x) => x.data.done).length} ${t('of', '/')} ${tasks.length} ${t('done', 'সম্পন্ন')}`}
          icon={ListTodo}
          tint="#EC4899"
        >
          <InlineForm
            onSubmit={() => {
              if (!taskTitle.trim()) return;
              void tasksLife.create('task', { title: taskTitle.trim(), done: false, starred: false }, today);
              setTaskTitle('');
            }}
          >
            <input
              className={`${inputClass} flex-1`}
              placeholder={t('Add a task and press Enter', 'কাজ লিখে Enter চাপুন')}
              value={taskTitle}
              onChange={(e) => setTaskTitle(e.target.value)}
            />
            <Pill tone="primary" type="submit">
              {t('Add', 'যোগ')}
            </Pill>
          </InlineForm>
          <ul className="mt-3 divide-y divide-[var(--border-subtle)]">
            {tasks.length === 0 && <Empty>{t('Nothing on the list. Enjoy!', 'তালিকা খালি। উপভোগ করুন!')}</Empty>}
            {tasks.map((task) => (
              <li key={task.id} className="flex items-center gap-3 py-2.5 group">
                <button
                  type="button"
                  aria-label={task.data.done ? 'Mark not done' : 'Mark done'}
                  onClick={() => void tasksLife.update(task.id, { ...task.data, done: !task.data.done })}
                  className={`w-5 h-5 rounded-md border-2 flex items-center justify-center shrink-0 transition-colors ${
                    task.data.done ? 'bg-[var(--status-success)] border-[var(--status-success)] text-white' : 'border-[var(--border-strong)]'
                  }`}
                >
                  {task.data.done && '✓'}
                </button>
                <span className={`flex-1 text-sm ${task.data.done ? 'line-through text-[var(--text-muted)]' : 'text-[var(--text-primary)]'}`}>
                  {task.data.title}
                  {task.itemDate && task.itemDate < today && (
                    <span className="ml-2 text-[10px] text-[var(--status-warning)]">{t('carried over', 'আগের দিনের')}</span>
                  )}
                </span>
                <button
                  type="button"
                  aria-label="Star"
                  onClick={() => void tasksLife.update(task.id, { ...task.data, starred: !task.data.starred })}
                  className={task.data.starred ? 'text-[#F59E0B]' : 'text-[var(--text-muted)] opacity-0 group-hover:opacity-100'}
                >
                  <Star className="w-4 h-4" fill={task.data.starred ? 'currentColor' : 'none'} />
                </button>
                <button
                  type="button"
                  aria-label="Delete task"
                  onClick={() => void tasksLife.remove(task.id)}
                  className="text-[var(--text-muted)] hover:text-[var(--status-danger)] opacity-0 group-hover:opacity-100"
                >
                  <Trash2 className="w-4 h-4" />
                </button>
              </li>
            ))}
          </ul>
        </LifeCard>

        <FocusTimer
          sessionsToday={focusSessions.length}
          onFocusComplete={(m, label) => void dayLife.create('focus', { minutes: m, label }, today)}
        />
      </div>
    </div>
  );
}
