import { Injectable, inject } from '@angular/core';
import { Observable, map } from 'rxjs';
import { ApiService } from './api.service';
import {
  OrderProfitDetail, OrderProfitPage, ProductCostRow, ProductCostSave, ProductCosts, ProductProfitReport, ProfitBasis, ProfitLoss
} from '../models/profit.model';

interface Answer<T> { success: boolean; data: T; message?: string }

/** Cost prices and profit (admins only). */
@Injectable({ providedIn: 'root' })
export class ProfitService {
  private readonly api = inject(ApiService);

  costs(productId?: string): Observable<ProductCostRow[]> {
    return this.api.get<Answer<ProductCostRow[]>>('profit/costs', productId ? { productId } : undefined).pipe(map(r => r.data));
  }
  saveCosts(costs: ProductCostSave[]): Observable<number> {
    return this.api.put<Answer<{ saved: number }>>('profit/costs', costs).pipe(map(r => r.data.saved));
  }
  /** Every cost of one product, as the product form has them. */
  saveProductCosts(productId: string, costs: ProductCosts): Observable<unknown> {
    return this.api.put(`profit/costs/${productId}`, costs);
  }
  fillMissing(): Observable<number> {
    return this.api.post<Answer<{ filled: number }>>('profit/costs/fill-missing', {}).pipe(map(r => r.data.filled));
  }
  setStockCategories(categories: { id: string; isStockPurchase: boolean }[]): Observable<unknown> {
    return this.api.put('profit/stock-categories', categories);
  }
  summary(from: string, to: string, basis: ProfitBasis): Observable<ProfitLoss> {
    return this.api.get<Answer<ProfitLoss>>('profit/summary', { from, to, basis }).pipe(map(r => r.data));
  }
  products(from: string, to: string): Observable<ProductProfitReport> {
    return this.api.get<Answer<ProductProfitReport>>('profit/products', { from, to }).pipe(map(r => r.data));
  }
  orders(q: { from: string; to: string; source?: string | null; sort?: string; page: number; pageSize: number }): Observable<OrderProfitPage> {
    return this.api.get<Answer<OrderProfitPage>>('profit/orders', q).pipe(map(r => r.data));
  }
  order(id: string): Observable<OrderProfitDetail> {
    return this.api.get<Answer<OrderProfitDetail>>(`profit/orders/${id}`).pipe(map(r => r.data));
  }
}
