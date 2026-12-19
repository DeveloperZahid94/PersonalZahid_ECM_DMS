import { Injectable, computed, inject, signal } from '@angular/core';
import { Observable, map, tap } from 'rxjs';
import { ApiService } from './api.service';
import {
  CounterProduct, CounterQuote, CounterSale, CounterSaleResult, CounterSaleStatus, OrderBill
} from '../models/counter-sale.model';

interface Answer<T> { success: boolean; data: T; message?: string }

/** Counter sales (billing at the store) and printable bills. */
@Injectable({ providedIn: 'root' })
export class CounterSaleService {
  private readonly api = inject(ApiService);

  /** Whether this admin can bill at the counter, as the Super Admin set it under Menu Access. */
  readonly status = signal<CounterSaleStatus | null>(null);
  readonly usable = computed(() => !!this.status()?.allowed);

  loadStatus(): Observable<CounterSaleStatus> {
    return this.api.get<Answer<CounterSaleStatus>>('counter-sales/status').pipe(map(r => r.data), tap(s => this.status.set(s)));
  }
  products(): Observable<CounterProduct[]> {
    return this.api.get<Answer<CounterProduct[]>>('counter-sales/products').pipe(map(r => r.data));
  }
  quote(sale: CounterSale): Observable<CounterQuote> {
    return this.api.post<Answer<CounterQuote>>('counter-sales/quote', sale).pipe(map(r => r.data));
  }
  create(sale: CounterSale): Observable<CounterSaleResult> {
    return this.api.post<Answer<CounterSaleResult>>('counter-sales', sale).pipe(map(r => r.data));
  }
  bill(orderId: string): Observable<OrderBill> {
    return this.api.get<Answer<OrderBill>>(`orders/${orderId}/bill`).pipe(map(r => r.data));
  }
  /** Emails the bill to the customer; answers with what was done, in words. */
  emailBill(orderId: string, email: string): Observable<string> {
    return this.api.post<{ success: boolean; message: string }>(`orders/${orderId}/bill/email`, { email }).pipe(map(r => r.message));
  }
  /** What the courier labels of these orders need (up to 100). */
  labels(orderIds: string[]): Observable<OrderBill[]> {
    return this.api.post<Answer<OrderBill[]>>('orders/labels', { orderIds }).pipe(map(r => r.data));
  }
}
