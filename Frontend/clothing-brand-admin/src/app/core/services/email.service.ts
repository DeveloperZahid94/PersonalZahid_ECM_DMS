import { Injectable, inject } from '@angular/core';
import { HttpClient, HttpHeaders } from '@angular/common/http';
import { Observable, catchError, throwError } from 'rxjs';
import { Router } from '@angular/router';
import { environment } from '../../../environments/environment';
import { SuperAdminService } from './super-admin.service';
import {
  EmailServiceSettings,
  EmailServiceSettingsSave,
  EmailTemplate,
  EmailTemplateSave,
  EmailLog,
  EmailLogFilter,
  TestEmailRequest,
  EmailSettingsResponse,
  EmailTemplatesResponse,
  EmailTemplateResponse,
  EmailLogsResponse,
  EmailStatsResponse,
  EmailTemplatePreviewResponse,
  TestEmailResult
} from '../models/email-service.model';

@Injectable({
  providedIn: 'root'
})
export class EmailService {
  private baseUrl = `${environment.apiUrl}/emailservice`;
  private superAdminService = inject(SuperAdminService);
  private router = inject(Router);
  private http = inject(HttpClient);

  private getAuthHeaders(): HttpHeaders {
    const token = this.superAdminService.getToken();
    return new HttpHeaders({
      'Authorization': `Bearer ${token}`
    });
  }

  private handleAuthError(error: any): Observable<never> {
    if (error.status === 401) {
      this.superAdminService.logout();
      this.router.navigate(['/super-admin/login']);
    }
    return throwError(() => error);
  }

  // ==================== Settings ====================

  getSettings(): Observable<EmailSettingsResponse> {
    return this.http.get<EmailSettingsResponse>(
      `${this.baseUrl}/settings`,
      { headers: this.getAuthHeaders() }
    ).pipe(
      catchError(error => this.handleAuthError(error))
    );
  }

  updateSettings(settings: EmailServiceSettingsSave): Observable<{ success: boolean; message: string }> {
    return this.http.put<{ success: boolean; message: string }>(
      `${this.baseUrl}/settings`,
      settings,
      { headers: this.getAuthHeaders() }
    ).pipe(
      catchError(error => this.handleAuthError(error))
    );
  }

  sendTestEmail(request: TestEmailRequest): Observable<TestEmailResult> {
    return this.http.post<TestEmailResult>(
      `${this.baseUrl}/test`,
      request,
      { headers: this.getAuthHeaders() }
    ).pipe(
      catchError(error => this.handleAuthError(error))
    );
  }

  getStatus(): Observable<{ success: boolean; data: { isEnabled: boolean } }> {
    return this.http.get<{ success: boolean; data: { isEnabled: boolean } }>(
      `${this.baseUrl}/status`
    );
  }

  // ==================== Templates ====================

  getTemplates(): Observable<EmailTemplatesResponse> {
    return this.http.get<EmailTemplatesResponse>(
      `${this.baseUrl}/templates`,
      { headers: this.getAuthHeaders() }
    ).pipe(
      catchError(error => this.handleAuthError(error))
    );
  }

  getTemplate(templateKey: string): Observable<EmailTemplateResponse> {
    return this.http.get<EmailTemplateResponse>(
      `${this.baseUrl}/templates/${templateKey}`,
      { headers: this.getAuthHeaders() }
    ).pipe(
      catchError(error => this.handleAuthError(error))
    );
  }

  updateTemplate(templateKey: string, template: EmailTemplateSave): Observable<{ success: boolean; message: string }> {
    return this.http.put<{ success: boolean; message: string }>(
      `${this.baseUrl}/templates/${templateKey}`,
      template,
      { headers: this.getAuthHeaders() }
    ).pipe(
      catchError(error => this.handleAuthError(error))
    );
  }

  previewTemplate(templateKey: string): Observable<EmailTemplatePreviewResponse> {
    return this.http.get<EmailTemplatePreviewResponse>(
      `${this.baseUrl}/templates/${templateKey}/preview`,
      { headers: this.getAuthHeaders() }
    ).pipe(
      catchError(error => this.handleAuthError(error))
    );
  }

  // ==================== Logs ====================

  getLogs(filter: EmailLogFilter = {}): Observable<EmailLogsResponse> {
    const queryParams = new URLSearchParams();

    if (filter.provider) queryParams.append('provider', filter.provider);
    if (filter.emailType) queryParams.append('emailType', filter.emailType);
    if (filter.status) queryParams.append('status', filter.status);
    if (filter.recipientEmail) queryParams.append('recipientEmail', filter.recipientEmail);
    if (filter.fromDate) queryParams.append('fromDate', filter.fromDate);
    if (filter.toDate) queryParams.append('toDate', filter.toDate);
    if (filter.page) queryParams.append('page', String(filter.page));
    if (filter.pageSize) queryParams.append('pageSize', String(filter.pageSize));

    const url = `${this.baseUrl}/logs${queryParams.toString() ? '?' + queryParams.toString() : ''}`;

    return this.http.get<EmailLogsResponse>(
      url,
      { headers: this.getAuthHeaders() }
    ).pipe(
      catchError(error => this.handleAuthError(error))
    );
  }

  getLogStats(): Observable<EmailStatsResponse> {
    return this.http.get<EmailStatsResponse>(
      `${this.baseUrl}/logs/stats`,
      { headers: this.getAuthHeaders() }
    ).pipe(
      catchError(error => this.handleAuthError(error))
    );
  }
}
