import { Injectable } from '@angular/core';
import { HttpClient } from '@angular/common/http';
import { Observable } from 'rxjs';
import { environment } from '../../../environments/environment';
import { AdminSettings, AdminSettingsSave } from '../models/brand-settings.model';

export interface ApiResponse<T> {
  success: boolean;
  message?: string;
  data?: T;
}

export interface UploadResponse {
  success: boolean;
  message?: string;
  data?: {
    url: string;
    filename: string;
  };
}

@Injectable({
  providedIn: 'root'
})
export class SettingsService {
  private baseUrl = environment.apiUrl || 'http://localhost:5000/api';

  constructor(private http: HttpClient) {}

  // Get admin settings
  getSettings(): Observable<ApiResponse<AdminSettings>> {
    return this.http.get<ApiResponse<AdminSettings>>(`${this.baseUrl}/brand/admin-settings`);
  }

  // Update admin settings
  updateSettings(settings: AdminSettingsSave): Observable<ApiResponse<any>> {
    return this.http.put<ApiResponse<any>>(`${this.baseUrl}/brand/admin-settings`, settings);
  }

  // Upload logo
  uploadLogo(file: File): Observable<UploadResponse> {
    const formData = new FormData();
    formData.append('file', file);
    return this.http.post<UploadResponse>(`${this.baseUrl}/brand/upload-logo`, formData);
  }
}
