import { Injectable, inject } from '@angular/core';
import { HttpClient } from '@angular/common/http';
import { Observable, map } from 'rxjs';
import { environment } from '../../../environments/environment';

interface ApiResponse<T> { success: boolean; message?: string; data?: T; status?: string; }

/**
 * One row per product with at least one pending "notify me" request,
 * as returned by GET /api/stock-notifications/grouped.
 */
export interface StockNotificationGroup {
  productId: string;
  productName: string;
  productSlug: string;
  productImage: string | null;
  stockQuantity: number;
  pendingCount: number;
  oldestRequestAt: string;
  newestRequestAt: string;
}

export interface StockNotificationSendResult {
  sentCount: number;
  failedCount: number;
  productStillOutOfStock: boolean;
}

export interface StockNotificationRegisterResult {
  success: boolean;
  status: 'Registered' | 'AlreadyRegistered' | 'ProductInStock' | 'ProductNotFound';
  message: string;
}

@Injectable({ providedIn: 'root' })
export class StockNotificationService {
  private http = inject(HttpClient);
  private apiUrl = environment.apiUrl;

  /** Customer — register an email for restock notification on a product. */
  register(productId: string, email: string): Observable<StockNotificationRegisterResult> {
    return this.http
      .post<ApiResponse<unknown>>(`${this.apiUrl}/stock-notifications`, { productId, email })
      .pipe(map(r => ({
        success: !!r.success,
        status: (r.status as StockNotificationRegisterResult['status']) ?? 'Registered',
        message: r.message ?? ''
      })));
  }

  /** Admin — products with pending notification requests. */
  listGrouped(): Observable<StockNotificationGroup[]> {
    return this.http
      .get<ApiResponse<StockNotificationGroup[]>>(`${this.apiUrl}/stock-notifications/grouped`)
      .pipe(map(r => r.data ?? []));
  }

  /** Admin — trigger the broadcast for one product. */
  sendForProduct(productId: string): Observable<{ result: StockNotificationSendResult; message: string }> {
    return this.http
      .post<ApiResponse<StockNotificationSendResult>>(
        `${this.apiUrl}/stock-notifications/products/${productId}/send`,
        {}
      )
      .pipe(map(r => ({
        result: r.data ?? { sentCount: 0, failedCount: 0, productStillOutOfStock: false },
        message: r.message ?? ''
      })));
  }
}
