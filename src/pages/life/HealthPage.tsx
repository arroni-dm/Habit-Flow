import React, { useState } from 'react';
import { Droplets, Footprints, Minus, Moon, Plus, RotateCcw, Settings2 } from 'lucide-react';
import { useDailyValue, useLifeClock, useLifeItems, useLifePrefs, useResetDaily, useT } from '../../lib/life.ts';
import { addDays, enumerateDates, getDayOfWeek } from '../../shared/dates.ts';
import { InlineForm, LifeCard, PageIntro, Pill, inputClass } from '../../components/life/ui.tsx';
import { GoalBarChart } from '../../components/life/charts.tsx';
import { Confetti, CountUp, motion, useGoalCelebration } from '../../components/life/motion.tsx';

const DAY_LETTERS = ['S', 'M', 'T', 'W', 'T', 'F', 'S'];

function WeekBars({
  dates,
  values,
  goal,
  color,
  name,
  format,
}: {
  dates: string[];
  values: number[];
  goal: number;
  color: string;
  name: string;
  format: (v: number) => string;
}) {
  const data = dates.map((d, i) => ({ label: `${DAY_LETTERS[getDayOfWeek(d)]} ${d.slice(8)}`, value: values[i] }));
  return <GoalBarChart data={data} name={name} goal={goal} color={color} format={format} height={170} />;
}

function Bottle({
  glasses,
  goal,
  onAdd,
  onRemove,
  onReset,
}: {
  glasses: number;
  goal: number;
  onAdd: () => void;
  onRemove: () => void;
  onReset: () => void;
}) {
  const fireKey = useGoalCelebration(glasses >= goal);
  const t = useT();
  const pct = Math.min(1, glasses / Math.max(1, goal));
  const [cheer, setCheer] = useState(0);
  return (
    <div className="flex flex-col items-center relative">
      <Confetti fireKey={fireKey} />
      <motion.button
        whileTap={{ scale: 0.94, rotate: -4 }}
        whileHover={{ rotate: 2 }}
        type="button"
        aria-label="Drink a glass"
        onClick={() => {
          onAdd();
          setCheer((c) => c + 1);
        }}
        className="relative hover:scale-[1.02] transition-transform"
      >
        <svg viewBox="0 0 120 220" className="w-36 h-64">
          <defs>
            <clipPath id="bottle-clip">
              <path d="M40 30 H80 V50 Q100 62 100 90 V200 Q100 212 88 212 H32 Q20 212 20 200 V90 Q20 62 40 50 Z" />
            </clipPath>
          </defs>
          <rect x="42" y="8" width="36" height="22" rx="5" fill="#2563EB" />
          <path d="M40 30 H80 V50 Q100 62 100 90 V200 Q100 212 88 212 H32 Q20 212 20 200 V90 Q20 62 40 50 Z" fill="#E0F2FE" opacity="0.5" stroke="#7DD3FC" strokeWidth="2" />
          <g clipPath="url(#bottle-clip)">
            <rect x="0" y={212 - pct * 170} width="120" height="220" fill="#38BDF8" style={{ transition: 'y 0.6s ease' }} />
            <path d={`M0 ${212 - pct * 170} q15 -6 30 0 t30 0 t30 0 t30 0 V${220} H0Z`} fill="#0EA5E9" opacity="0.6" style={{ transition: 'd 0.6s ease' }} />
          </g>
          <text x="60" y="140" textAnchor="middle" fontSize="22" fontWeight="700" fill="#0C4A6E">
            {glasses}/{goal}
          </text>
        </svg>
        {cheer > 0 && (
          <span key={cheer} className="absolute top-1/3 left-1/2 -translate-x-1/2 px-2 py-0.5 rounded-full bg-[#0C4A6E] text-white text-xs life-pop">
            {glasses >= goal ? t('Goal reached! 🎉', 'লক্ষ্য পূরণ! 🎉') : t('Ticked!', 'হয়েছে!')}
          </span>
        )}
      </motion.button>
      <div className="flex gap-1 mt-2 flex-wrap justify-center" aria-hidden="true">
        {Array.from({ length: goal }).map((_, i) => (
          <motion.span
            key={i}
            initial={false}
            animate={i < glasses ? { scale: [1, 1.4, 1], y: [0, -4, 0] } : { scale: 1, y: 0 }}
            transition={{ duration: 0.4 }}
          >
            <Droplets className="w-4 h-4" style={{ color: i < glasses ? '#0EA5E9' : 'var(--border-strong)' }} />
          </motion.span>
        ))}
      </div>
      <div className="flex gap-2 mt-3">
        <Pill onClick={onRemove}>
          <Minus className="w-3.5 h-3.5" />
        </Pill>
        <Pill tone="primary" onClick={onAdd}>
          <Plus className="w-3.5 h-3.5" /> {t('Glass', 'গ্লাস')}
        </Pill>
        <Pill onClick={onReset} title={t('Reset to 0', 'শূন্য করুন')}>
          <RotateCcw className="w-3.5 h-3.5" /> {t('Reset', 'রিসেট')}
        </Pill>
      </div>
    </div>
  );
}

function Hill({ progress }: { progress: number }) {
  const t = Math.min(1, progress);
  const x = 20 + t * 340;
  const y = 70 - Math.sin(t * Math.PI) * 45;
  return (
    <svg viewBox="0 0 380 100" className="w-full h-28 rounded-2xl" aria-hidden="true">
      <rect width="380" height="100" fill="#DCFCE7" />
      <path d="M20 70 Q 190 -20 360 70" fill="none" stroke="#16A34A" strokeWidth="3" />
      <path d="M20 70 Q 190 -20 360 70 V100 H20Z" fill="#86EFAC" opacity="0.6" />
      <g transform="translate(100 42)">
        <rect x="-8" y="-10" width="16" height="12" fill="#F87171" />
        <path d="M-10 -10 L0 -18 L10 -10Z" fill="#B91C1C" />
      </g>
      <circle cx="270" cy="36" r="7" fill="#15803D" />
      <rect x="269" y="40" width="2" height="8" fill="#78350F" />
      <g transform={`translate(${x} ${y - 10})`} style={{ transition: 'transform 0.8s ease' }}>
        <circle r="6" fill="#111827" />
        <circle r="2" cx="2" cy="-1" fill="#fff" />
      </g>
      <text x="360" y="92" textAnchor="end" fontSize="10" fill="#166534">🏁</text>
    </svg>
  );
}

export function HealthPage() {
  const t = useT();
  const { today } = useLifeClock();
  const { prefs, save } = useLifePrefs();
  const weekStart = addDays(today, -6);
  const life = useLifeItems(['water', 'steps', 'sleep'], { from: weekStart, to: today });
  const water = useDailyValue(life, 'water', today);
  const steps = useDailyValue(life, 'steps', today);
  const sleep = useDailyValue(life, 'sleep', today);
  const week = enumerateDates(weekStart, today);
  const valueOn = (module: 'water' | 'steps' | 'sleep', key: string, date: string) =>
    Number(life.items.find((i) => i.module === module && i.itemDate === date)?.data[key] || 0);

  const resetDaily = useResetDaily();
  const glasses = Number(water.data.glasses || 0);
  const stepsFire = useGoalCelebration(Number(steps.data.steps || 0) >= prefs.stepGoal);
  const stepCount = Number(steps.data.steps || 0);
  const [walk, setWalk] = useState('');
  const [sleepHours, setSleepHours] = useState('');
  const [showGoals, setShowGoals] = useState(false);

  return (
    <div className="space-y-5">
      <PageIntro eyebrow={t('Health', 'স্বাস্থ্য')} title={t('Drink up, walk on', 'পানি খান, হাঁটুন')}>
        <Pill onClick={() => setShowGoals((s) => !s)}>
          <Settings2 className="w-3.5 h-3.5" /> {t('Goals', 'লক্ষ্য')}
        </Pill>
      </PageIntro>

      {showGoals && (
        <div className="life-card p-4 grid sm:grid-cols-3 gap-3">
          <label className="text-xs text-[var(--text-secondary)]">
            {t('Water goal (glasses)', 'পানির লক্ষ্য (গ্লাস)')}
            <input type="number" min={1} max={30} className={`${inputClass} w-full`} value={prefs.waterGoal} onChange={(e) => save({ waterGoal: Math.max(1, Number(e.target.value)) })} />
          </label>
          <label className="text-xs text-[var(--text-secondary)]">
            {t('Step goal', 'হাঁটার লক্ষ্য')}
            <input type="number" min={500} step={500} className={`${inputClass} w-full`} value={prefs.stepGoal} onChange={(e) => save({ stepGoal: Math.max(500, Number(e.target.value)) })} />
          </label>
          <label className="text-xs text-[var(--text-secondary)]">
            {t('Sleep goal (hours)', 'ঘুমের লক্ষ্য (ঘণ্টা)')}
            <input type="number" min={4} max={12} step={0.5} className={`${inputClass} w-full`} value={prefs.sleepGoal} onChange={(e) => save({ sleepGoal: Number(e.target.value) })} />
          </label>
        </div>
      )}

      <div className="grid lg:grid-cols-[320px_1fr] gap-5">
        <LifeCard title={t('Water', 'পানি')} subtitle={t('Tap the bottle to log a glass', 'গ্লাস যোগ করতে বোতলে ট্যাপ করুন')} icon={Droplets} tint="#0EA5E9">
          <Bottle
            glasses={glasses}
            goal={prefs.waterGoal}
            onAdd={() => water.set({ glasses: glasses + 1 })}
            onRemove={() => water.set({ glasses: Math.max(0, glasses - 1) })}
            onReset={() => resetDaily(water, { glasses: 0 }, t('Water', 'পানি'))}
          />
        </LifeCard>

        <LifeCard
          title={t('Steps', 'হাঁটা')}
          subtitle={
            stepCount >= prefs.stepGoal
              ? t('You reached the finish flag!', 'আপনি ফিনিশ লাইনে পৌঁছেছেন!')
              : `${(prefs.stepGoal - stepCount).toLocaleString('en-IN')} ${t('more to the top', 'আরও বাকি')}`
          }
          icon={Footprints}
          tint="#22C55E"
          action={
            <InlineForm
              onSubmit={() => {
                const n = Number(walk);
                if (!n || n < 0) return;
                steps.set({ steps: stepCount + Math.round(n) });
                setWalk('');
              }}
            >
              <input type="number" min={1} className={`${inputClass} w-28`} placeholder={t('+ steps', '+ কদম')} value={walk} onChange={(e) => setWalk(e.target.value)} />
              <Pill tone="primary" type="submit">
                {t('Log a walk', 'হাঁটা যোগ')}
              </Pill>
              <Pill onClick={() => resetDaily(steps, { steps: 0 }, t('Steps', 'হাঁটা'))} title={t('Reset to 0', 'শূন্য করুন')}>
                <RotateCcw className="w-3.5 h-3.5" /> {t('Reset', 'রিসেট')}
              </Pill>
            </InlineForm>
          }
        >
          <div className="relative">
            <Confetti fireKey={stepsFire} />
          </div>
          <p className="life-serif text-5xl tabular-nums">
            <CountUp value={stepCount} /> <span className="text-base text-[var(--text-muted)]">/ {prefs.stepGoal.toLocaleString('en-IN')}</span>
          </p>
          <div className="my-3">
            <Hill progress={stepCount / prefs.stepGoal} />
          </div>
          <WeekBars
            dates={week}
            values={week.map((d) => valueOn('steps', 'steps', d))}
            goal={prefs.stepGoal}
            color="#22C55E"
            name={t('Steps', 'হাঁটা')}
            format={(v) => `${v.toLocaleString('en-IN')} steps`}
          />
        </LifeCard>
      </div>

      <LifeCard
        title={t('Sleep', 'ঘুম')}
        subtitle={t('How many hours did you sleep last night?', 'গত রাতে কত ঘণ্টা ঘুমিয়েছেন?')}
        icon={Moon}
        tint="#8B5CF6"
        action={
          <InlineForm
            onSubmit={() => {
              const n = Number(sleepHours);
              if (!n || n < 0 || n > 24) return;
              sleep.set({ hours: n });
              setSleepHours('');
            }}
          >
            <input type="number" min={0} max={24} step={0.5} className={`${inputClass} w-24`} placeholder={t('hours', 'ঘণ্টা')} value={sleepHours} onChange={(e) => setSleepHours(e.target.value)} />
            <Pill tone="primary" type="submit">
              {t('Save', 'সেভ')}
            </Pill>
          </InlineForm>
        }
      >
        <div className="grid md:grid-cols-[200px_1fr] gap-5 items-center">
          <div>
            <p className="life-serif text-5xl">{Number(sleep.data.hours || 0)}h</p>
            <p className="text-xs text-[var(--text-secondary)]">
              {t('7-day average', '৭ দিনের গড়')}:{' '}
              {(week.reduce((s, d) => s + valueOn('sleep', 'hours', d), 0) / Math.max(1, week.filter((d) => valueOn('sleep', 'hours', d) > 0).length)).toFixed(1)}h
            </p>
          </div>
          <WeekBars dates={week} values={week.map((d) => valueOn('sleep', 'hours', d))} goal={prefs.sleepGoal} color="#8B5CF6" name={t('Sleep', 'ঘুম')} format={(v) => `${v}h`} />
        </div>
      </LifeCard>
    </div>
  );
}
