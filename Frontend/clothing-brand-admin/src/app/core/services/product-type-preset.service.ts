import { Injectable, inject } from '@angular/core';
import { HttpClient } from '@angular/common/http';
import { Observable } from 'rxjs';
import { SuperAdminService } from './super-admin.service';
import { environment } from '../../../environments/environment';
import {
  ProductTypePreset,
  ProductTypePresetSave,
  ProductTypePresetListResponse
} from '../models';

@Injectable({ providedIn: 'root' })
export class ProductTypePresetService {
  private http = inject(HttpClient);
  private superAdmin = inject(SuperAdminService);

  private base = `${environment.apiUrl}/producttypepresets`;

  // The Super Admin pages must send their own token: the shared interceptor only adds the admin's.
  private superHeaders() {
    return { Authorization: `Bearer ${this.superAdmin.getToken() || ''}` };
  }

  getAll(includeInactive = false): Observable<ProductTypePresetListResponse> {
    return this.http.get<ProductTypePresetListResponse>(`${this.base}?includeInactive=${includeInactive}`,
      includeInactive ? { headers: this.superHeaders() } : {});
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
