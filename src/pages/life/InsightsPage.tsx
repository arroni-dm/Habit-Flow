import React, { useMemo, useState } from 'react';
import {
  Activity,
  Brain,
  HeartPulse,
  Lightbulb,
  Radar as RadarIcon,
  Sparkles,
  TrendingDown,
  TrendingUp,
  Wallet,
} from 'lucide-react';
import {
  PolarAngleAxis,
  PolarGrid,
  Radar,
  RadarChart,
  ResponsiveContainer,
  Tooltip,
  PieChart,
  Pie,
  Cell,
} from 'recharts';
import { PALETTE, formatMoney, useLifeClock, useLifeItems, useLifePrefs, useT } from '../../lib/life.ts';
import { addDays, enumerateDates, getDayOfWeek } from '../../shared/dates.ts';
import { LifeCard, PageIntro, Pill, Stat } from '../../components/life/ui.tsx';
import { ChartLegend, GoalBarChart, MultiLineChart, TrendAreaChart } from '../../components/life/charts.tsx';
import { CountUp, motion } from '../../components/life/motion.tsx';

type Range = 7 | 30 | 90;

interface Finding {
  tone: 'good' | 'warn' | 'info';
  text: string;
}

const avg = (xs: number[]) => (xs.length ? xs.reduce((a, b) => a + b, 0) / xs.length : 0);
const round1 = (n: number) => Math.round(n * 10) / 10;

export function InsightsPage() {
  const t = useT();
  const { today, language } = useLifeClock();
  const { prefs } = useLifePrefs();
  const [range, setRange] = useState<Range>(30);
  const from = addDays(today, -(range - 1));
  const life = useLifeItems(['water', 'steps', 'sleep', 'expense', 'income', 'journal', 'focus', 'task', 'reading'], { from, to: today });
  const dates = enumerateDates(from, today);

  const daily = useMemo(() => {
    const blank = () => ({ water: 0, steps: 0, sleep: null as number | null, spent: 0, earned: 0, mood: null as number | null, focus: 0, pages: 0, tasks: 0, done: 0 });
    const map = new Map(dates.map((d) => [d, blank()]));
    for (const i of life.items) {
      const row = i.itemDate ? map.get(i.itemDate) : undefined;
      if (!row) continue;
      const d = i.data;
      switch (i.module) {
        case 'water': row.water = Number(d.glasses || 0); break;
        case 'steps': row.steps = Number(d.steps || 0); break;
        case 'sleep': row.sleep = Number(d.hours || 0) || null; break;
        case 'expense': row.spent += Number(d.amount || 0); break;
        case 'income': row.earned += Number(d.amount || 0); break;
        case 'journal': row.mood = Number(d.mood || 0) || null; break;
        case 'focus': row.focus += Number(d.minutes || 0); break;
        case 'reading': row.pages += Number(d.pages || 0); break;
        case 'task': row.tasks += 1; if (d.done) row.done += 1; break;
      }
    }
    return dates.map((date) => ({ date, ...map.get(date)! }));
  }, [life.items, dates.join(',')]);

  const label = (d: string) => (range === 7 ? new Date(`${d}T00:00:00Z`).toLocaleDateString(language === 'bn' ? 'bn-BD' : 'en-GB', { weekday: 'short', timeZone: 'UTC' }) : d.slice(5).replace('-', '/'));
  const chart = daily.map((r) => ({ label: label(r.date), ...r }));

  // ----- scores (0-100) for the radar -----
  const loggedWater = daily.filter((r) => r.water > 0);
  const loggedSteps = daily.filter((r) => r.steps > 0);
  const sleepDays = daily.filter((r) => r.sleep !== null);
  const moodDays = daily.filter((r) => r.mood !== null);
  const totalSpent = daily.reduce((s, r) => s + r.spent, 0);
  const totalEarned = daily.reduce((s, r) => s + r.earned, 0);
  const budgetForRange = (prefs.monthlyBudget / 30) * range;
  const totalTasks = daily.reduce((s, r) => s + r.tasks, 0);
  const doneTasks = daily.reduce((s, r) => s + r.done, 0);
  const totalFocus = daily.reduce((s, r) => s + r.focus, 0);
  const totalPages = daily.reduce((s, r) => s + r.pages, 0);

  const clamp = (n: number) => Math.max(0, Math.min(100, Math.round(n)));
  const scores = [
    { area: t('Water', 'পানি'), score: clamp((avg(daily.map((r) => r.water)) / prefs.waterGoal) * 100) },
    { area: t('Movement', 'হাঁটা'), score: clamp((avg(daily.map((r) => r.steps)) / prefs.stepGoal) * 100) },
    { area: t('Sleep', 'ঘুম'), score: clamp(sleepDays.length ? (avg(sleepDays.map((r) => r.sleep!)) / prefs.sleepGoal) * 100 : 0) },
    { area: t('Mood', 'মন'), score: clamp(moodDays.length ? ((avg(moodDays.map((r) => r.mood!)) - 1) / 4) * 100 : 0) },
    { area: t('Money', 'টাকা'), score: clamp(totalSpent === 0 && life.items.every((i) => i.module !== 'expense') ? 0 : 100 - Math.max(0, (totalSpent / Math.max(1, budgetForRange) - 0.6) * 250)) },
    { area: t('Focus', 'ফোকাস'), score: clamp((totalFocus / range / 50) * 100) },
    { area: t('Learning', 'পড়া'), score: clamp((totalPages / range / prefs.readingGoal) * 100) },
    { area: t('Tasks', 'কাজ'), score: clamp(totalTasks ? (doneTasks / totalTasks) * 100 : 0) },
  ];
  const lifeScore = Math.round(avg(scores.map((s) => s.score)));

  // ----- findings -----
  const findings: Finding[] = [];
  const pct = (n: number) => `${Math.round(n)}%`;
  if (loggedWater.length) {
    const hit = daily.filter((r) => r.water >= prefs.waterGoal).length;
    findings.push({
      tone: hit / range >= 0.6 ? 'good' : 'warn',
      text: t(
        `You hit your water goal on ${hit} of ${range} days (${pct((hit / range) * 100)}). Average ${round1(avg(daily.map((r) => r.water)))} glasses a day.`,
        `${range} দিনের মধ্যে ${hit} দিন পানির লক্ষ্য পূরণ হয়েছে (${pct((hit / range) * 100)})। দিনে গড়ে ${round1(avg(daily.map((r) => r.water)))} গ্লাস।`
      ),
    });
  }
  if (loggedSteps.length) {
    const best = [...daily].sort((a, b) => b.steps - a.steps)[0];
    findings.push({
      tone: avg(daily.map((r) => r.steps)) >= prefs.stepGoal * 0.8 ? 'good' : 'warn',
      text: t(
        `Average ${Math.round(avg(daily.map((r) => r.steps))).toLocaleString('en-IN')} steps a day. Best day: ${best.date} with ${best.steps.toLocaleString('en-IN')} steps.`,
        `দিনে গড়ে ${Math.round(avg(daily.map((r) => r.steps))).toLocaleString('en-IN')} কদম। সেরা দিন ${best.date}, ${best.steps.toLocaleString('en-IN')} কদম।`
      ),
    });
  }
  const moodWhen = (pred: (r: (typeof daily)[number]) => boolean) => {
    const yes = moodDays.filter(pred).map((r) => r.mood!);
    const no = moodDays.filter((r) => !pred(r)).map((r) => r.mood!);
    return yes.length >= 2 && no.length >= 2 ? { yes: avg(yes), no: avg(no) } : null;
  };
  const sleepMood = moodWhen((r) => (r.sleep ?? 0) >= 7);
  if (sleepMood) {
    const better = sleepMood.yes > sleepMood.no;
    findings.push({
      tone: 'info',
      text: t(
        `On days after 7+ hours of sleep your mood averages ${round1(sleepMood.yes)}/5, versus ${round1(sleepMood.no)}/5 otherwise. ${better ? 'Sleep seems to lift your mood.' : 'Sleep does not seem to change your mood much yet.'}`,
        `৭+ ঘণ্টা ঘুমের দিনে আপনার মনের গড় ${round1(sleepMood.yes)}/৫, অন্য দিনে ${round1(sleepMood.no)}/৫। ${better ? 'ভালো ঘুম আপনার মন ভালো রাখে বলে মনে হচ্ছে।' : 'এখনো ঘুম আর মনের মধ্যে বড় সম্পর্ক দেখা যাচ্ছে না।'}`
      ),
    });
  }
  const walkMood = moodWhen((r) => r.steps >= prefs.stepGoal);
  if (walkMood) {
    findings.push({
      tone: 'info',
      text: t(
        `When you reach your step goal, mood averages ${round1(walkMood.yes)}/5 compared with ${round1(walkMood.no)}/5 on other days.`,
        `হাঁটার লক্ষ্য পূরণের দিনে মনের গড় ${round1(walkMood.yes)}/৫, অন্য দিনে ${round1(walkMood.no)}/৫।`
      ),
    });
  }
  const focusMood = moodWhen((r) => r.focus > 0);
  if (focusMood) {
    findings.push({
      tone: 'info',
      text: t(
        `Days with at least one focus session: mood ${round1(focusMood.yes)}/5. Days without: ${round1(focusMood.no)}/5.`,
        `অন্তত একটি ফোকাস সেশনের দিনে মন ${round1(focusMood.yes)}/৫, না থাকলে ${round1(focusMood.no)}/৫।`
      ),
    });
  }
  if (totalSpent > 0) {
    const weekend = daily.filter((r) => [5, 6].includes(getDayOfWeek(r.date)));
    const weekday = daily.filter((r) => ![5, 6].includes(getDayOfWeek(r.date)));
    const we = avg(weekend.map((r) => r.spent));
    const wd = avg(weekday.map((r) => r.spent));
    findings.push({
      tone: totalSpent > budgetForRange ? 'warn' : 'good',
      text: t(
        `You spent ${formatMoney(totalSpent, prefs.currency)} in ${range} days (${pct((totalSpent / budgetForRange) * 100)} of the matching budget). Fri–Sat average ${formatMoney(we, prefs.currency)}/day vs ${formatMoney(wd, prefs.currency)}/day on other days.`,
        `${range} দিনে খরচ ${formatMoney(totalSpent, prefs.currency)} (বাজেটের ${pct((totalSpent / budgetForRange) * 100)})। শুক্র-শনি দিনে গড় ${formatMoney(we, prefs.currency)}, অন্য দিনে ${formatMoney(wd, prefs.currency)}।`
      ),
    });
  }
  if (totalTasks > 0) {
    findings.push({
      tone: doneTasks / totalTasks >= 0.7 ? 'good' : 'warn',
      text: t(
        `You finished ${doneTasks} of ${totalTasks} tasks (${pct((doneTasks / totalTasks) * 100)}).`,
        `${totalTasks}টি কাজের মধ্যে ${doneTasks}টি শেষ করেছেন (${pct((doneTasks / totalTasks) * 100)})।`
      ),
    });
  }
  if (totalPages > 0 || totalFocus > 0) {
    findings.push({
      tone: 'good',
      text: t(
        `${totalFocus} focused minutes and ${totalPages} pages read in this period.`,
        `এই সময়ে ${totalFocus} মিনিট ফোকাস আর ${totalPages} পৃষ্ঠা পড়া হয়েছে।`
      ),
    });
  }
  const weakest = [...scores].sort((a, b) => a.score - b.score)[0];
  if (life.items.length > 0) {
    findings.push({
      tone: 'warn',
      text: t(
        `Your weakest area right now is ${weakest.area} (${weakest.score}/100). Small wins there will raise your life score fastest.`,
        `এখন আপনার সবচেয়ে দুর্বল দিক ${weakest.area} (${weakest.score}/১০০)। এখানে ছোট উন্নতি করলেই লাইফ স্কোর দ্রুত বাড়বে।`
      ),
    });
  }

  const byCategory = useMemo(() => {
    const m = new Map<string, number>();
    for (const i of life.items) if (i.module === 'expense') m.set(i.data.category, (m.get(i.data.category) || 0) + Number(i.data.amount || 0));
    return [...m.entries()].map(([name, value]) => ({ name, value })).sort((a, b) => b.value - a.value);
  }, [life.items]);

  return (
    <div className="space-y-5">
      <PageIntro eyebrow={t('Insights', 'বিশ্লেষণ')} title={t('See your whole life at a glance', 'এক নজরে পুরো জীবন')}>
        <div className="flex gap-1.5">
          {([7, 30, 90] as Range[]).map((r) => (
            <Pill key={r} active={range === r} onClick={() => setRange(r)}>
              {r} {t('days', 'দিন')}
            </Pill>
          ))}
        </div>
      </PageIntro>

      <div className="grid lg:grid-cols-[1fr_1.2fr] gap-5">
        <LifeCard title={t('Life score', 'লাইফ স্কোর')} subtitle={t('Average of 8 areas, 0–100', '৮টি দিকের গড়, ০–১০০')} icon={RadarIcon} tint="#8B5CF6">
          <div className="relative">
            <div className="absolute left-0 top-0 z-10">
              <motion.p
                className="life-serif text-6xl"
                style={{ color: lifeScore >= 70 ? '#22C55E' : lifeScore >= 40 ? '#F59E0B' : '#EF4444' }}
                initial={{ scale: 0.6, opacity: 0 }}
                animate={{ scale: 1, opacity: 1 }}
                transition={{ type: 'spring', stiffness: 160, damping: 12 }}
              >
                <CountUp value={lifeScore} />
              </motion.p>
              <p className="text-[11px] text-[var(--text-muted)]">/ 100</p>
            </div>
            <div className="h-72">
              <ResponsiveContainer width="100%" height="100%">
                <RadarChart data={scores} outerRadius="64%" margin={{ top: 10, right: 30, bottom: 10, left: 30 }}>
                  <defs>
                    <linearGradient id="radar-fill" x1="0" y1="0" x2="1" y2="1">
                      <stop offset="0%" stopColor="#8B5CF6" stopOpacity={0.7} />
                      <stop offset="100%" stopColor="#06B6D4" stopOpacity={0.4} />
                    </linearGradient>
                  </defs>
                  <PolarGrid stroke="var(--border-strong)" />
                  <PolarAngleAxis dataKey="area" tick={{ fill: 'var(--text-secondary)', fontSize: 11 }} />
                  <Tooltip formatter={(v: any) => [`${v}/100`, t('Score', 'স্কোর')]} contentStyle={{ background: 'var(--bg-panel)', border: '1px solid var(--border-strong)', borderRadius: 12 }} />
                  <Radar dataKey="score" stroke="#8B5CF6" strokeWidth={2} fill="url(#radar-fill)" animationDuration={1200} />
                </RadarChart>
              </ResponsiveContainer>
            </div>
          </div>
        </LifeCard>

        <LifeCard title={t('What your data says', 'আপনার ডেটা কী বলছে')} subtitle={t('Auto-generated from your logs', 'আপনার লগ থেকে নিজে থেকে তৈরি')} icon={Lightbulb} tint="#F59E0B">
          {findings.length === 0 ? (
            <p className="text-sm text-[var(--text-muted)]">{t('Log a few days of water, steps, sleep, mood and money to unlock insights.', 'কয়েক দিন পানি, হাঁটা, ঘুম, মন আর টাকার হিসাব রাখলে এখানে বিশ্লেষণ দেখাবে।')}</p>
          ) : (
            <ul className="space-y-2.5">
              {findings.map((f, i) => (
                <motion.li
                  key={f.text}
                  initial={{ opacity: 0, x: -12 }}
                  animate={{ opacity: 1, x: 0 }}
                  transition={{ delay: 0.08 * i, duration: 0.35 }}
                  className="flex gap-3 text-sm rounded-xl p-3 bg-[var(--bg-surface)]"
                >
                  {f.tone === 'good' ? (
                    <TrendingUp className="w-4 h-4 mt-0.5 shrink-0 text-[var(--status-success)]" />
                  ) : f.tone === 'warn' ? (
                    <TrendingDown className="w-4 h-4 mt-0.5 shrink-0 text-[var(--status-warning)]" />
                  ) : (
                    <Sparkles className="w-4 h-4 mt-0.5 shrink-0 text-[#8B5CF6]" />
                  )}
                  <span className="text-[var(--text-primary)]">{f.text}</span>
                </motion.li>
              ))}
            </ul>
          )}
        </LifeCard>
      </div>

      <LifeCard title={t('Body', 'শরীর')} subtitle={t('Water, steps and sleep over time', 'সময়ের সাথে পানি, হাঁটা আর ঘুম')} icon={HeartPulse} tint="#0EA5E9">
        <div className="grid lg:grid-cols-3 gap-5">
          <div>
            <p className="text-xs font-semibold mb-1 text-[#0EA5E9]">{t('Water (glasses)', 'পানি (গ্লাস)')}</p>
            <GoalBarChart data={chart} dataKey="water" name={t('Water', 'পানি')} goal={prefs.waterGoal} color="#0EA5E9" />
          </div>
          <div>
            <p className="text-xs font-semibold mb-1 text-[#22C55E]">{t('Steps', 'হাঁটা')}</p>
            <GoalBarChart data={chart} dataKey="steps" name={t('Steps', 'হাঁটা')} goal={prefs.stepGoal} color="#22C55E" format={(v) => v.toLocaleString('en-IN')} />
          </div>
          <div>
            <p className="text-xs font-semibold mb-1 text-[#8B5CF6]">{t('Sleep (hours)', 'ঘুম (ঘণ্টা)')}</p>
            <TrendAreaChart data={chart} series={[{ key: 'sleep', name: t('Sleep', 'ঘুম'), color: '#8B5CF6' }]} goal={prefs.sleepGoal} goalColor="#8B5CF6" height={180} />
          </div>
        </div>
      </LifeCard>

      <LifeCard title={t('Mind', 'মন')} subtitle={t('Mood (1–5) next to sleep and focus — spot what moves your mood', 'মন (১–৫), ঘুম আর ফোকাস পাশাপাশি — কী আপনার মন বদলায় দেখুন')} icon={Brain} tint="#EC4899">
        <MultiLineChart
          data={chart.map((c) => ({ ...c, focusH: c.focus ? round1(c.focus / 60) : 0 }))}
          series={[
            { key: 'mood', name: t('Mood', 'মন'), color: '#EC4899' },
            { key: 'sleep', name: t('Sleep h', 'ঘুম ঘণ্টা'), color: '#8B5CF6', dashed: true },
            { key: 'focusH', name: t('Focus h', 'ফোকাস ঘণ্টা'), color: '#22C55E', dashed: true },
          ]}
        />
        <ChartLegend
          items={[
            { name: t('Mood', 'মন'), color: '#EC4899' },
            { name: t('Sleep hours', 'ঘুমের ঘণ্টা'), color: '#8B5CF6', dashed: true },
            { name: t('Focus hours', 'ফোকাস ঘণ্টা'), color: '#22C55E', dashed: true },
          ]}
        />
      </LifeCard>

      <div className="grid lg:grid-cols-[1.5fr_1fr] gap-5">
        <LifeCard
          title={t('Money flow', 'টাকার প্রবাহ')}
          subtitle={`${t('Spent', 'খরচ')} ${formatMoney(totalSpent, prefs.currency)} · ${t('Earned', 'আয়')} ${formatMoney(totalEarned, prefs.currency)}`}
          icon={Wallet}
          tint="#F59E0B"
        >
          <TrendAreaChart
            data={chart}
            series={[
              { key: 'spent', name: t('Spent', 'খরচ'), color: '#F59E0B' },
              { key: 'earned', name: t('Earned', 'আয়'), color: '#22C55E' },
            ]}
            goal={prefs.monthlyBudget / 30}
            goalColor="#F59E0B"
            format={(v) => formatMoney(v, prefs.currency)}
          />
          <ChartLegend
            items={[
              { name: t('Spent per day', 'দৈনিক খরচ'), color: '#F59E0B' },
              { name: t('Earned per day', 'দৈনিক আয়'), color: '#22C55E' },
              { name: t('Daily budget', 'দৈনিক বাজেট'), color: 'var(--text-muted)', dashed: true },
            ]}
          />
        </LifeCard>
        <LifeCard title={t('Spending mix', 'খরচের ভাগ')} subtitle={t('By category', 'ক্যাটাগরি অনুযায়ী')} icon={Activity} tint="#EF4444">
          {byCategory.length === 0 ? (
            <p className="text-sm text-[var(--text-muted)]">{t('No expenses in this period.', 'এই সময়ে কোনো খরচ নেই।')}</p>
          ) : (
            <div className="h-60">
              <ResponsiveContainer width="100%" height="100%">
                <PieChart>
                  <Pie data={byCategory} dataKey="value" nameKey="name" outerRadius={90} innerRadius={45} paddingAngle={3} cornerRadius={6} stroke="none" animationDuration={1000} label={({ name, percent }: any) => `${name} ${Math.round((percent || 0) * 100)}%`} labelLine={false} fontSize={10}>
                    {byCategory.map((c, i) => (
                      <Cell key={c.name} fill={PALETTE[i % PALETTE.length]} />
                    ))}
                  </Pie>
                  <Tooltip formatter={(v: any) => formatMoney(Number(v), prefs.currency)} contentStyle={{ background: 'var(--bg-panel)', border: '1px solid var(--border-strong)', borderRadius: 12 }} />
                </PieChart>
              </ResponsiveContainer>
            </div>
          )}
        </LifeCard>
      </div>

      <LifeCard title={t('Growth', 'উন্নতি')} subtitle={t('Focus minutes and pages read per day', 'দৈনিক ফোকাস মিনিট আর পড়া পৃষ্ঠা')} icon={Sparkles} tint="#22C55E">
        <TrendAreaChart
          data={chart}
          series={[
            { key: 'focus', name: t('Focus min', 'ফোকাস মিনিট'), color: '#22C55E' },
            { key: 'pages', name: t('Pages', 'পৃষ্ঠা'), color: '#2563EB' },
          ]}
        />
        <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 mt-4">
          <Stat label={t('Focus total', 'মোট ফোকাস')} value={<CountUp value={totalFocus} format={(v) => `${Math.round(v)}m`} />} />
          <Stat label={t('Pages total', 'মোট পৃষ্ঠা')} value={<CountUp value={totalPages} />} />
          <Stat label={t('Tasks done', 'শেষ করা কাজ')} value={`${doneTasks}/${totalTasks}`} />
          <Stat label={t('Mood days', 'মন লেখা দিন')} value={moodDays.length} hint={`${t('of', '/')} ${range}`} />
        </div>
      </LifeCard>
    </div>
  );
}
