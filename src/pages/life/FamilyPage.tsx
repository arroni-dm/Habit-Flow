import React, { useState } from 'react';
import { Cake, Plus, RefreshCw, Sprout, Trash2, X } from 'lucide-react';
import { PALETTE, daysBetween, daysUntilAnnual, shortDate, useLifeClock, useLifeItems, useT } from '../../lib/life.ts';
import { Empty, InlineForm, LifeCard, PageIntro, Pill, ProgressBar, inputClass } from '../../components/life/ui.tsx';

interface Birthday {
  name: string;
  date: string; // MM-DD
  year?: number;
}

interface Chore {
  title: string;
}

interface Plant {
  name: string;
  everyDays: number;
  lastWatered: string;
  kind: 'leafy' | 'cactus' | 'flower';
}

function CakeArt({ candles, lit }: { candles: number; lit: boolean }) {
  const n = Math.min(6, Math.max(1, candles));
  return (
    <svg viewBox="0 0 80 60" className="w-20 h-14 shrink-0" aria-hidden="true">
      {Array.from({ length: n }).map((_, i) => {
        const x = 16 + (i * 48) / Math.max(1, n - 1 || 1);
        return (
          <g key={i}>
            <rect x={x - 1.5} y="14" width="3" height="12" fill={PALETTE[i % PALETTE.length]} />
            {lit && <ellipse className="life-flame" cx={x} cy="10" rx="2.5" ry="4" fill="#FBBF24" />}
          </g>
        );
      })}
      <rect x="8" y="26" width="64" height="14" rx="3" fill="#FBCFE8" />
      <rect x="4" y="40" width="72" height="16" rx="3" fill="#F9A8D4" />
      <path d="M8 30 q4 4 8 0 t8 0 t8 0 t8 0 t8 0 t8 0 t8 0 t8 0" fill="none" stroke="#fff" strokeWidth="2" />
    </svg>
  );
}

function ChoreWheel({ chores, onRemove }: { chores: { id: number; title: string }[]; onRemove: (id: number) => void }) {
  const t = useT();
  const [rotation, setRotation] = useState(0);
  const [spinning, setSpinning] = useState(false);
  const [winner, setWinner] = useState<string | null>(null);
  const n = chores.length;
  const slice = 360 / Math.max(1, n);

  const spin = () => {
    if (n < 2 || spinning) return;
    const pick = Math.floor(Math.random() * n);
    // pointer is at top (0deg); bring the middle of slice `pick` to the top
    const target = 360 * 5 + (360 - (pick * slice + slice / 2));
    const next = rotation - (rotation % 360) + target;
    setSpinning(true);
    setWinner(null);
    setRotation(next);
    setTimeout(() => {
      setSpinning(false);
      setWinner(chores[pick].title);
    }, 3200);
  };

  const arc = (i: number) => {
    const a0 = ((i * slice - 90) * Math.PI) / 180;
    const a1 = (((i + 1) * slice - 90) * Math.PI) / 180;
    const large = slice > 180 ? 1 : 0;
    return `M100 100 L ${100 + 95 * Math.cos(a0)} ${100 + 95 * Math.sin(a0)} A 95 95 0 ${large} 1 ${100 + 95 * Math.cos(a1)} ${100 + 95 * Math.sin(a1)} Z`;
  };

  return (
    <div className="flex flex-col items-center">
      <div className="relative">
        <div className="absolute left-1/2 -translate-x-1/2 -top-1 z-10 w-0 h-0 border-l-[10px] border-r-[10px] border-t-[16px] border-l-transparent border-r-transparent border-t-[var(--text-primary)]" />
        <svg
          viewBox="0 0 200 200"
          className="w-64 h-64"
          style={{ transform: `rotate(${rotation}deg)`, transition: spinning ? 'transform 3.2s cubic-bezier(0.15, 0.85, 0.2, 1)' : 'none' }}
        >
          {n === 0 && <circle cx="100" cy="100" r="95" fill="var(--bg-surface)" />}
          {n === 1 && <circle cx="100" cy="100" r="95" fill={PALETTE[0]} />}
          {n > 1 &&
            chores.map((c, i) => {
              const mid = ((i + 0.5) * slice * Math.PI) / 180;
              return (
                <g key={c.id}>
                  <path d={arc(i)} fill={PALETTE[i % PALETTE.length]} stroke="#fff" strokeWidth="1.5" />
                  <text
                    x={100 + 58 * Math.sin(mid)}
                    y={100 - 58 * Math.cos(mid)}
                    fill="#fff"
                    fontSize="9"
                    fontWeight="700"
                    textAnchor="middle"
                    dominantBaseline="middle"
                    transform={`rotate(${(i + 0.5) * slice} ${100 + 58 * Math.sin(mid)} ${100 - 58 * Math.cos(mid)})`}
                  >
                    {c.title.slice(0, 12)}
                  </text>
                </g>
              );
            })}
          <circle cx="100" cy="100" r="16" fill="var(--bg-panel)" stroke="#fff" strokeWidth="3" />
        </svg>
      </div>
      <p className="text-sm mt-2 h-6 text-center">
        {spinning ? t('Round and round it goes…', 'ঘুরছে তো ঘুরছেই…') : winner ? `🎉 ${winner}!` : ''}
      </p>
      <Pill tone="primary" onClick={spin}>
        <RefreshCw className={`w-3.5 h-3.5 ${spinning ? 'animate-spin' : ''}`} /> {n < 2 ? t('Add 2+ chores', '২টির বেশি কাজ যোগ করুন') : t('Spin', 'ঘোরান')}
      </Pill>
      <div className="flex flex-wrap gap-1.5 mt-3 justify-center">
        {chores.map((c) => (
          <span key={c.id} className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-xs bg-[var(--bg-surface)]">
            {c.title}
            <button type="button" aria-label={`Remove ${c.title}`} onClick={() => onRemove(c.id)} className="text-[var(--text-muted)] hover:text-[var(--status-danger)]">
              <X className="w-3 h-3" />
            </button>
          </span>
        ))}
      </div>
    </div>
  );
}

function PlantArt({ kind, thirsty }: { kind: Plant['kind']; thirsty: boolean }) {
  const leaf = thirsty ? '#A3A35C' : '#22C55E';
  return (
    <svg viewBox="0 0 80 90" className={`w-20 h-24 ${thirsty ? '' : 'life-sway'}`} aria-hidden="true">
      {kind === 'cactus' ? (
        <g fill={leaf}>
          <rect x="33" y="20" width="14" height="45" rx="7" />
          <rect x="20" y="32" width="10" height="20" rx="5" />
          <rect x="50" y="28" width="10" height="18" rx="5" />
          <circle cx="40" cy="18" r="4" fill="#F472B6" />
        </g>
      ) : kind === 'flower' ? (
        <g>
          <rect x="39" y="25" width="2" height="40" fill={leaf} />
          <ellipse cx="32" cy="48" rx="8" ry="4" fill={leaf} />
          {[0, 72, 144, 216, 288].map((a) => (
            <ellipse key={a} cx="40" cy="14" rx="5" ry="9" fill="#F472B6" transform={`rotate(${a} 40 22)`} />
          ))}
          <circle cx="40" cy="22" r="4" fill="#FBBF24" />
        </g>
      ) : (
        <g fill={leaf} transform={thirsty ? 'rotate(8 40 65)' : undefined}>
          <rect x="39" y="25" width="2" height="40" />
          <ellipse cx="28" cy="30" rx="12" ry="6" transform="rotate(-30 28 30)" />
          <ellipse cx="52" cy="26" rx="12" ry="6" transform="rotate(30 52 26)" />
          <ellipse cx="40" cy="16" rx="7" ry="10" />
        </g>
      )}
      <path d="M18 62 H62 L57 88 H23 Z" fill="#C2410C" />
      <rect x="16" y="60" width="48" height="6" rx="2" fill="#EA580C" />
    </svg>
  );
}

export function FamilyPage() {
  const t = useT();
  const { today, language } = useLifeClock();
  const life = useLifeItems(['birthday', 'chore', 'plant']);
  const [hovered, setHovered] = useState<number | null>(null);
  const [bForm, setBForm] = useState({ name: '', date: '' });
  const [chore, setChore] = useState('');
  const [pForm, setPForm] = useState({ name: '', everyDays: '4', kind: 'leafy' as Plant['kind'] });
  const [thanks, setThanks] = useState<number | null>(null);

  const birthdays = life
    .byModule<Birthday>('birthday')
    .map((b) => ({ ...b, next: daysUntilAnnual(b.data.date, today) }))
    .sort((a, b) => a.next.days - b.next.days);
  const plants = life.byModule<Plant>('plant');

  return (
    <div className="space-y-5">
      <PageIntro eyebrow={t('Family', 'পরিবার')} title={t('The people & things you care for', 'যাদের যত্ন নেন')} />

      <div className="grid lg:grid-cols-2 gap-5">
        <LifeCard title={t('Birthdays', 'জন্মদিন')} subtitle={t('Hover a cake to light it', 'কেকে মাউস রাখলে মোমবাতি জ্বলবে')} icon={Cake} tint="#EC4899">
          <ul className="divide-y divide-[var(--border-subtle)]">
            {birthdays.length === 0 && <Empty>{t('Add someone special below.', 'নিচে প্রিয়জনকে যোগ করুন।')}</Empty>}
            {birthdays.map((b) => {
              const turns = b.data.year ? Number(b.next.date.slice(0, 4)) - b.data.year : null;
              return (
                <li
                  key={b.id}
                  className="flex items-center gap-4 py-3 group"
                  onMouseEnter={() => setHovered(b.id)}
                  onMouseLeave={() => setHovered(null)}
                >
                  <CakeArt candles={turns ? Math.ceil(turns / 10) : 3} lit={hovered === b.id || b.next.days === 0} />
                  <div className="flex-1 min-w-0">
                    <p className="life-serif text-xl truncate">{b.data.name}</p>
                    <p className="text-xs text-[var(--text-secondary)]">
                      {shortDate(b.next.date, language)}
                      {turns !== null && ` · ${t('turns', 'বয়স হবে')} ${turns}`}
                    </p>
                  </div>
                  <div className="text-right">
                    <p className="life-serif text-3xl text-[#EC4899]">{b.next.days === 0 ? '🎂' : b.next.days}</p>
                    <p className="text-[10px] text-[var(--text-muted)]">{b.next.days === 0 ? t('today!', 'আজ!') : t('days', 'দিন')}</p>
                  </div>
                  <button type="button" aria-label="Delete birthday" className="opacity-0 group-hover:opacity-100 text-[var(--text-muted)] hover:text-[var(--status-danger)]" onClick={() => void life.remove(b.id)}>
                    <Trash2 className="w-4 h-4" />
                  </button>
                </li>
              );
            })}
          </ul>
          <InlineForm
            onSubmit={() => {
              if (!bForm.name.trim() || !bForm.date) return;
              const [yy, mm, dd] = bForm.date.split('-');
              void life.create('birthday', { name: bForm.name.trim(), date: `${mm}-${dd}`, year: Number(yy) > 1900 ? Number(yy) : undefined });
              setBForm({ name: '', date: '' });
            }}
          >
            <input className={`${inputClass} flex-1 min-w-[120px] mt-3`} placeholder={t('Name', 'নাম')} value={bForm.name} onChange={(e) => setBForm({ ...bForm, name: e.target.value })} />
            <input type="date" className={`${inputClass} w-40 mt-3`} value={bForm.date} onChange={(e) => setBForm({ ...bForm, date: e.target.value })} />
            <Pill tone="primary" type="submit">
              <Plus className="w-3.5 h-3.5" /> {t('Add', 'যোগ')}
            </Pill>
          </InlineForm>
        </LifeCard>

        <LifeCard title={t('Chore wheel', 'কাজের চাকা')} subtitle={t('Nobody wants the bathroom. Let the wheel decide.', 'কেউ বাথরুম পরিষ্কার করতে চায় না। চাকাই ঠিক করুক।')} icon={RefreshCw} tint="#8B5CF6">
          <ChoreWheel chores={life.byModule<Chore>('chore').map((c) => ({ id: c.id, title: c.data.title }))} onRemove={(id) => void life.remove(id)} />
          <InlineForm
            onSubmit={() => {
              if (!chore.trim()) return;
              void life.create('chore', { title: chore.trim() });
              setChore('');
            }}
          >
            <input className={`${inputClass} flex-1 mt-3`} placeholder={t('Add a chore, e.g. Dishes', 'কাজ যোগ করুন, যেমন থালা ধোয়া')} value={chore} onChange={(e) => setChore(e.target.value)} />
          </InlineForm>
        </LifeCard>
      </div>

      <LifeCard
        title={t('Plants', 'গাছ')}
        subtitle={`${plants.filter((p) => daysBetween(p.data.lastWatered, today) >= p.data.everyDays).length} ${t('thirsty. Tap a pot to water it.', 'টি তৃষ্ণার্ত। পানি দিতে টবে ট্যাপ করুন।')}`}
        icon={Sprout}
        tint="#22C55E"
      >
        <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-5 gap-3">
          {plants.map((p) => {
            const since = daysBetween(p.data.lastWatered, today);
            const due = p.data.everyDays - since;
            const thirsty = due <= 0;
            return (
              <div key={p.id} className="relative rounded-2xl bg-[var(--bg-surface)] p-3 flex flex-col items-center group">
                <button type="button" aria-label="Delete plant" className="absolute top-2 right-2 opacity-0 group-hover:opacity-100 text-[var(--text-muted)] hover:text-[var(--status-danger)]" onClick={() => void life.remove(p.id)}>
                  <Trash2 className="w-3.5 h-3.5" />
                </button>
                <button
                  type="button"
                  aria-label={`Water ${p.data.name}`}
                  onClick={() => {
                    void life.update(p.id, { ...p.data, lastWatered: today });
                    setThanks(p.id);
                    setTimeout(() => setThanks((x) => (x === p.id ? null : x)), 1800);
                  }}
                  className="relative"
                >
                  <PlantArt kind={p.data.kind} thirsty={thirsty} />
                  {thanks === p.id && (
                    <span className="absolute -top-2 left-1/2 -translate-x-1/2 whitespace-nowrap px-2 py-0.5 rounded-full bg-[#111827] text-white text-[10px] life-pop">
                      {p.data.name} {t('says thanks', 'ধন্যবাদ জানাচ্ছে')}
                    </span>
                  )}
                </button>
                <p className="life-serif text-lg">{p.data.name}</p>
                <p className={`text-[11px] ${thirsty ? 'text-[var(--status-warning)] font-semibold' : 'text-[var(--text-secondary)]'}`}>
                  {thirsty ? t('Thirsty!', 'পানি চাই!') : `${t('Water in', 'পানি দিন')} ${due} ${t('days', 'দিনে')}`}
                </p>
                <div className="w-full mt-2">
                  <ProgressBar value={Math.max(0, (due / p.data.everyDays) * 100)} color={thirsty ? 'var(--status-warning)' : '#0EA5E9'} />
                </div>
              </div>
            );
          })}
          <div className="rounded-2xl border-2 border-dashed border-[var(--border-subtle)] p-3 flex flex-col gap-2 justify-center">
            <input className={`${inputClass} w-full`} placeholder={t('Plant name', 'গাছের নাম')} value={pForm.name} onChange={(e) => setPForm({ ...pForm, name: e.target.value })} />
            <select className={`${inputClass} w-full`} value={pForm.kind} onChange={(e) => setPForm({ ...pForm, kind: e.target.value as Plant['kind'] })}>
              <option value="leafy">{t('Leafy', 'পাতাবাহার')}</option>
              <option value="cactus">{t('Cactus', 'ক্যাকটাস')}</option>
              <option value="flower">{t('Flower', 'ফুল')}</option>
            </select>
            <label className="text-[11px] text-[var(--text-secondary)]">
              {t('Water every (days)', 'কত দিন পর পর পানি')}
              <input type="number" min={1} max={60} className={`${inputClass} w-full`} value={pForm.everyDays} onChange={(e) => setPForm({ ...pForm, everyDays: e.target.value })} />
            </label>
            <Pill
              tone="primary"
              onClick={() => {
                if (!pForm.name.trim()) return;
                void life.create('plant', { name: pForm.name.trim(), everyDays: Math.max(1, Number(pForm.everyDays) || 4), lastWatered: today, kind: pForm.kind });
                setPForm({ name: '', everyDays: '4', kind: 'leafy' });
              }}
            >
              <Plus className="w-3.5 h-3.5" /> {t('Add plant', 'গাছ যোগ')}
            </Pill>
          </div>
        </div>
      </LifeCard>
    </div>
  );
}
