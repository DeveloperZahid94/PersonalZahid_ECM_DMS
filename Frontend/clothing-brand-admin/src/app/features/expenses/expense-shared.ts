import { ExpenseCategory, ExpenseStatus, PayMethod } from '../../core/models/expense.model';

export const EXPENSE_STATUS: Record<ExpenseStatus, { label: string; tone: string }> = {
  unpaid: { label: 'On credit', tone: 'warn' },
  partial: { label: 'Part paid', tone: 'info' },
  paid: { label: 'Paid', tone: 'ok' },
  void: { label: 'Void', tone: 'bad' },
};

export const METHODS: { code: PayMethod; label: string; icon: string; refLabel: string }[] = [
  { code: 'cash', label: 'Cash', icon: 'cash-stack', refLabel: 'Receipt no.' },
  { code: 'upi', label: 'UPI', icon: 'phone', refLabel: 'UPI reference' },
  { code: 'bank', label: 'Bank transfer', icon: 'bank', refLabel: 'UTR / reference' },
  { code: 'card', label: 'Card', icon: 'credit-card', refLabel: 'Card slip no.' },
  { code: 'cheque', label: 'Cheque', icon: 'journal-text', refLabel: 'Cheque no.' },
];

export function methodLabel(method: string | null | undefined): string {
  if (method === 'advance') return 'From advance';
  return METHODS.find(m => m.code === method)?.label ?? method ?? '';
}

/** Offered while the shop has few categories of its own. */
export const SUGGESTED_CATEGORIES = [
  'Stock purchase', 'Packaging', 'Courier & shipping', 'Rent', 'Salaries', 'Electricity', 'Marketing',
  'Website & apps', 'Transport', 'Repairs', 'Bank & payment charges', 'Office supplies', 'Other',
];

/** The shop's own categories (most used first), then suggestions it has not used yet. */
export function categoryChoices(own: ExpenseCategory[]): string[] {
  const names = own.map(c => c.name);
  const taken = new Set(names.map(n => n.toLowerCase()));
  return [...names, ...SUGGESTED_CATEGORIES.filter(s => !taken.has(s.toLowerCase()))];
}

/** "1250", "1,250.5" → 1250.5; anything else, or more than two decimals → null. */
export function parseAmount(text: string | number | null | undefined): number | null {
  const s = String(text ?? '').replace(/[,\s₹]/g, '');
  return /^\d{1,10}(\.\d{1,2})?$/.test(s) ? Number(s) : null;
}

/** Today in India, as yyyy-MM-dd. */
export function today(): string {
  return dayText(new Date());
}

export function dayText(date: Date): string {
  return new Date(date.getTime() + 330 * 60_000).toISOString().slice(0, 10);
}

export function addDays(day: string, days: number): string {
  const d = new Date(day + 'T00:00:00Z');
  d.setUTCDate(d.getUTCDate() + days);
  return d.toISOString().slice(0, 10);
}

export function monthStart(day: string): string {
  return day.slice(0, 8) + '01';
}

/** "2026-12-19" → "19 Dec 2026". */
export function niceDay(day: string | null | undefined): string {
  if (!day) return '';
  const d = new Date(day + 'T00:00:00Z');
  return d.toLocaleDateString('en-IN', { day: 'numeric', month: 'short', year: 'numeric', timeZone: 'UTC' });
}

/** A random id. randomUUID needs https; a phone testing over the local network has plain http. */
export function newKey(): string {
  if (typeof crypto.randomUUID === 'function') return crypto.randomUUID();
  const b = crypto.getRandomValues(new Uint8Array(16));
  b[6] = (b[6] & 0x0f) | 0x40;
  b[8] = (b[8] & 0x3f) | 0x80;
  const h = Array.from(b, x => x.toString(16).padStart(2, '0')).join('');
  return `${h.slice(0, 8)}-${h.slice(8, 12)}-${h.slice(12, 16)}-${h.slice(16, 20)}-${h.slice(20)}`;
}

/** The message to show for a failed request. */
export function problem(e: unknown): string {
  const err = e as { error?: { message?: string }; message?: string; status?: number };
  if (err?.status === 0) return 'The server could not be reached. Check your connection and try again.';
  return err?.error?.message || err?.message || 'Something went wrong. Please try again.';
}
