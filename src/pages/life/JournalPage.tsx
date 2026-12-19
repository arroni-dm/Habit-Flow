import React, { useEffect, useMemo, useState } from 'react';
import { Flower2, Grid3x3, NotebookPen } from 'lucide-react';
import { PALETTE, formatDuration, shortDate, useDailyValue, useLifeClock, useLifeItems, useT } from '../../lib/life.ts';
import { addDays, enumerateDates, getDaysInMonth, getStartOfWeek } from '../../shared/dates.ts';
import { LifeCard, PageIntro, Pill, inputClass } from '../../components/life/ui.tsx';

const MOODS = [
  { v: 1, emoji: '😞', en: 'Awful', bn: 'খুব খারাপ', color: '#EF4444' },
  { v: 2, emoji: '😕', en: 'Low', bn: 'মন খারাপ', color: '#F97316' },
  { v: 3, emoji: '😐', en: 'Okay', bn: 'মোটামুটি', color: '#FACC15' },
  { v: 4, emoji: '🙂', en: 'Good', bn: 'ভালো', color: '#22C55E' },
  { v: 5, emoji: '😄', en: 'Great', bn: 'দারুণ', color: '#3B82F6' },
];

function Flower({ color, delay }: { color: string; delay: number }) {
  return (
    <svg viewBox="0 0 30 70" className="w-7 h-16 life-sway" style={{ animationDelay: `${delay}s` }} aria-hidden="true">
      <rect x="14" y="22" width="2" height="48" fill="#16A34A" />
      <ellipse cx="9" cy="48" rx="6" ry="3" fill="#22C55E" />
      {[0, 60, 120, 180, 240, 300].map((a) => (
        <ellipse key={a} cx="15" cy="9" rx="4" ry="7" fill={color} transform={`rotate(${a} 15 16)`} />
      ))}
      <circle cx="15" cy="16" r="4" fill="#FBBF24" />
    </svg>
  );
}

export function JournalPage({ onNavigate }: { onNavigate: (route: any) => void }) {
  const t = useT();
  const { today, language, user } = useLifeClock();
  const year = Number(today.slice(0, 4));
  const life = useLifeItems(['journal'], { from: `${year}-01-01`, to: `${year}-12-31` });
  const weekStart = getStartOfWeek(today, user?.weekStartPreference ?? 1);
  const week = enumerateDates(weekStart, addDays(weekStart, 6));
  const focus = useLifeItems(['focus'], { from: weekStart, to: addDays(weekStart, 6) });
  const entry = useDailyValue(life, 'journal', today);
  const [note, setNote] = useState('');
  const [hover, setHover] = useState<string | null>(null);

  useEffect(() => {
    setNote(String(entry.data.note || ''));
    // reload note when today's entry arrives from the server
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [entry.item?.id]);

  const moodByDate = useMemo(() => {
    const map = new Map<string, { mood: number; note?: string }>();
    for (const i of life.items) if (i.itemDate) map.set(i.itemDate, i.data as any);
    return map;
  }, [life.items]);

  const counts = MOODS.map((m) => [...moodByDate.values()].filter((x) => x.mood === m.v).length);
  const focusByDay = week.map((d) => focus.items.filter((f) => f.itemDate === d));
  const focusMinutes = focus.items.reduce((s, f) => s + Number(f.data.minutes || 0), 0);
  const recent = [...life.items].filter((i) => i.data.note).sort((a, b) => (b.itemDate || '').localeCompare(a.itemDate || '')).slice(0, 5);
  const monthNames = Array.from({ length: 12 }, (_, i) =>
    new Date(Date.UTC(year, i, 1)).toLocaleDateString(language === 'bn' ? 'bn-BD' : 'en-GB', { month: 'short', timeZone: 'UTC' })
  );
  const hoverInfo = hover ? moodByDate.get(hover) : undefined;

  return (
    <div className="space-y-5">
      <PageIntro eyebrow={t('Journal', 'জার্নাল')} title={t('How was today?', 'আজকের দিন কেমন গেল?')} />

      <div className="grid lg:grid-cols-[1fr_1fr] gap-5">
        <LifeCard title={t("Today's entry", 'আজকের লেখা')} subtitle={shortDate(today, language)} icon={NotebookPen} tint="#F59E0B">
          <div className="flex gap-2 flex-wrap">
            {MOODS.map((m) => {
              const active = Number(entry.data.mood) === m.v;
              return (
                <button
                  key={m.v}
                  type="button"
                  onClick={() => entry.set({ mood: m.v, note })}
                  className={`flex flex-col items-center gap-1 px-3 py-2 rounded-xl border-2 transition-all ${active ? 'scale-105' : 'border-transparent bg-[var(--bg-surface)] hover:scale-105'}`}
                  style={active ? { borderColor: m.color, background: `${m.color}22` } : undefined}
                >
                  <span className="text-2xl">{m.emoji}</span>
                  <span className="text-[11px] font-semibold">{t(m.en, m.bn)}</span>
                </button>
              );
            })}
          </div>
          <textarea
            className={`${inputClass} w-full mt-3 min-h-[120px] resize-y`}
            placeholder={t('What happened today? What are you grateful for?', 'আজ কী হলো? কিসের জন্য কৃতজ্ঞ?')}
            value={note}
            onChange={(e) => setNote(e.target.value)}
          />
          <div className="flex justify-end mt-2">
            <Pill tone="primary" onClick={() => entry.set({ mood: Number(entry.data.mood) || 3, note: note.trim() })}>
              {t('Save entry', 'সেভ করুন')}
            </Pill>
          </div>
          {recent.length > 0 && (
            <ul className="mt-4 space-y-2">
              {recent.map((r) => (
                <li key={r.id} className="text-sm border-l-4 pl-3" style={{ borderColor: MOODS[(Number(r.data.mood) || 3) - 1].color }}>
                  <span className="text-[11px] text-[var(--text-muted)] font-mono-num">{r.itemDate && shortDate(r.itemDate, language)}</span>
                  <p className="line-clamp-2 text-[var(--text-secondary)]">{r.data.note}</p>
                </li>
              ))}
            </ul>
          )}
        </LifeCard>

        <LifeCard
          title={t('Focus garden', 'ফোকাস বাগান')}
          subtitle={`${formatDuration(focusMinutes)} ${t('focused this week · every session plants a flower', 'এ সপ্তাহে ফোকাস · প্রতি সেশনে একটি ফুল')}`}
          icon={Flower2}
          tint="#22C55E"
          action={
            <Pill onClick={() => onNavigate('/life/today')}>
              🌱 {t('Plant a seed', 'বীজ বুনুন')}
            </Pill>
          }
        >
          <div className="relative rounded-2xl overflow-hidden" style={{ background: 'linear-gradient(180deg,#E0F2FE 0%,#F0FDF4 70%)' }}>
            <div className="absolute right-6 top-4 w-12 h-12 rounded-full bg-[#FDE047] shadow-[0_0_40px_10px_#FDE04788]" />
            <div className="grid grid-cols-7 items-end h-56 px-2 pt-10">
              {focusByDay.map((sessions, i) => (
                <div key={week[i]} className="flex flex-wrap-reverse justify-center items-end h-full content-start">
                  {sessions.slice(0, 6).map((s, j) => (
                    <Flower key={s.id} color={PALETTE[(i + j) % PALETTE.length]} delay={j * 0.3} />
                  ))}
                </div>
              ))}
            </div>
            <div className="h-3 bg-[#65A30D]" />
            <div className="grid grid-cols-7 bg-[#78350F] text-[#FEF3C7] text-[11px] font-semibold py-1.5">
              {week.map((d) => (
                <span key={d} className={`text-center ${d === today ? 'underline' : ''}`}>
                  {new Date(`${d}T00:00:00Z`).toLocaleDateString(language === 'bn' ? 'bn-BD' : 'en-GB', { weekday: 'short', timeZone: 'UTC' })}
                </span>
              ))}
            </div>
          </div>
        </LifeCard>
      </div>

      <LifeCard
        title={t('Year in pixels', 'বছরের পিক্সেল')}
        subtitle={hover ? `${shortDate(hover, language)} · ${hoverInfo ? t(MOODS[hoverInfo.mood - 1].en, MOODS[hoverInfo.mood - 1].bn) : t('No entry', 'কোনো লেখা নেই')}${hoverInfo?.note ? ` — ${hoverInfo.note.slice(0, 60)}` : ''}` : t('One square a day, coloured by mood', 'প্রতিদিন একটি ঘর, মন অনুযায়ী রঙ')}
        icon={Grid3x3}
        tint="#3B82F6"
      >
        <div className="overflow-x-auto">
          <div className="inline-grid gap-[3px]" style={{ gridTemplateColumns: `36px repeat(31, minmax(14px, 1fr))` }}>
            <span />
            {Array.from({ length: 31 }).map((_, d) => (
              <span key={d} className="text-[9px] text-center text-[var(--text-muted)] font-mono-num">
                {d + 1}
              </span>
            ))}
            {monthNames.map((name, mi) => (
              <React.Fragment key={name}>
                <span className="text-[10px] text-[var(--text-muted)] pr-1 self-center">{name}</span>
                {Array.from({ length: 31 }).map((_, d) => {
                  const valid = d < getDaysInMonth(year, mi + 1);
                  const date = `${year}-${String(mi + 1).padStart(2, '0')}-${String(d + 1).padStart(2, '0')}`;
                  const mood = moodByDate.get(date)?.mood;
                  return (
                    <span
                      key={d}
                      onMouseEnter={() => valid && setHover(date)}
                      onMouseLeave={() => setHover(null)}
                      className={`h-[14px] rounded-[3px] ${date === today ? 'ring-2 ring-[var(--text-primary)]' : ''}`}
                      style={{
                        background: !valid ? 'transparent' : mood ? MOODS[mood - 1].color : date > today ? 'var(--bg-surface)' : 'var(--bg-surface-hover)',
                      }}
                    />
                  );
                })}
              </React.Fragment>
            ))}
          </div>
        </div>
        <div className="flex flex-wrap gap-3 mt-3 text-xs">
          {MOODS.map((m, i) => (
            <span key={m.v} className="flex items-center gap-1.5">
              <span className="w-3 h-3 rounded-sm" style={{ background: m.color }} />
              {t(m.en, m.bn)} {counts[i]}
            </span>
          ))}
        </div>
      </LifeCard>
    </div>
  );
}
