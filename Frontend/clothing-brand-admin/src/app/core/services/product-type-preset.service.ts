import { Injectable, inject } from '@angular/core';
import { HttpClient } from '@angular/common/http';
import { Observable } from 'rxjs';
import { ApiService } from './api.service';
import { SuperAdminService } from './super-admin.service';
import { environment } from '../../../environments/environment';
import {
  ProductTypePreset,
  ProductTypePresetSave,
  ProductTypePresetListResponse
} from '../models';

@Injectable({ providedIn: 'root' })
export class ProductTypePresetService {
  private api = inject(ApiService);
  private http = inject(HttpClient);
  private superAdmin = inject(SuperAdminService);

  // Controller route token resolves to "ProductTypePresets" (case-insensitive match).
  private endpoint = 'producttypepresets';
  private base = `${environment.apiUrl}/producttypepresets`;

  // Writes are SuperAdmin-only on the backend, so they must carry the SuperAdmin
  // Bearer token explicitly (the shared interceptor only sends the admin token).
  private superHeaders() {
    return { Authorization: `Bearer ${this.superAdmin.getToken() || ''}` };
  }

  getAll(includeInactive = false): Observable<ProductTypePresetListResponse> {
    return this.api.get<ProductTypePresetListResponse>(`${this.endpoint}?includeInactive=${includeInactive}`);
  }

  create(preset: ProductTypePresetSave): Observable<{ success: boolean; message?: string; data?: { id: string } }> {
    return this.http.post<{ success: boolean; message?: string; data?: { id: string } }>(
      this.base, preset, { headers: this.superHeaders() });
  }

  update(id: string, preset: ProductTypePresetSave): Observable<{ success: boolean; message?: string }> {
    return this.http.put<{ success: boolean; message?: string }>(
      `${this.base}/${id}`, preset, { headers: this.superHeaders() });
  }

  delete(id: string): Observable<{ success: boolean; message?: string }> {
    return this.http.delete<{ success: boolean; message?: string }>(
      `${this.base}/${id}`, { headers: this.superHeaders() });
  }
}
