import { Injectable, inject } from '@angular/core';
import { HttpClient } from '@angular/common/http';
import { Observable } from 'rxjs';
import { ApiService } from './api.service';
import { SuperAdminService } from './super-admin.service';
import { environment } from '../../../environments/environment';
import { AdminAlertSave, AdminAlertListResponse } from '../models';

@Injectable({ providedIn: 'root' })
export class AdminAlertService {
  private api = inject(ApiService);
  private http = inject(HttpClient);
  private superAdmin = inject(SuperAdminService);

  private endpoint = 'adminalerts';
  private base = `${environment.apiUrl}/adminalerts`;

  // Writes are SuperAdmin-only → attach the SuperAdmin Bearer explicitly.
  private superHeaders() {
    return { Authorization: `Bearer ${this.superAdmin.getToken() || ''}` };
  }

  /** Active alerts (for the admin banner) or all (SuperAdmin list). */
  getAll(includeInactive = false): Observable<AdminAlertListResponse> {
    return this.api.get<AdminAlertListResponse>(`${this.endpoint}?includeInactive=${includeInactive}`);
  }

  create(alert: AdminAlertSave): Observable<{ success: boolean; message?: string; data?: { id: string } }> {
    return this.http.post<{ success: boolean; message?: string; data?: { id: string } }>(
      this.base, alert, { headers: this.superHeaders() });
  }

  update(id: string, alert: AdminAlertSave): Observable<{ success: boolean; message?: string }> {
    return this.http.put<{ success: boolean; message?: string }>(
      `${this.base}/${id}`, alert, { headers: this.superHeaders() });
  }

  delete(id: string): Observable<{ success: boolean; message?: string }> {
    return this.http.delete<{ success: boolean; message?: string }>(
      `${this.base}/${id}`, { headers: this.superHeaders() });
  }
}
