import { addDays, monthStart, niceDay, today } from '../expenses/expense-shared';

export type PeriodCode = 'month' | 'lastMonth' | 'fy' | 'lastFy' | 'custom';

export const PERIODS: { code: PeriodCode; label: string }[] = [
  { code: 'month', label: 'This month' },
  { code: 'lastMonth', label: 'Last month' },
  { code: 'fy', label: 'This financial year' },
  { code: 'lastFy', label: 'Last financial year' },
  { code: 'custom', label: 'Pick dates' },
];

/** The financial year (1 April – 31 March) that a day falls in, as its first day. */
function fyStart(day: string): string {
  const year = Number(day.slice(0, 4));
  return Number(day.slice(5, 7)) >= 4 ? `${year}-04-01` : `${year - 1}-04-01`;
}

/** The dates of a period, up to today. */
export function periodDates(code: PeriodCode): { from: string; to: string } {
  const t = today();
  switch (code) {
    case 'lastMonth': { const end = addDays(monthStart(t), -1); return { from: monthStart(end), to: end }; }
    case 'fy': return { from: fyStart(t), to: t };
    case 'lastFy': { const start = fyStart(t); return { from: `${Number(start.slice(0, 4)) - 1}-04-01`, to: addDays(start, -1) }; }
    default: return { from: monthStart(t), to: t };
  }
}

export function periodLabel(from: string, to: string): string {
  return from === to ? niceDay(from) : `${niceDay(from)} – ${niceDay(to)}`;
}

/** "2026-12" → "Dec 2026". */
export function monthLabel(month: string): string {
  const d = new Date(month + '-01T00:00:00Z');
  return d.toLocaleDateString('en-IN', { month: 'short', year: 'numeric', timeZone: 'UTC' });
}

/** Profit as a share of sales, rounded; null when there were no sales. */
export function margin(profit: number, sales: number): number | null {
  return sales > 0 ? Math.round((profit / sales) * 1000) / 10 : null;
}

/** Green from a healthy margin, amber when thin, red at a loss. */
export function marginTone(m: number | null): string {
  if (m === null) return '';
  return m < 0 ? 'bad' : m < 10 ? 'warn' : 'ok';
}

/** A cost typed in a box: "", "120", "1,250.5" → number or null. Anything else → NaN. */
export function parseCost(text: string | number | null | undefined): number | null {
  const s = String(text ?? '').replace(/[,\s₹]/g, '');
  if (s === '') return null;
  return /^\d{1,8}(\.\d{1,2})?$/.test(s) ? Number(s) : NaN;
}
