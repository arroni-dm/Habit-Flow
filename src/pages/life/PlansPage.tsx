import React, { useState } from 'react';
import { Flag, Mountain, Plane, Plus, Target, Trash2, X } from 'lucide-react';
import { PALETTE, daysBetween, shortDate, useLifeClock, useLifeItems, useT } from '../../lib/life.ts';
import type { LifeItem } from '../../shared/types.ts';
import { Empty, InlineForm, LifeCard, PageIntro, Pill, ProgressBar, inputClass } from '../../components/life/ui.tsx';

interface Check {
  text: string;
  done: boolean;
}

interface Climb {
  title: string;
  color: string;
  dueDate?: string;
  milestones: Check[];
}

interface Trip {
  title: string;
  place: string;
  date: string;
  color: string;
  checklist: Check[];
}

const progressOf = (list: Check[]) => (list.length ? (list.filter((m) => m.done).length / list.length) * 100 : 0);

function Checklist({
  items,
  onChange,
  placeholder,
}: {
  items: Check[];
  onChange: (next: Check[]) => void;
  placeholder: string;
}) {
  const [text, setText] = useState('');
  return (
    <div onClick={(e) => e.stopPropagation()}>
      <ul className="space-y-1.5">
        {items.map((m, i) => (
          <li key={i} className="flex items-center gap-2 text-sm group">
            <input
              type="checkbox"
              checked={m.done}
              onChange={() => onChange(items.map((x, j) => (j === i ? { ...x, done: !x.done } : x)))}
              className="w-4 h-4 accent-[var(--accent-lime)]"
            />
            <span className={`flex-1 ${m.done ? 'line-through text-[var(--text-muted)]' : ''}`}>{m.text}</span>
            <button
              type="button"
              aria-label="Remove"
              className="opacity-0 group-hover:opacity-100 text-[var(--text-muted)] hover:text-[var(--status-danger)]"
              onClick={() => onChange(items.filter((_, j) => j !== i))}
            >
              <X className="w-3.5 h-3.5" />
            </button>
          </li>
        ))}
      </ul>
      <InlineForm
        onSubmit={() => {
          if (!text.trim()) return;
          onChange([...items, { text: text.trim(), done: false }]);
          setText('');
        }}
      >
        <input className={`${inputClass} flex-1 mt-2`} placeholder={placeholder} value={text} onChange={(e) => setText(e.target.value)} />
      </InlineForm>
    </div>
  );
}

function MountainView({
  goals,
  selected,
  onSelect,
}: {
  goals: LifeItem<Climb>[];
  selected: number | null;
  onSelect: (id: number) => void;
}) {
  // A trail from base (left) to summit (center-right); flags sit along it by progress.
  const point = (p: number) => {
    const t = p / 100;
    const x = 40 + t * 250 + Math.sin(t * Math.PI * 3) * 22;
    const y = 270 - t * 215;
    return { x, y };
  };
  const trail = Array.from({ length: 41 }, (_, i) => point((i / 40) * 100));
  return (
    <svg viewBox="0 0 400 300" className="w-full h-auto rounded-2xl" role="img" aria-label="Goal mountain">
      <defs>
        <linearGradient id="skyg" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="#8EC5FF" />
          <stop offset="1" stopColor="#E0F0FF" />
        </linearGradient>
      </defs>
      <rect width="400" height="300" fill="url(#skyg)" />
      <g className="life-float" fill="#fff" opacity="0.9">
        <ellipse cx="80" cy="50" rx="28" ry="10" />
        <ellipse cx="330" cy="80" rx="34" ry="11" />
      </g>
      <path d="M-10 300 L 150 120 L 200 160 L 290 50 L 410 300 Z" fill="#6B7A99" />
      <path d="M290 50 L 268 95 L 282 88 L 292 100 L 304 86 L 316 98 Z" fill="#fff" />
      <path d="M-10 300 L 150 120 L 175 150 L 120 300 Z" fill="#7D8CAB" opacity="0.6" />
      <path d="M0 300 Q 120 250 220 280 T 400 270 V300 Z" fill="#5FAF6B" />
      <polyline points={trail.map((p) => `${p.x},${p.y}`).join(' ')} fill="none" stroke="#fff" strokeWidth="2" strokeDasharray="4 5" opacity="0.8" />
      {goals.map((g) => {
        const p = point(progressOf(g.data.milestones));
        const active = selected === g.id;
        return (
          <g key={g.id} transform={`translate(${p.x},${p.y})`} className="cursor-pointer" onClick={() => onSelect(g.id)}>
            <line x1="0" y1="0" x2="0" y2="-26" stroke="#333" strokeWidth="1.5" />
            <path d="M0 -26 L 18 -20 L 0 -14 Z" fill={g.data.color} />
            <circle r={active ? 5 : 3.5} fill="#fff" stroke={g.data.color} strokeWidth="2" />
            <text x="6" y="-30" fontSize="9" fontWeight="700" fill="#1f2937">
              {Math.round(progressOf(g.data.milestones))}% · {g.data.title.slice(0, 16)}
            </text>
          </g>
        );
      })}
    </svg>
  );
}

export function PlansPage({ onNavigate }: { onNavigate: (route: any) => void }) {
  const t = useT();
  const { today, language } = useLifeClock();
  const life = useLifeItems(['climb', 'trip']);
  const goals = life.byModule<Climb>('climb');
  const trips = life.byModule<Trip>('trip').sort((a, b) => a.data.date.localeCompare(b.data.date));

  const [selected, setSelected] = useState<number | null>(null);
  const current = goals.find((g) => g.id === selected) ?? goals[0];
  const [goalForm, setGoalForm] = useState({ title: '', dueDate: '' });
  const [tripForm, setTripForm] = useState({ title: '', place: '', date: '' });
  const [flipped, setFlipped] = useState<Record<number, boolean>>({});

  return (
    <div className="space-y-5">
      <PageIntro eyebrow={t('Plans', 'পরিকল্পনা')} title={t('Climb your goals', 'লক্ষ্যের চূড়ায় উঠুন')}>
        <Pill onClick={() => onNavigate('/goals')}>
          <Target className="w-3.5 h-3.5" /> {t('Habit goals', 'হ্যাবিট লক্ষ্য')}
        </Pill>
      </PageIntro>

      <LifeCard
        title={t('Goals mountain', 'লক্ষ্যের পাহাড়')}
        subtitle={t('Each flag climbs as you tick milestones. Tap a flag.', 'মাইলস্টোন শেষ করলে পতাকা উপরে ওঠে। পতাকায় ট্যাপ করুন।')}
        icon={Mountain}
        tint="#6366F1"
      >
        <div className="grid lg:grid-cols-[1.3fr_1fr] gap-5">
          <MountainView goals={goals} selected={current?.id ?? null} onSelect={setSelected} />
          <div className="space-y-4">
            <div className="flex flex-wrap gap-1.5">
              {goals.map((g) => (
                <button
                  key={g.id}
                  type="button"
                  onClick={() => setSelected(g.id)}
                  className={`px-2.5 py-1 rounded-full text-xs font-semibold border ${
                    current?.id === g.id ? 'text-white border-transparent' : 'border-[var(--border-subtle)] text-[var(--text-secondary)]'
                  }`}
                  style={current?.id === g.id ? { background: g.data.color } : undefined}
                >
                  {g.data.title}
                </button>
              ))}
            </div>
            {current ? (
              <div className="rounded-2xl bg-[var(--bg-surface)] p-4">
                <div className="flex items-start justify-between gap-2">
                  <div>
                    <h3 className="life-serif text-2xl">{current.data.title}</h3>
                    {current.data.dueDate && (
                      <p className="text-xs text-[var(--text-secondary)]">
                        {t('Due', 'শেষ তারিখ')} {shortDate(current.data.dueDate, language)} ·{' '}
                        {daysBetween(today, current.data.dueDate)} {t('days left', 'দিন বাকি')}
                      </p>
                    )}
                  </div>
                  <Pill
                    tone="danger"
                    onClick={() => {
                      void life.remove(current.id);
                      setSelected(null);
                    }}
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                  </Pill>
                </div>
                <div className="my-3">
                  <ProgressBar value={progressOf(current.data.milestones)} color={current.data.color} />
                </div>
                <Checklist
                  items={current.data.milestones}
                  placeholder={t('Add a milestone…', 'মাইলস্টোন যোগ করুন…')}
                  onChange={(milestones) => void life.update(current.id, { ...current.data, milestones })}
                />
              </div>
            ) : (
              <Empty>{t('Add your first big goal below.', 'নিচে আপনার প্রথম বড় লক্ষ্য যোগ করুন।')}</Empty>
            )}
            <InlineForm
              onSubmit={() => {
                if (!goalForm.title.trim()) return;
                void life.create('climb', {
                  title: goalForm.title.trim(),
                  dueDate: goalForm.dueDate || undefined,
                  color: PALETTE[goals.length % PALETTE.length],
                  milestones: [],
                });
                setGoalForm({ title: '', dueDate: '' });
              }}
            >
              <input
                className={`${inputClass} flex-1 min-w-[140px]`}
                placeholder={t('New goal, e.g. Run a half marathon', 'নতুন লক্ষ্য, যেমন হাফ ম্যারাথন')}
                value={goalForm.title}
                onChange={(e) => setGoalForm({ ...goalForm, title: e.target.value })}
              />
              <input type="date" className={`${inputClass} w-40`} value={goalForm.dueDate} onChange={(e) => setGoalForm({ ...goalForm, dueDate: e.target.value })} />
              <Pill tone="primary" type="submit">
                <Flag className="w-3.5 h-3.5" /> {t('Plant flag', 'পতাকা গাড়ুন')}
              </Pill>
            </InlineForm>
          </div>
        </div>
      </LifeCard>

      <LifeCard
        title={t('Trips & events', 'ভ্রমণ ও ইভেন্ট')}
        subtitle={t('Tap a postcard to flip it to the packing list', 'পোস্টকার্ডে ট্যাপ করে প্যাকিং তালিকা দেখুন')}
        icon={Plane}
        tint="#EC4899"
      >
        <div className="grid sm:grid-cols-2 xl:grid-cols-3 gap-4">
          {trips.map((trip) => {
            const days = daysBetween(today, trip.data.date);
            const isFlipped = !!flipped[trip.id];
            return (
              <div
                key={trip.id}
                className={`life-flip h-64 cursor-pointer ${isFlipped ? 'is-flipped' : ''}`}
                onClick={() => setFlipped((f) => ({ ...f, [trip.id]: !f[trip.id] }))}
              >
                <div className="life-flip-inner h-full">
                  <div
                    className="life-flip-face h-full rounded-2xl p-5 text-white flex flex-col justify-between overflow-hidden relative"
                    style={{ background: `linear-gradient(160deg, ${trip.data.color}, #F9A8D4)` }}
                  >
                    <div className="absolute -right-6 top-10 w-28 h-28 rounded-full bg-[#FDE68A] opacity-90" />
                    <span className="relative self-start px-2.5 py-1 rounded-full bg-white/25 text-xs font-semibold backdrop-blur">{trip.data.place || trip.data.title}</span>
                    <div className="relative">
                      <p className="life-serif text-5xl">
                        {days >= 0 ? days : '✓'} <span className="text-xl">{days >= 0 ? t('days', 'দিন') : t('done', 'শেষ')}</span>
                      </p>
                      <p className="text-sm opacity-95">{trip.data.title}</p>
                      <p className="text-[11px] opacity-80">
                        {shortDate(trip.data.date, language)} · {trip.data.checklist.filter((c) => c.done).length}/{trip.data.checklist.length}{' '}
                        {t('packed', 'গোছানো')}
                      </p>
                    </div>
                  </div>
                  <div className="life-flip-face life-flip-back h-full rounded-2xl p-4 bg-[var(--bg-surface)] border border-[var(--border-subtle)] overflow-y-auto">
                    <div className="flex items-center justify-between mb-2">
                      <p className="font-semibold text-sm">{trip.data.title}</p>
                      <button
                        type="button"
                        aria-label="Delete trip"
                        className="text-[var(--text-muted)] hover:text-[var(--status-danger)]"
                        onClick={(e) => {
                          e.stopPropagation();
                          void life.remove(trip.id);
                        }}
                      >
                        <Trash2 className="w-4 h-4" />
                      </button>
                    </div>
                    <Checklist
                      items={trip.data.checklist}
                      placeholder={t('Add item to pack…', 'গোছানোর জিনিস যোগ করুন…')}
                      onChange={(checklist) => void life.update(trip.id, { ...trip.data, checklist })}
                    />
                    <p className="text-[11px] text-[var(--text-muted)] mt-3">{t('Tap empty space to flip back', 'ফিরে যেতে খালি জায়গায় ট্যাপ করুন')}</p>
                  </div>
                </div>
              </div>
            );
          })}
          <div className="rounded-2xl border-2 border-dashed border-[var(--border-subtle)] p-4 flex flex-col justify-center gap-2 h-64">
            <p className="text-sm font-semibold">{t('New trip or event', 'নতুন ভ্রমণ বা ইভেন্ট')}</p>
            <input className={`${inputClass} w-full`} placeholder={t('Title, e.g. Cox’s Bazar trip', 'নাম, যেমন কক্সবাজার ভ্রমণ')} value={tripForm.title} onChange={(e) => setTripForm({ ...tripForm, title: e.target.value })} />
            <input className={`${inputClass} w-full`} placeholder={t('Place', 'স্থান')} value={tripForm.place} onChange={(e) => setTripForm({ ...tripForm, place: e.target.value })} />
            <input type="date" className={`${inputClass} w-full`} value={tripForm.date} onChange={(e) => setTripForm({ ...tripForm, date: e.target.value })} />
            <Pill
              tone="primary"
              onClick={() => {
                if (!tripForm.title.trim() || !tripForm.date) return;
                void life.create('trip', {
                  title: tripForm.title.trim(),
                  place: tripForm.place.trim(),
                  date: tripForm.date,
                  color: PALETTE[(trips.length + 3) % PALETTE.length],
                  checklist: [],
                });
                setTripForm({ title: '', place: '', date: '' });
              }}
            >
              <Plus className="w-3.5 h-3.5" /> {t('Add postcard', 'পোস্টকার্ড যোগ')}
            </Pill>
          </div>
        </div>
      </LifeCard>
    </div>
  );
}
