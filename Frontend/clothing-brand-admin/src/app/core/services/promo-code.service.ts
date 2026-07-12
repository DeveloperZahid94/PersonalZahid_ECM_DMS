import { Injectable, inject } from '@angular/core';
import { HttpClient, HttpHeaders } from '@angular/common/http';
import { Observable, of, catchError } from 'rxjs';
import { environment } from '../../../environments/environment';
import { AuthService } from './auth.service';
import {
  PromoCode,
  PromoCodeSave,
  ApplyPromoCodeRequest,
  ApplyPromoCodeResponse
} from '../models/promo-code.model';

/**
 * Customer-facing + admin-facing promo-code APIs.
 *
 * - apply()   → public, used at checkout to validate + compute discount
 * - CRUD      → Admin/SuperAdmin only, used from the product edit page
 *
 * The admin CRUD endpoints expect the `X-User-Id` / `X-User-Role` headers used
 * elsewhere by RoleAuthorizationAttribute. We pull those from AuthService.
 */
@Injectable({ providedIn: 'root' })
export class PromoCodeService {
  private http = inject(HttpClient);
  private auth = inject(AuthService);
  private baseUrl = environment.apiUrl;

  // ---------- public (no auth required) ----------

  apply(request: ApplyPromoCodeRequest):
      Observable<{ success: boolean; data: ApplyPromoCodeResponse }> {
    return this.http.post<{ success: boolean; data: ApplyPromoCodeResponse }>(
      `${this.baseUrl}/promocodes/apply`,
      request
    ).pipe(
      catchError(() => of({
        success: false,
        data: { valid: false, message: 'Could not contact the server. Try again.', discountAmount: 0 }
      }))
    );
  }

  /** Public: active promo codes for a product (for the customer-facing badge / gating). */
  getActiveForProduct(productId: string): Observable<{ success: boolean; data: PromoCode[] }> {
    return this.http.get<{ success: boolean; data: PromoCode[] }>(
      `${this.baseUrl}/promocodes/active/product/${productId}`
    ).pipe(
      catchError(() => of({ success: false, data: [] as PromoCode[] }))
    );
  }

  // ---------- admin only ----------

  listForProduct(productId: string): Observable<{ success: boolean; data: PromoCode[] }> {
    return this.http.get<{ success: boolean; data: PromoCode[] }>(
      `${this.baseUrl}/promocodes/product/${productId}`,
      { headers: this.adminHeaders() }
    );
  }

  create(dto: PromoCodeSave): Observable<{ success: boolean; message: string; data?: PromoCode }> {
    return this.http.post<{ success: boolean; message: string; data?: PromoCode }>(
      `${this.baseUrl}/promocodes`,
      dto,
      { headers: this.adminHeaders() }
    );
  }

  update(id: string, dto: PromoCodeSave): Observable<{ success: boolean; message: string }> {
    return this.http.put<{ success: boolean; message: string }>(
      `${this.baseUrl}/promocodes/${id}`,
      dto,
      { headers: this.adminHeaders() }
    );
  }

  delete(id: string): Observable<{ success: boolean; message: string }> {
    return this.http.delete<{ success: boolean; message: string }>(
      `${this.baseUrl}/promocodes/${id}`,
      { headers: this.adminHeaders() }
    );
  }

  private adminHeaders(): HttpHeaders {
    return new HttpHeaders({
      'X-User-Id':   this.auth.getUserId() ?? '',
      'X-User-Role': this.auth.getUserRole() ?? ''
    });
  }
}
