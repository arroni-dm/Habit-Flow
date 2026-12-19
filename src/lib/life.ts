import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { useAuth } from '../context/AuthContext.tsx';
import { getLocalDateInTimezone, getLocalTimeInTimezone } from '../shared/dates.ts';
import type { LifeItem, LifeModule } from '../shared/types.ts';
import { apiFetch } from './api.ts';
import { tx } from './i18n.ts';

export interface LifePrefs {
  waterGoal: number;
  stepGoal: number;
  sleepGoal: number;
  monthlyBudget: number;
  readingGoal: number;
  currency: string;
}

export const DEFAULT_PREFS: LifePrefs = {
  waterGoal: 8,
  stepGoal: 8000,
  sleepGoal: 8,
  monthlyBudget: 30000,
  readingGoal: 20,
  currency: '৳',
};

export const PALETTE = [
  '#6366F1',
  '#22C55E',
  '#F59E0B',
  '#EC4899',
  '#06B6D4',
  '#A855F7',
  '#EF4444',
  '#14B8A6',
];

interface LifeQuery {
  from?: string;
  to?: string;
}

/**
 * Loads life-planner items for the given modules and exposes optimistic
 * create / update / remove helpers that keep local state in sync.
 */
export function useLifeItems(modules: LifeModule[], query: LifeQuery = {}) {
  const { pushToast } = useAuth();
  const [items, setItems] = useState<LifeItem[]>([]);
  const [loading, setLoading] = useState(true);
  const key = modules.join(',');
  const tempId = useRef(-1);
  // Latest data for items edited while their create request was still in flight
  const pendingEdits = useRef(new Map<number, Record<string, any>>());

  const load = useCallback(async () => {
    const params = new URLSearchParams({ modules: key });
    if (query.from) params.set('from', query.from);
    if (query.to) params.set('to', query.to);
    try {
      const res = await apiFetch<{ items: LifeItem[] }>(`/api/life?${params.toString()}`);
      setItems(res.items);
    } catch (error: any) {
      pushToast({ message: error?.message || 'Failed to load.', tone: 'error' });
    } finally {
      setLoading(false);
    }
  }, [key, query.from, query.to, pushToast]);

  useEffect(() => {
    void load();
  }, [load]);

  const create = useCallback(
    async (module: LifeModule, data: Record<string, any>, itemDate: string | null = null) => {
      const id = tempId.current--;
      const now = new Date().toISOString();
      const optimistic: LifeItem = { id, module, itemDate, data, createdAt: now, updatedAt: now };
      setItems((prev) => [...prev, optimistic]);
      try {
        const res = await apiFetch<{ item: LifeItem }>('/api/life', {
          method: 'POST',
          body: JSON.stringify({ module, itemDate, data }),
        });
        const pending = pendingEdits.current.get(id);
        pendingEdits.current.delete(id);
        if (pending) {
          setItems((prev) => prev.map((i) => (i.id === id ? { ...res.item, data: pending } : i)));
          await apiFetch(`/api/life/${res.item.id}`, {
            method: 'PATCH',
            body: JSON.stringify({ data: pending }),
          });
          return { ...res.item, data: pending };
        }
        setItems((prev) => prev.map((i) => (i.id === id ? res.item : i)));
        return res.item;
      } catch (error: any) {
        setItems((prev) => prev.filter((i) => i.id !== id));
        pushToast({ message: error?.message || 'Failed to save.', tone: 'error' });
        return null;
      }
    },
    [pushToast]
  );

  const update = useCallback(
    async (id: number, data: Record<string, any>, itemDate?: string | null) => {
      let previous: LifeItem | undefined;
      setItems((prev) =>
        prev.map((i) => {
          if (i.id !== id) return i;
          previous = i;
          return { ...i, data, itemDate: itemDate === undefined ? i.itemDate : itemDate };
        })
      );
      if (id < 0) {
        pendingEdits.current.set(id, data);
        return;
      }
      try {
        const body: Record<string, unknown> = { data };
        if (itemDate !== undefined) body.itemDate = itemDate;
        await apiFetch(`/api/life/${id}`, { method: 'PATCH', body: JSON.stringify(body) });
      } catch (error: any) {
        if (previous) {
          const restore = previous;
          setItems((prev) => prev.map((i) => (i.id === id ? restore : i)));
        }
        pushToast({ message: error?.message || 'Failed to update.', tone: 'error' });
      }
    },
    [pushToast]
  );

  const remove = useCallback(
    async (id: number) => {
      let previous: LifeItem | undefined;
      setItems((prev) => {
        previous = prev.find((i) => i.id === id);
        return prev.filter((i) => i.id !== id);
      });
      if (id < 0) return;
      try {
        await apiFetch(`/api/life/${id}`, { method: 'DELETE' });
      } catch (error: any) {
        if (previous) {
          const restore = previous;
          setItems((prev) => [...prev, restore]);
        }
        pushToast({ message: error?.message || 'Failed to delete.', tone: 'error' });
      }
    },
    [pushToast]
  );

  const byModule = useCallback(
    <T = Record<string, any>>(module: LifeModule) =>
      items.filter((i) => i.module === module) as LifeItem<T>[],
    [items]
  );

  return { items, loading, byModule, create, update, remove, reload: load };
}

/** Upserts a single "one per day" item such as water or steps. */
export function useDailyValue(
  life: ReturnType<typeof useLifeItems>,
  module: LifeModule,
  date: string
) {
  const item = life.items.find((i) => i.module === module && i.itemDate === date);
  const set = useCallback(
    (data: Record<string, any>) => {
      if (item) void life.update(item.id, { ...item.data, ...data });
      else void life.create(module, data, date);
    },
    [item, life, module, date]
  );
  return { item, data: (item?.data ?? {}) as Record<string, any>, set };
}

/** User-level life planner preferences stored as a single 'pref' item. */
export function useLifePrefs() {
  const life = useLifeItems(['pref']);
  const item = life.items[0];
  const prefs: LifePrefs = useMemo(() => ({ ...DEFAULT_PREFS, ...(item?.data ?? {}) }), [item]);
  const save = useCallback(
    (patch: Partial<LifePrefs>) => {
      const next = { ...prefs, ...patch };
      if (item) void life.update(item.id, next);
      else void life.create('pref', next);
    },
    [item, life, prefs]
  );
  return { prefs, save, loading: life.loading };
}

export function useLifeClock() {
  const { user, language } = useAuth();
  const [now, setNow] = useState(() => new Date());
  useEffect(() => {
    const t = setInterval(() => setNow(new Date()), 30_000);
    return () => clearInterval(t);
  }, []);
  const tz = user?.timezone || 'UTC';
  const today = getLocalDateInTimezone(now, tz);
  const time = getLocalTimeInTimezone(now, tz);
  const [h, m] = time.split(':').map(Number);
  return { now, today, time, minutes: h * 60 + m, hour: h, language, user };
}

export function useT() {
  const { language } = useAuth();
  return useCallback((en: string, bn: string) => tx(language, en, bn), [language]);
}

export function formatMoney(value: number, currency: string): string {
  const rounded = Math.round(value);
  const sign = rounded < 0 ? '-' : '';
  return `${sign}${currency}${Math.abs(rounded).toLocaleString('en-IN')}`;
}

export function minutesToHHMM(total: number): string {
  const clamped = Math.max(0, Math.min(24 * 60 - 1, Math.round(total)));
  const h = Math.floor(clamped / 60);
  const m = clamped % 60;
  return `${String(h).padStart(2, '0')}:${String(m).padStart(2, '0')}`;
}

export function hhmmToMinutes(value: string): number {
  const [h, m] = value.split(':').map(Number);
  return (h || 0) * 60 + (m || 0);
}

export function formatDuration(minutes: number): string {
  const h = Math.floor(minutes / 60);
  const m = Math.round(minutes % 60);
  if (h === 0) return `${m}m`;
  if (m === 0) return `${h}h`;
  return `${h}h ${m}m`;
}

/** Days from `today` until the next occurrence of a MM-DD date. */
export function daysUntilAnnual(monthDay: string, today: string): { days: number; date: string } {
  const [ty, tm, td] = today.split('-').map(Number);
  const [mm, dd] = monthDay.split('-').map(Number);
  const todayUtc = Date.UTC(ty, tm - 1, td);
  let year = ty;
  let target = Date.UTC(year, mm - 1, dd);
  if (target < todayUtc) {
    year += 1;
    target = Date.UTC(year, mm - 1, dd);
  }
  const date = `${year}-${String(mm).padStart(2, '0')}-${String(dd).padStart(2, '0')}`;
  return { days: Math.round((target - todayUtc) / 86_400_000), date };
}

export function daysBetween(from: string, to: string): number {
  const a = Date.parse(`${from}T00:00:00Z`);
  const b = Date.parse(`${to}T00:00:00Z`);
  return Math.round((b - a) / 86_400_000);
}

export function shortDate(iso: string, lang: 'en' | 'bn' = 'en'): string {
  const d = new Date(`${iso}T00:00:00Z`);
  return d.toLocaleDateString(lang === 'bn' ? 'bn-BD' : 'en-GB', {
    day: 'numeric',
    month: 'short',
    timeZone: 'UTC',
  });
}

/**
 * Resets a one-per-day value (water, steps…) to zero and offers an Undo toast.
 */
export function useResetDaily() {
  const { pushToast, language } = useAuth();
  return useCallback(
    (daily: ReturnType<typeof useDailyValue>, zero: Record<string, any>, label: string) => {
      const previous = { ...daily.data };
      daily.set(zero);
      pushToast({
        message: tx(language, `${label} reset to 0`, `${label} শূন্য করা হয়েছে`),
        undoLabel: tx(language, 'Undo', 'ফিরিয়ে আনুন'),
        onUndo: () => daily.set(previous),
      });
    },
    [pushToast, language]
  );
}
