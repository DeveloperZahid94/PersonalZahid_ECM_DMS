import { Injectable, inject } from '@angular/core';
import { HttpClient } from '@angular/common/http';
import { Observable, map } from 'rxjs';
import { environment } from '../../../environments/environment';
import {
  SizeChart,
  SizeChartSave,
  SizeChartSummary
} from '../models/size-chart.model';

interface ApiResponse<T> { success: boolean; message?: string; data?: T; }

@Injectable({ providedIn: 'root' })
export class SizeChartService {
  private http = inject(HttpClient);
  private apiUrl = environment.apiUrl;

  /** Admin — list of chart summaries (for the management page + the product-form dropdown). */
  listSummaries(includeInactive = false): Observable<SizeChartSummary[]> {
    return this.http
      .get<ApiResponse<SizeChartSummary[]>>(`${this.apiUrl}/sizecharts`, {
        params: { includeInactive }
      })
      .pipe(map(r => r.data ?? []));
  }

  /** Admin — full chart with rows. */
  getById(id: string): Observable<SizeChart | null> {
    return this.http
      .get<ApiResponse<SizeChart>>(`${this.apiUrl}/sizecharts/${id}`)
      .pipe(map(r => r.data ?? null));
  }

  create(dto: SizeChartSave): Observable<SizeChart> {
    return this.http
      .post<ApiResponse<SizeChart>>(`${this.apiUrl}/sizecharts`, dto)
      .pipe(map(r => {
        if (!r.success || !r.data) throw new Error(r.message || 'Failed to create size chart');
        return r.data;
      }));
  }

  update(id: string, dto: SizeChartSave): Observable<SizeChart> {
    return this.http
      .put<ApiResponse<SizeChart>>(`${this.apiUrl}/sizecharts/${id}`, dto)
      .pipe(map(r => {
        if (!r.success || !r.data) throw new Error(r.message || 'Failed to update size chart');
        return r.data;
      }));
  }

  delete(id: string): Observable<void> {
    return this.http
      .delete<ApiResponse<unknown>>(`${this.apiUrl}/sizecharts/${id}`)
      .pipe(map(() => undefined));
  }

  /**
   * Public — the customer storefront's "Size Guide" modal loads the chart
   * linked to a product. Returns null if the product has no chart assigned.
   */
  getForProduct(productId: string): Observable<SizeChart | null> {
    return this.http
      .get<ApiResponse<SizeChart | null>>(`${this.apiUrl}/sizecharts/by-product/${productId}`)
      .pipe(map(r => r.data ?? null));
  }
}
