/** Expense tracker. Dates are "yyyy-MM-dd"; amounts are rupees. */

export type ExpenseStatus = 'unpaid' | 'partial' | 'paid' | 'void';
export type PayMethod = 'cash' | 'upi' | 'bank' | 'card' | 'cheque';
export type PaymentMode = 'full' | 'part' | 'credit';

export interface ExpenseRow {
  id: string;
  date: string;
  categoryId: string;
  category: string;
  supplierId: string | null;
  supplier: string | null;
  description: string | null;
  reference: string | null;
  amount: number;
  paid: number;
  due: number;
  status: ExpenseStatus;
  dueDate: string | null;
  overdue: boolean;
  createdAt: string;
}

export interface ExpensePayment {
  id: string;
  kind: 'payment' | 'advance';
  amount: number;
  method: PayMethod | 'advance';
  paidOn: string;
  transactionRef: string | null;
  note: string | null;
  by: string | null;
  at: string;
  voidedAt: string | null;
  voidReason: string | null;
}

export interface ExpenseDetail extends ExpenseRow {
  version: number;
  createdBy: string | null;
  voidedAt: string | null;
  voidReason: string | null;
  voidedBy: string | null;
  advanceAvailable: number;
  payments: ExpensePayment[];
  duplicate?: boolean;
}

export interface ExpenseSummary {
  count: number;
  spent: number;
  paid: number;
  owed: number;
  unpaid: number;
  partial: number;
  paidCount: number;
  void: number;
  overdue: number;
}

export interface ExpensePage {
  summary: ExpenseSummary;
  items: ExpenseRow[];
  total: number;
}

export interface ExpenseQuery {
  from: string;
  to: string;
  status?: string;
  q?: string;
  supplierId?: string;
  categoryId?: string;
  page?: number;
  pageSize?: number;
}

export interface ExpenseSave {
  date: string;
  category: string;
  supplierId: string | null;
  amount: number;
  description: string | null;
  reference: string | null;
  dueDate: string | null;
  version?: number;
  payment?: PaymentMode;
  paidNow?: number;
  method?: PayMethod | null;
  transactionRef?: string | null;
  useAdvance?: number;
  key?: string;
}

export interface ExpensePay {
  amount: number;
  method: PayMethod | 'advance';
  paidOn: string;
  transactionRef?: string | null;
  note?: string | null;
  key: string;
}

export interface ExpenseCategory {
  id: string;
  name: string;
  uses: number;
}

export interface Supplier {
  id: string;
  name: string;
  phone: string | null;
  email: string | null;
  gstin: string | null;
  address: string | null;
  note: string | null;
  version: number;
  archived: boolean;
  owed: number;
  advance: number;
  openBills: number;
  bought: number;
  lastActivity: string | null;
}

export interface SupplierSave {
  name: string;
  phone: string | null;
  email: string | null;
  gstin: string | null;
  address: string | null;
  note: string | null;
  version: number;
}

export interface SupplierOpenBill {
  id: string;
  date: string;
  category: string;
  description: string | null;
  reference: string | null;
  amount: number;
  due: number;
  dueDate: string | null;
  overdue: boolean;
}

export interface SupplierLedgerEntry {
  type: 'bill' | 'payment' | 'advance' | 'from_advance';
  id: string;
  expenseId: string | null;
  date: string;
  amount: number;
  method: string | null;
  text: string | null;
  reference: string | null;
  voided: boolean;
  voidReason: string | null;
}

export interface SupplierLedger extends Supplier {
  open: SupplierOpenBill[];
  entries: SupplierLedgerEntry[];
}

export interface SupplierAdvance {
  amount: number;
  method: PayMethod;
  paidOn: string;
  transactionRef?: string | null;
  note?: string | null;
  key: string;
}

export interface ExpenseReport {
  from: string;
  to: string;
  spent: number;
  count: number;
  previousSpent: number;
  paidOnSpot: number;
  onCredit: number;
  paidOut: number;
  advancesGiven: number;
  byMethod: Record<PayMethod, number>;
  owedNow: number;
  advanceNow: number;
  overdueCount: number;
  overdueAmount: number;
  sales: number;
  salesOrders: number;
  salesOnline: number;
  salesStore: number;
  byCategory: { name: string; amount: number; count: number }[];
  bySupplier: { id: string; name: string; spent: number; paid: number; owed: number; advance: number }[];
  daily: { day: string; spent: number; paid: number }[];
}
