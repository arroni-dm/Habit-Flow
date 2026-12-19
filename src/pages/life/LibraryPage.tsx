import React, { useMemo, useState } from 'react';
import { BookOpen, CalendarRange, Library, Plus, Trash2 } from 'lucide-react';
import { PALETTE, shortDate, useLifeClock, useLifeItems, useLifePrefs, useT } from '../../lib/life.ts';
import { addDays, enumerateDates } from '../../shared/dates.ts';
import { Empty, InlineForm, LifeCard, PageIntro, Pill, ProgressBar, Stat, inputClass } from '../../components/life/ui.tsx';

interface Book {
  title: string;
  author?: string;
  totalPages: number;
  currentPage: number;
  status: 'reading' | 'done' | 'want';
  color: string;
}

export function LibraryPage() {
  const t = useT();
  const { today, language } = useLifeClock();
  const { prefs, save } = useLifePrefs();
  const heatStart = addDays(today, -83);
  const books = useLifeItems(['book']);
  const logs = useLifeItems(['reading'], { from: heatStart, to: today });
  const [selected, setSelected] = useState<number | null>(null);
  const [form, setForm] = useState({ title: '', author: '', totalPages: '' });
  const [pageInput, setPageInput] = useState('');

  const shelf = books.byModule<Book>('book');
  const book = shelf.find((b) => b.id === selected) ?? shelf.find((b) => b.data.status === 'reading') ?? shelf[0];

  const pagesByDay = useMemo(() => {
    const map = new Map<string, number>();
    for (const l of logs.items) {
      if (l.itemDate) map.set(l.itemDate, (map.get(l.itemDate) || 0) + Number(l.data.pages || 0));
    }
    return map;
  }, [logs.items]);
  const days = enumerateDates(heatStart, today);
  const readDays = days.filter((d) => (pagesByDay.get(d) || 0) > 0);
  const best = Math.max(0, ...days.map((d) => pagesByDay.get(d) || 0));
  const avg = readDays.length ? Math.round(readDays.reduce((s, d) => s + (pagesByDay.get(d) || 0), 0) / readDays.length) : 0;
  let streak = 0;
  for (let d = (pagesByDay.get(today) ? today : addDays(today, -1)); (pagesByDay.get(d) || 0) > 0; d = addDays(d, -1)) streak++;
  const todayPages = pagesByDay.get(today) || 0;

  const shade = (pages: number) => {
    if (!pages) return 'var(--bg-surface-hover)';
    const r = pages / Math.max(prefs.readingGoal, 1);
    if (r < 0.5) return '#BFDBFE';
    if (r < 1) return '#60A5FA';
    if (r < 2) return '#2563EB';
    return '#1E3A8A';
  };

  const logPages = (b: (typeof shelf)[number], newPage: number) => {
    const clamped = Math.max(0, Math.min(b.data.totalPages, Math.round(newPage)));
    const delta = clamped - b.data.currentPage;
    void books.update(b.id, {
      ...b.data,
      currentPage: clamped,
      status: clamped >= b.data.totalPages ? 'done' : clamped > 0 ? 'reading' : b.data.status,
    });
    if (delta > 0) {
      const existing = logs.items.find((l) => l.itemDate === today && l.data.bookId === b.id);
      if (existing) void logs.update(existing.id, { ...existing.data, pages: Number(existing.data.pages || 0) + delta });
      else void logs.create('reading', { pages: delta, bookId: b.id }, today);
    }
  };

  return (
    <div className="space-y-5">
      <PageIntro eyebrow={t('Library', 'লাইব্রেরি')} title={t('Your reading life', 'আপনার পড়ার জীবন')}>
        <label className="text-xs text-[var(--text-secondary)] flex items-center gap-2">
          {t('Daily goal (pages)', 'দৈনিক লক্ষ্য (পৃষ্ঠা)')}
          <input type="number" min={1} className={`${inputClass} w-20`} value={prefs.readingGoal} onChange={(e) => save({ readingGoal: Math.max(1, Number(e.target.value)) })} />
        </label>
      </PageIntro>

      <div className="grid lg:grid-cols-[1.4fr_1fr] gap-5">
        <LifeCard title={t('Your shelf', 'আপনার তাক')} subtitle={t('Hover to pull one out, tap to open it', 'বই বের করতে মাউস রাখুন, খুলতে ট্যাপ করুন')} icon={Library} tint="#6366F1">
          {shelf.length === 0 ? (
            <Empty>{t('Your shelf is empty. Add a book below.', 'তাক খালি। নিচে বই যোগ করুন।')}</Empty>
          ) : (
            <div className="relative pt-4">
              <div className="flex items-end gap-1.5 overflow-x-auto pb-0 px-2 min-h-[220px]">
                {shelf.map((b, i) => {
                  const h = 150 + ((b.data.totalPages % 7) * 9 + (i % 3) * 6);
                  const active = book?.id === b.id;
                  return (
                    <button
                      key={b.id}
                      type="button"
                      onClick={() => setSelected(b.id)}
                      title={b.data.title}
                      className={`relative shrink-0 w-10 rounded-t-md rounded-b-sm text-white shadow-md transition-transform hover:-translate-y-3 ${active ? '-translate-y-4' : ''}`}
                      style={{ height: h, background: b.data.color, opacity: b.data.status === 'want' ? 0.6 : 1 }}
                    >
                      <span className="absolute inset-x-0 top-3 h-1 bg-white/40" />
                      <span className="absolute inset-0 flex items-center justify-center text-[11px] font-semibold [writing-mode:vertical-rl] rotate-180 px-1 py-4 truncate">
                        {b.data.title}
                      </span>
                      {b.data.status === 'done' && <span className="absolute bottom-1 inset-x-0 text-center text-[10px]">✓</span>}
                    </button>
                  );
                })}
              </div>
              <div className="h-3 rounded-sm bg-[#92400E] shadow-inner" />
            </div>
          )}
          <InlineForm
            onSubmit={() => {
              const totalPages = Number(form.totalPages);
              if (!form.title.trim() || !totalPages) return;
              void books.create('book', {
                title: form.title.trim(),
                author: form.author.trim(),
                totalPages,
                currentPage: 0,
                status: 'want',
                color: PALETTE[shelf.length % PALETTE.length],
              });
              setForm({ title: '', author: '', totalPages: '' });
            }}
          >
            <input className={`${inputClass} flex-1 min-w-[140px] mt-4`} placeholder={t('Book title', 'বইয়ের নাম')} value={form.title} onChange={(e) => setForm({ ...form, title: e.target.value })} />
            <input className={`${inputClass} w-36 mt-4`} placeholder={t('Author', 'লেখক')} value={form.author} onChange={(e) => setForm({ ...form, author: e.target.value })} />
            <input type="number" min={1} className={`${inputClass} w-24 mt-4`} placeholder={t('Pages', 'পৃষ্ঠা')} value={form.totalPages} onChange={(e) => setForm({ ...form, totalPages: e.target.value })} />
            <Pill tone="primary" type="submit">
              <Plus className="w-3.5 h-3.5" /> {t('Add book', 'বই যোগ')}
            </Pill>
          </InlineForm>
        </LifeCard>

        <LifeCard title={t('Reading now', 'এখন পড়ছি')} subtitle={`${todayPages} / ${prefs.readingGoal} ${t('pages today', 'পৃষ্ঠা আজ')}`} icon={BookOpen} tint="#8B5CF6">
          {book ? (
            <div>
              <div className="flex gap-4">
                <div className="w-24 h-36 rounded-lg shadow-lg flex items-end p-2 text-white text-xs font-semibold shrink-0" style={{ background: `linear-gradient(160deg, ${book.data.color}, #1E1B4B)` }}>
                  {book.data.title}
                </div>
                <div className="min-w-0 flex-1">
                  <p className="life-serif text-2xl leading-tight">{book.data.title}</p>
                  {book.data.author && <p className="text-xs text-[var(--text-secondary)]">{book.data.author}</p>}
                  <p className="text-sm mt-2">
                    {Math.round((book.data.currentPage / book.data.totalPages) * 100)}% · {t('p.', 'পৃ.')} {book.data.currentPage}/{book.data.totalPages}
                  </p>
                  <div className="mt-2">
                    <ProgressBar value={(book.data.currentPage / book.data.totalPages) * 100} color={book.data.color} />
                  </div>
                  <div className="flex gap-1 mt-3 flex-wrap">
                    {(['want', 'reading', 'done'] as const).map((s) => (
                      <Pill key={s} active={book.data.status === s} onClick={() => void books.update(book.id, { ...book.data, status: s })}>
                        {s === 'want' ? t('Want', 'পড়ব') : s === 'reading' ? t('Reading', 'পড়ছি') : t('Done', 'শেষ')}
                      </Pill>
                    ))}
                  </div>
                </div>
              </div>
              <div className="flex flex-wrap gap-2 mt-4">
                {[5, 10, 20].map((n) => (
                  <Pill key={n} onClick={() => logPages(book, book.data.currentPage + n)}>
                    +{n} {t('pages', 'পৃষ্ঠা')}
                  </Pill>
                ))}
              </div>
              <InlineForm
                onSubmit={() => {
                  const n = Number(pageInput);
                  if (!Number.isFinite(n) || pageInput === '') return;
                  logPages(book, n);
                  setPageInput('');
                }}
              >
                <input type="number" min={0} className={`${inputClass} w-36 mt-2`} placeholder={t('I am on page…', 'আমি এখন পৃষ্ঠা…')} value={pageInput} onChange={(e) => setPageInput(e.target.value)} />
                <Pill tone="primary" type="submit">
                  {t('Update', 'আপডেট')}
                </Pill>
                <Pill
                  tone="danger"
                  onClick={() => {
                    void books.remove(book.id);
                    setSelected(null);
                  }}
                >
                  <Trash2 className="w-3.5 h-3.5" />
                </Pill>
              </InlineForm>
            </div>
          ) : (
            <Empty>{t('Pick a book from the shelf.', 'তাক থেকে একটি বই বাছুন।')}</Empty>
          )}
        </LifeCard>
      </div>

      <LifeCard
        title={t('Last 12 weeks', 'গত ১২ সপ্তাহ')}
        subtitle={t('One square a day, darker means more pages', 'প্রতিদিন একটি ঘর, গাঢ় মানে বেশি পৃষ্ঠা')}
        icon={CalendarRange}
        tint="#2563EB"
        action={<span className="text-xs font-semibold text-[#2563EB]">🔥 {streak}-{t('day run', 'দিনের ধারা')}</span>}
      >
        <div className="grid grid-flow-col grid-rows-7 gap-1.5 w-fit max-w-full overflow-x-auto">
          {days.map((d) => (
            <div
              key={d}
              title={`${shortDate(d, language)}: ${pagesByDay.get(d) || 0} ${t('pages', 'পৃষ্ঠা')}`}
              className={`w-5 h-5 sm:w-6 sm:h-6 rounded-md ${d === today ? 'ring-2 ring-[var(--text-primary)]' : ''}`}
              style={{ background: shade(pagesByDay.get(d) || 0) }}
            />
          ))}
        </div>
        <div className="flex items-center gap-1 mt-2 text-[10px] text-[var(--text-muted)]">
          {t('Less', 'কম')}
          {[0, 0.3, 0.8, 1.5, 3].map((r) => (
            <span key={r} className="w-3 h-3 rounded-sm" style={{ background: shade(r * prefs.readingGoal) }} />
          ))}
          {t('More', 'বেশি')}
        </div>
        <div className="grid grid-cols-3 gap-2 mt-4">
          <Stat label={t('Best day', 'সেরা দিন')} value={best} hint={t('pages', 'পৃষ্ঠা')} />
          <Stat label={t('Days read', 'পড়ার দিন')} value={readDays.length} hint={`${t('of', '/')} 84`} />
          <Stat label={t('Average', 'গড়')} value={avg} hint={t('pages a day', 'পৃষ্ঠা/দিন')} />
        </div>
      </LifeCard>
    </div>
  );
}
