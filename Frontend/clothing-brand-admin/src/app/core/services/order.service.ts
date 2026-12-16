import { Injectable } from '@angular/core';
import { Observable } from 'rxjs';
import { ApiService } from './api.service';
import {
  OrderDto,
  OrderUpdateStatusDto,
  OrderListResponse,
  OrderResponse,
  OrderStatus,
  CheckoutRequest,
  CheckoutResponse,
  GuestCheckoutRequest,
  GuestOrderLookup
} from '../models';
import { ApiResponse } from '../models/api-response.model';
import { DashboardStats, DashboardStatsResponse } from '../models/report.model';

@Injectable({
  providedIn: 'root'
})
export class OrderService {
  private endpoint = 'orders';

  constructor(private api: ApiService) {}

  getAll(): Observable<OrderListResponse> {
    return this.api.get<OrderListResponse>(this.endpoint);
  }

  getById(id: string): Observable<OrderResponse> {
    return this.api.get<OrderResponse>(`${this.endpoint}/${id}`);
  }

  getByOrderNumber(orderNumber: string): Observable<OrderResponse> {
    return this.api.get<OrderResponse>(`${this.endpoint}/order-number/${orderNumber}`);
  }

  getByUser(userId: string): Observable<OrderListResponse> {
    return this.api.get<OrderListResponse>(`${this.endpoint}/user/${userId}`);
  }

  getByStatus(status: OrderStatus): Observable<OrderListResponse> {
    return this.api.get<OrderListResponse>(`${this.endpoint}/status/${status}`);
  }

  updateStatus(id: string, statusUpdate: OrderUpdateStatusDto): Observable<OrderResponse> {
    return this.api.put<OrderResponse>(`${this.endpoint}/${id}/status`, statusUpdate);
  }

  cancelOrder(id: string): Observable<OrderResponse> {
    return this.api.put<OrderResponse>(`${this.endpoint}/${id}/cancel`, {});
  }

  /** Permanently delete a single order. */
  delete(id: string): Observable<{ success: boolean; message?: string }> {
    return this.api.delete<{ success: boolean; message?: string }>(`${this.endpoint}/${id}`);
  }

  /** Permanently delete multiple orders at once. */
  bulkDelete(ids: string[]): Observable<{ success: boolean; message?: string; data?: { deleted: number } }> {
    return this.api.post<{ success: boolean; message?: string; data?: { deleted: number } }>(`${this.endpoint}/bulk-delete`, ids);
  }

  /** Mark an order's payment as received (Paid) - allowed once Delivered (e.g. COD). */
  markPaymentReceived(id: string): Observable<{ success: boolean; message?: string }> {
    return this.api.put<{ success: boolean; message?: string }>(`${this.endpoint}/${id}/mark-paid`, {});
  }

  getDashboardStats(): Observable<DashboardStatsResponse> {
    return this.api.get<DashboardStatsResponse>(`${this.endpoint}/dashboard/stats`);
  }

  checkout(checkoutData: CheckoutRequest): Observable<CheckoutResponse> {
    return this.api.post<CheckoutResponse>(`${this.endpoint}/checkout`, checkoutData);
  }

  // Guest checkout - no authentication required
  guestCheckout(checkoutData: GuestCheckoutRequest): Observable<CheckoutResponse> {
    return this.api.post<CheckoutResponse>(`${this.endpoint}/guest-checkout`, checkoutData);
  }

  // Lookup guest order by email and order number
  lookupGuestOrder(lookupData: GuestOrderLookup): Observable<OrderResponse> {
    return this.api.post<OrderResponse>(`${this.endpoint}/guest-order-lookup`, lookupData);
  }
}
