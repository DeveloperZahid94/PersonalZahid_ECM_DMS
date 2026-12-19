import { Injectable, inject } from '@angular/core';
import { Observable, map } from 'rxjs';
import { ApiService } from './api.service';
import {
  ExpenseCategory, ExpenseDetail, ExpensePage, ExpensePay, ExpenseQuery, ExpenseReport, ExpenseSave,
  Supplier, SupplierAdvance, SupplierLedger, SupplierSave
} from '../models/expense.model';

interface Answer<T> { success: boolean; data: T; message?: string }

/** The expense tracker's API: expenses, suppliers and their advances, and the report. */
@Injectable({ providedIn: 'root' })
export class ExpenseService {
  private readonly api = inject(ApiService);

  list(query: ExpenseQuery): Observable<ExpensePage> {
    return this.api.get<Answer<ExpensePage>>('expenses', query).pipe(map(r => r.data));
  }
  get(id: string): Observable<ExpenseDetail> {
    return this.api.get<Answer<ExpenseDetail>>(`expenses/${id}`).pipe(map(r => r.data));
  }
  create(expense: ExpenseSave): Observable<ExpenseDetail> {
    return this.api.post<Answer<ExpenseDetail>>('expenses', expense).pipe(map(r => r.data));
  }
  update(id: string, expense: ExpenseSave): Observable<ExpenseDetail> {
    return this.api.put<Answer<ExpenseDetail>>(`expenses/${id}`, expense).pipe(map(r => r.data));
  }
  pay(id: string, payment: ExpensePay): Observable<ExpenseDetail> {
    return this.api.post<Answer<ExpenseDetail>>(`expenses/${id}/payments`, payment).pipe(map(r => r.data));
  }
  void(id: string, reason: string): Observable<unknown> {
    return this.api.post(`expenses/${id}/void`, { reason });
  }
  voidPayment(paymentId: string, reason: string): Observable<unknown> {
    return this.api.post(`expenses/payments/${paymentId}/void`, { reason });
  }
  categories(): Observable<ExpenseCategory[]> {
    return this.api.get<Answer<ExpenseCategory[]>>('expenses/categories').pipe(map(r => r.data));
  }

  suppliers(archived = false): Observable<Supplier[]> {
    return this.api.get<Answer<Supplier[]>>('expenses/suppliers', { archived }).pipe(map(r => r.data));
  }
  supplier(id: string): Observable<SupplierLedger> {
    return this.api.get<Answer<SupplierLedger>>(`expenses/suppliers/${id}`).pipe(map(r => r.data));
  }
  saveSupplier(id: string | null, supplier: SupplierSave): Observable<Supplier> {
    return (id
      ? this.api.put<Answer<Supplier>>(`expenses/suppliers/${id}`, supplier)
      : this.api.post<Answer<Supplier>>('expenses/suppliers', supplier)).pipe(map(r => r.data));
  }
  archiveSupplier(id: string): Observable<unknown> {
    return this.api.post(`expenses/suppliers/${id}/archive`, {});
  }
  restoreSupplier(id: string): Observable<unknown> {
    return this.api.post(`expenses/suppliers/${id}/restore`, {});
  }
  giveAdvance(supplierId: string, advance: SupplierAdvance): Observable<SupplierLedger> {
    return this.api.post<Answer<SupplierLedger>>(`expenses/suppliers/${supplierId}/advances`, advance).pipe(map(r => r.data));
  }

  report(from: string, to: string): Observable<ExpenseReport> {
    return this.api.get<Answer<ExpenseReport>>('expenses/report', { from, to }).pipe(map(r => r.data));
  }
}
