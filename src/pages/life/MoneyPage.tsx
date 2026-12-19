import React, { useMemo, useState } from 'react';
import { ChevronLeft, ChevronRight, LineChart as LineIcon, PiggyBank, PieChart as PieIcon, Plus, Trash2 } from 'lucide-react';
import { Cell, Pie, PieChart, ResponsiveContainer, Tooltip } from 'recharts';
import { ChartLegend, MultiLineChart } from '../../components/life/charts.tsx';
import { CountUp } from '../../components/life/motion.tsx';
import { PALETTE, daysBetween, formatMoney, shortDate, useLifeClock, useLifeItems, useLifePrefs, useT } from '../../lib/life.ts';
import { enumerateDates, getDaysInMonth } from '../../shared/dates.ts';
import { Empty, InlineForm, LifeCard, PageIntro, Pill, ProgressBar, Stat, inputClass } from '../../components/life/ui.tsx';

interface Txn {
  amount: number;
  category: string;
  note?: string;
}

interface Fund {
  title: string;
  target: number;
  saved: number;
  monthly: number;
  dueDate?: string;
}

const CATEGORIES = [
  { en: 'Home', bn: 'বাসা' },
  { en: 'Food', bn: 'খাবার' },
  { en: 'Transport', bn: 'যাতায়াত' },
  { en: 'Shopping', bn: 'কেনাকাটা' },
  { en: 'Bills', bn: 'বিল' },
  { en: 'Health', bn: 'স্বাস্থ্য' },
  { en: 'Family', bn: 'পরিবার' },
  { en: 'Fun', bn: 'বিনোদন' },
  { en: 'Other', bn: 'অন্যান্য' },
];

function Jar({ pct }: { pct: number }) {
  const level = Math.min(1, Math.max(0, pct));
  return (
    <svg viewBox="0 0 120 150" className="w-32 h-40" aria-hidden="true">
      <defs>
        <clipPath id="jar-clip">
          <path d="M25 35 H95 Q105 35 105 50 V130 Q105 145 90 145 H30 Q15 145 15 130 V50 Q15 35 25 35Z" />
        </clipPath>
      </defs>
      <rect x="30" y="18" width="60" height="16" rx="4" fill="#16A34A" />
      <circle cx="60" cy="14" r="6" fill="#FACC15" />
      <path d="M25 35 H95 Q105 35 105 50 V130 Q105 145 90 145 H30 Q15 145 15 130 V50 Q15 35 25 35Z" fill="#DCFCE7" opacity="0.6" stroke="#86EFAC" strokeWidth="2" />
      <g clipPath="url(#jar-clip)">
        <rect x="0" y={145 - level * 110} width="120" height="150" fill="#22C55E" style={{ transition: 'y 0.7s ease' }} />
        {Array.from({ length: Math.round(level * 10) }).map((_, i) => (
          <ellipse key={i} cx={30 + ((i * 23) % 60)} cy={140 - i * 9} rx="9" ry="3.5" fill="#FDE047" stroke="#CA8A04" strokeWidth="1" />
        ))}
      </g>
    </svg>
  );
}

export function MoneyPage() {
  const t = useT();
  const { today, language } = useLifeClock();
  const { prefs, save } = useLifePrefs();
  const [month, setMonth] = useState(today.slice(0, 7));
  const [y, m] = month.split('-').map(Number);
  const monthEnd = `${month}-${String(getDaysInMonth(y, m)).padStart(2, '0')}`;
  const life = useLifeItems(['expense', 'income'], { from: `${month}-01`, to: monthEnd });
  const funds = useLifeItems(['fund']);

  const expenses = life.byModule<Txn>('expense');
  const incomes = life.byModule<Txn>('income');
  const spent = expenses.reduce((s, e) => s + Number(e.data.amount || 0), 0);
  const earned = incomes.reduce((s, e) => s + Number(e.data.amount || 0), 0);

  const byCategory = useMemo(() => {
    const map = new Map<string, number>();
    for (const e of expenses) map.set(e.data.category, (map.get(e.data.category) || 0) + Number(e.data.amount || 0));
    return [...map.entries()].map(([name, value]) => ({ name, value })).sort((a, b) => b.value - a.value);
  }, [expenses]);

  const isCurrentMonth = month === today.slice(0, 7);
  const daysLeft = isCurrentMonth ? getDaysInMonth(y, m) - Number(today.slice(8)) + 1 : 0;
  const left = prefs.monthlyBudget - spent;

  const burn = useMemo(() => {
    const days = enumerateDates(`${month}-01`, monthEnd);
    const perDay = new Map<string, number>();
    for (const e of expenses) if (e.itemDate) perDay.set(e.itemDate, (perDay.get(e.itemDate) || 0) + Number(e.data.amount || 0));
    let running = 0;
    return days.map((d, i) => {
      running += perDay.get(d) || 0;
      return {
        label: d.slice(8),
        actual: d <= today ? running : null,
        ideal: Math.round((prefs.monthlyBudget / days.length) * (i + 1)),
      };
    });
  }, [expenses, month, monthEnd, today, prefs.monthlyBudget]);
  const projected = isCurrentMonth && Number(today.slice(8)) > 0 ? (spent / Number(today.slice(8))) * getDaysInMonth(y, m) : spent;

  const [form, setForm] = useState({ kind: 'expense' as 'expense' | 'income', amount: '', category: 'Food', note: '', date: today });
  const [fundForm, setFundForm] = useState({ title: '', target: '', monthly: '' });

  const shiftMonth = (delta: number) => {
    const d = new Date(Date.UTC(y, m - 1 + delta, 1));
    setMonth(`${d.getUTCFullYear()}-${String(d.getUTCMonth() + 1).padStart(2, '0')}`);
  };
  const catLabel = (en: string) => {
    const c = CATEGORIES.find((x) => x.en === en);
    return c ? t(c.en, c.bn) : en;
  };
  const monthLabel = new Date(Date.UTC(y, m - 1, 1)).toLocaleDateString(language === 'bn' ? 'bn-BD' : 'en-GB', {
    month: 'long',
    year: 'numeric',
    timeZone: 'UTC',
  });
  const all = [...expenses.map((e) => ({ ...e, kind: 'expense' as const })), ...incomes.map((e) => ({ ...e, kind: 'income' as const }))].sort((a, b) =>
    (b.itemDate || '').localeCompare(a.itemDate || '') || b.id - a.id
  );

  return (
    <div className="space-y-5">
      <PageIntro eyebrow={t('Money', 'টাকা')} title={t('Every taka, accounted', 'প্রতিটি টাকার হিসাব')}>
        <div className="flex items-center gap-2">
          <Pill onClick={() => shiftMonth(-1)} title="Previous month">
            <ChevronLeft className="w-3.5 h-3.5" />
          </Pill>
          <span className="text-sm font-semibold min-w-[130px] text-center">{monthLabel}</span>
          <Pill onClick={() => shiftMonth(1)} title="Next month">
            <ChevronRight className="w-3.5 h-3.5" />
          </Pill>
        </div>
      </PageIntro>

      <div className="grid lg:grid-cols-[1.1fr_1fr] gap-5">
        <LifeCard
          title={t('Where the money went', 'টাকা কোথায় গেল')}
          subtitle={`${formatMoney(spent, prefs.currency)} ${t('of', '/')} ${formatMoney(prefs.monthlyBudget, prefs.currency)} ${t('budget', 'বাজেট')}`}
          icon={PieIcon}
          tint="#F59E0B"
        >
          {byCategory.length === 0 ? (
            <Empty>{t('No expenses this month yet.', 'এ মাসে এখনো কোনো খরচ নেই।')}</Empty>
          ) : (
            <div className="grid sm:grid-cols-[200px_1fr] gap-4 items-center">
              <div className="relative h-48">
                <ResponsiveContainer width="100%" height="100%">
                  <PieChart>
                    <Pie data={byCategory} dataKey="value" nameKey="name" innerRadius={58} outerRadius={85} paddingAngle={3} cornerRadius={6} stroke="none">
                      {byCategory.map((c, i) => (
                        <Cell key={c.name} fill={PALETTE[i % PALETTE.length]} />
                      ))}
                    </Pie>
                    <Tooltip formatter={(v: any, n: any) => [formatMoney(Number(v), prefs.currency), catLabel(String(n))]} />
                  </PieChart>
                </ResponsiveContainer>
                <div className="absolute inset-0 flex flex-col items-center justify-center pointer-events-none">
                  <span className="life-serif text-2xl">
                    <CountUp value={spent} format={(v) => formatMoney(v, prefs.currency)} />
                  </span>
                  <span className="text-[10px] text-[var(--text-muted)]">{t('spent', 'খরচ')}</span>
                </div>
              </div>
              <ul className="space-y-1.5 text-sm">
                {byCategory.map((c, i) => (
                  <li key={c.name} className="flex items-center gap-2">
                    <span className="w-2.5 h-2.5 rounded-full" style={{ background: PALETTE[i % PALETTE.length] }} />
                    <span className="flex-1">{catLabel(c.name)}</span>
                    <span className="font-mono-num text-xs">{formatMoney(c.value, prefs.currency)}</span>
                  </li>
                ))}
              </ul>
            </div>
          )}
          <div className="grid grid-cols-3 gap-2 mt-4">
            <Stat
              label={t('Biggest', 'সবচেয়ে বেশি')}
              value={byCategory[0] ? `${Math.round((byCategory[0].value / Math.max(1, spent)) * 100)}%` : '–'}
              hint={byCategory[0] ? catLabel(byCategory[0].name) : undefined}
            />
            <Stat label={t('Left', 'বাকি')} value={formatMoney(left, prefs.currency)} hint={t('this month', 'এ মাসে')} />
            <Stat
              label={t('Per day', 'প্রতিদিন')}
              value={isCurrentMonth ? formatMoney(Math.max(0, left) / Math.max(1, daysLeft), prefs.currency) : '–'}
              hint={isCurrentMonth ? `${daysLeft} ${t('days left', 'দিন বাকি')}` : undefined}
            />
          </div>
          <div className="mt-3">
            <ProgressBar value={(spent / Math.max(1, prefs.monthlyBudget)) * 100} color={spent > prefs.monthlyBudget ? 'var(--status-danger)' : '#F59E0B'} />
          </div>
          <div className="flex flex-wrap gap-3 mt-4 text-xs text-[var(--text-secondary)]">
            <label className="flex items-center gap-2">
              {t('Monthly budget', 'মাসিক বাজেট')}
              <input type="number" min={0} className={`${inputClass} w-28`} value={prefs.monthlyBudget} onChange={(e) => save({ monthlyBudget: Math.max(0, Number(e.target.value)) })} />
            </label>
            <label className="flex items-center gap-2">
              {t('Currency', 'মুদ্রা')}
              <select className={`${inputClass} w-20`} value={prefs.currency} onChange={(e) => save({ currency: e.target.value })}>
                {['৳', '$', '€', '£', '₹'].map((c) => (
                  <option key={c}>{c}</option>
                ))}
              </select>
            </label>
          </div>
        </LifeCard>

        <LifeCard
          title={t('Add a transaction', 'লেনদেন যোগ করুন')}
          subtitle={`${t('Income', 'আয়')} ${formatMoney(earned, prefs.currency)} · ${t('Net', 'নিট')} ${formatMoney(earned - spent, prefs.currency)}`}
          icon={Plus}
          tint="#22C55E"
        >
          <InlineForm
            onSubmit={() => {
              const amount = Number(form.amount);
              if (!amount || amount <= 0) return;
              void life.create(form.kind, { amount, category: form.kind === 'income' ? 'Income' : form.category, note: form.note.trim() }, form.date);
              setForm((f) => ({ ...f, amount: '', note: '' }));
            }}
          >
            <div className="flex gap-1 w-full">
              <Pill active={form.kind === 'expense'} onClick={() => setForm({ ...form, kind: 'expense' })}>
                {t('Expense', 'খরচ')}
              </Pill>
              <Pill active={form.kind === 'income'} onClick={() => setForm({ ...form, kind: 'income' })}>
                {t('Income', 'আয়')}
              </Pill>
            </div>
            <input type="number" min={0} step="any" className={`${inputClass} w-32`} placeholder={t('Amount', 'পরিমাণ')} value={form.amount} onChange={(e) => setForm({ ...form, amount: e.target.value })} />
            {form.kind === 'expense' && (
              <select className={`${inputClass} w-36`} value={form.category} onChange={(e) => setForm({ ...form, category: e.target.value })}>
                {CATEGORIES.map((c) => (
                  <option key={c.en} value={c.en}>
                    {t(c.en, c.bn)}
                  </option>
                ))}
              </select>
            )}
            <input type="date" className={`${inputClass} w-40`} value={form.date} onChange={(e) => setForm({ ...form, date: e.target.value })} />
            <input className={`${inputClass} flex-1 min-w-[120px]`} placeholder={t('Note (optional)', 'নোট (ঐচ্ছিক)')} value={form.note} onChange={(e) => setForm({ ...form, note: e.target.value })} />
            <Pill tone="primary" type="submit">
              {t('Save', 'সেভ')}
            </Pill>
          </InlineForm>
          <ul className="mt-4 max-h-72 overflow-y-auto divide-y divide-[var(--border-subtle)]">
            {all.length === 0 && <Empty>{t('No transactions this month.', 'এ মাসে কোনো লেনদেন নেই।')}</Empty>}
            {all.map((x) => (
              <li key={`${x.kind}-${x.id}`} className="flex items-center gap-3 py-2 text-sm group">
                <span className="text-[11px] font-mono-num text-[var(--text-muted)] w-14">{x.itemDate ? shortDate(x.itemDate, language) : ''}</span>
                <span className="flex-1 truncate">
                  {x.kind === 'income' ? t('Income', 'আয়') : catLabel(x.data.category)}
                  {x.data.note && <span className="text-[var(--text-muted)]"> · {x.data.note}</span>}
                </span>
                <span className={`font-mono-num ${x.kind === 'income' ? 'text-[var(--status-success)]' : ''}`}>
                  {x.kind === 'income' ? '+' : '−'}
                  {formatMoney(Number(x.data.amount), prefs.currency)}
                </span>
                <button type="button" aria-label="Delete" className="opacity-0 group-hover:opacity-100 text-[var(--text-muted)] hover:text-[var(--status-danger)]" onClick={() => void life.remove(x.id)}>
                  <Trash2 className="w-4 h-4" />
                </button>
              </li>
            ))}
          </ul>
        </LifeCard>
      </div>

      <LifeCard
        title={t('Budget pace', 'বাজেটের গতি')}
        subtitle={
          isCurrentMonth
            ? `${t('At this pace you will spend', 'এই গতিতে মাস শেষে খরচ হবে')} ${formatMoney(projected, prefs.currency)} ${
                projected > prefs.monthlyBudget ? t('— over budget!', '— বাজেটের বেশি!') : t('— within budget.', '— বাজেটের মধ্যে।')
              }`
            : t('Cumulative spending vs an even pace', 'মোট খরচ বনাম সমান গতি')
        }
        icon={LineIcon}
        tint={projected > prefs.monthlyBudget ? '#EF4444' : '#22C55E'}
      >
        <MultiLineChart
          data={burn}
          series={[
            { key: 'actual', name: t('Spent so far', 'এ পর্যন্ত খরচ'), color: projected > prefs.monthlyBudget ? '#EF4444' : '#F59E0B' },
            { key: 'ideal', name: t('Even pace', 'সমান গতি'), color: '#64748B', dashed: true },
          ]}
          format={(v) => formatMoney(v, prefs.currency)}
        />
        <ChartLegend
          items={[
            { name: t('Spent so far (running total)', 'এ পর্যন্ত মোট খরচ'), color: projected > prefs.monthlyBudget ? '#EF4444' : '#F59E0B' },
            { name: t('Even pace to budget', 'বাজেট অনুযায়ী সমান গতি'), color: '#64748B', dashed: true },
          ]}
        />
      </LifeCard>

      <LifeCard title={t('Savings jars', 'সঞ্চয়ের বয়াম')} subtitle={t('Fill the jar, coin by coin', 'একটু একটু করে বয়াম ভরান')} icon={PiggyBank} tint="#16A34A">
        <div className="grid sm:grid-cols-2 xl:grid-cols-3 gap-4">
          {funds.byModule<Fund>('fund').map((f) => {
            const pct = f.data.saved / Math.max(1, f.data.target);
            const add = (n: number) => void funds.update(f.id, { ...f.data, saved: Math.max(0, f.data.saved + n) });
            return (
              <div key={f.id} className="rounded-2xl bg-[var(--bg-surface)] p-4 flex flex-col items-center relative group">
                <button
                  type="button"
                  aria-label="Delete jar"
                  className="absolute top-3 right-3 opacity-0 group-hover:opacity-100 text-[var(--text-muted)] hover:text-[var(--status-danger)]"
                  onClick={() => void funds.remove(f.id)}
                >
                  <Trash2 className="w-4 h-4" />
                </button>
                <div className="w-full flex items-center justify-between">
                  <p className="life-serif text-xl">{f.data.title}</p>
                  <span className="text-sm font-bold text-[var(--status-success)]">{Math.round(pct * 100)}%</span>
                </div>
                {f.data.dueDate && (
                  <p className="w-full text-[11px] text-[var(--text-muted)]">
                    {Math.max(0, Math.round(daysBetween(today, f.data.dueDate) / 30))} {t('months to go', 'মাস বাকি')}
                  </p>
                )}
                <Jar pct={pct} />
                <div className="w-full">
                  <ProgressBar value={pct * 100} color="#22C55E" />
                  <p className="text-xs mt-1 text-[var(--text-secondary)]">
                    {formatMoney(f.data.saved, prefs.currency)} {t('of', '/')} {formatMoney(f.data.target, prefs.currency)}
                  </p>
                </div>
                <div className="flex gap-1.5 mt-3 flex-wrap justify-center">
                  <Pill onClick={() => add(-Math.max(1, f.data.monthly || 500))}>−</Pill>
                  <Pill onClick={() => add(500)}>+{formatMoney(500, prefs.currency)}</Pill>
                  <Pill onClick={() => add(1000)}>+{formatMoney(1000, prefs.currency)}</Pill>
                  {f.data.monthly > 0 && (
                    <Pill tone="primary" onClick={() => add(f.data.monthly)}>
                      +{formatMoney(f.data.monthly, prefs.currency)}
                    </Pill>
                  )}
                </div>
              </div>
            );
          })}
          <div className="rounded-2xl border-2 border-dashed border-[var(--border-subtle)] p-4 flex flex-col gap-2 justify-center">
            <p className="text-sm font-semibold">{t('New jar', 'নতুন বয়াম')}</p>
            <input className={`${inputClass} w-full`} placeholder={t('e.g. Rainy-day fund', 'যেমন জরুরি তহবিল')} value={fundForm.title} onChange={(e) => setFundForm({ ...fundForm, title: e.target.value })} />
            <input type="number" min={1} className={`${inputClass} w-full`} placeholder={t('Target amount', 'লক্ষ্য পরিমাণ')} value={fundForm.target} onChange={(e) => setFundForm({ ...fundForm, target: e.target.value })} />
            <input type="number" min={0} className={`${inputClass} w-full`} placeholder={t('Monthly saving (optional)', 'মাসিক সঞ্চয় (ঐচ্ছিক)')} value={fundForm.monthly} onChange={(e) => setFundForm({ ...fundForm, monthly: e.target.value })} />
            <Pill
              tone="primary"
              onClick={() => {
                const target = Number(fundForm.target);
                if (!fundForm.title.trim() || !target) return;
                const monthly = Number(fundForm.monthly) || 0;
                let dueDate: string | undefined;
                if (monthly > 0) {
                  const months = Math.ceil(target / monthly);
                  const d = new Date(Date.UTC(Number(today.slice(0, 4)), Number(today.slice(5, 7)) - 1 + months, 1));
                  dueDate = d.toISOString().slice(0, 10);
                }
                void funds.create('fund', { title: fundForm.title.trim(), target, saved: 0, monthly, dueDate });
                setFundForm({ title: '', target: '', monthly: '' });
              }}
            >
              <Plus className="w-3.5 h-3.5" /> {t('Create jar', 'বয়াম তৈরি')}
            </Pill>
          </div>
        </div>
      </LifeCard>
    </div>
  );
}
