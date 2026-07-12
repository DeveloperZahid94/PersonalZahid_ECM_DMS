import { Injectable, inject } from '@angular/core';
import { Observable, map } from 'rxjs';
import { ApiService } from './api.service';
import {
  ReturnRequest,
  ReturnCreateRequest,
  ReturnStatusUpdate,
  ReturnEligibility
} from '../models/return.model';

@Injectable({ providedIn: 'root' })
export class ReturnService {
  private api = inject(ApiService);
  private endpoint = 'returns';

  // ---- Customer -----------------------------------------------------

  /** Can the current customer return items from this order, and which ones. */
  getEligibility(orderId: string): Observable<ReturnEligibility> {
    return this.api
      .get<{ success: boolean; data: ReturnEligibility }>(`${this.endpoint}/eligibility/${orderId}`)
      .pipe(map(r => r.data));
  }

  /** Submit a return request for selected items. */
  createReturn(payload: ReturnCreateRequest): Observable<{ success: boolean; message?: string; data?: { id: string } }> {
    return this.api.post(this.endpoint, payload);
  }

  /** Current customer's return requests. */
  getMyReturns(): Observable<ReturnRequest[]> {
    return this.api
      .get<{ success: boolean; data: ReturnRequest[] }>(`${this.endpoint}/my-returns`)
      .pipe(map(r => r.data || []));
  }

  // ---- Guest (no login; verified by order number + email + OTP) -----

  /** Returnable items for a guest order. */
  getGuestEligibility(orderNumber: string, email: string): Observable<ReturnEligibility> {
    return this.api
      .post<{ success: boolean; data: ReturnEligibility }>(`${this.endpoint}/guest/eligibility`, { orderNumber, email })
      .pipe(map(r => r.data));
  }

  /** Email a one-time verification code to the guest. */
  requestGuestOtp(orderNumber: string, email: string): Observable<{ success: boolean; message?: string }> {
    return this.api.post(`${this.endpoint}/guest/request-otp`, { orderNumber, email });
  }

  /** Submit a guest return after verifying the emailed OTP. */
  createGuestReturn(payload: { orderNumber: string; email: string; otp: string; reason?: string; items: { orderItemId: string; quantity: number }[] }): Observable<{ success: boolean; message?: string; data?: { id: string } }> {
    return this.api.post(`${this.endpoint}/guest`, payload);
  }

  // ---- Admin --------------------------------------------------------

  /** All returns, optionally filtered by status. */
  getAll(status?: string): Observable<ReturnRequest[]> {
    return this.api
      .get<{ success: boolean; data: { returns: ReturnRequest[]; totalCount: number } }>(this.endpoint, status ? { status } : undefined)
      .pipe(map(r => r.data?.returns || []));
  }

  getById(id: string): Observable<ReturnRequest> {
    return this.api
      .get<{ success: boolean; data: ReturnRequest }>(`${this.endpoint}/${id}`)
      .pipe(map(r => r.data));
  }

  /** Approve / reject / mark-refunded. */
  updateStatus(id: string, payload: ReturnStatusUpdate): Observable<{ success: boolean; message?: string }> {
    return this.api.put(`${this.endpoint}/${id}/status`, payload);
  }
}
