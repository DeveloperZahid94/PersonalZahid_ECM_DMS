import { Injectable, signal, computed, inject } from '@angular/core';
import { HttpClient, HttpHeaders } from '@angular/common/http';
import { Router } from '@angular/router';
import { Observable, tap, catchError, throwError } from 'rxjs';
import { environment } from '../../../environments/environment';
import {
  BrandSettings,
  BrandSettingsSave,
  SuperAdminLoginResponse,
  DatabaseQueryResponse,
  DatabaseTableInfo,
  DatabaseHealth,
  DbAdminTable,
  ErrorLog,
  ErrorLogSummary,
  ErrorLogPagination
} from '../models/brand-settings.model';
import { UserMenuAccess, UpdateMenuAccessDto, MenuAccessItem } from '../models/menu-access.model';
import {
  AdminUser,
  CreateAdminDto,
  UpdateAdminDto,
  ManagedUser,
  PaginationMeta,
  ResetUserPasswordResult,
  ImpersonateResult,
  AuditLogEntry
} from '../models/user.model';
import { PaymentGateway, PaymentGatewaySave } from '../models/payment-gateway.model';

const SUPER_ADMIN_TOKEN_KEY = 'super_admin_token';

@Injectable({
  providedIn: 'root'
})
export class SuperAdminService {
  private baseUrl = environment.apiUrl;
  private router = inject(Router);

  private _isAuthenticated = signal(this.hasStoredToken());
  private _token = signal<string | null>(this.getStoredToken());

  isAuthenticated = computed(() => this._isAuthenticated());

  constructor(private http: HttpClient) {}

  login(password: string): Observable<SuperAdminLoginResponse> {
    return this.http.post<SuperAdminLoginResponse>(
      `${this.baseUrl}/superadmin/login`,
      { password }
    ).pipe(
      tap(response => {
        if (response.success && response.data?.accessToken) {
          this.setToken(response.data.accessToken);
        }
      }),
      catchError(error => {
        return throwError(() => new Error(error.error?.message || 'Login failed'));
      })
    );
  }

  logout(): void {
    localStorage.removeItem(SUPER_ADMIN_TOKEN_KEY);
    this._isAuthenticated.set(false);
    this._token.set(null);
  }

  validateToken(): Observable<{ success: boolean; isValid: boolean }> {
    return this.http.get<{ success: boolean; isValid: boolean }>(
      `${this.baseUrl}/superadmin/validate`,
      { headers: this.getAuthHeaders() }
    );
  }

  getBrandSettings(): Observable<{ success: boolean; data: BrandSettings }> {
    return this.http.get<{ success: boolean; data: BrandSettings }>(
      `${this.baseUrl}/superadmin/brand-settings`,
      { headers: this.getAuthHeaders() }
    ).pipe(
      catchError(error => this.handleAuthError(error))
    );
  }

  updateBrandSettings(settings: BrandSettingsSave): Observable<{ success: boolean; message: string }> {
    return this.http.put<{ success: boolean; message: string }>(
      `${this.baseUrl}/superadmin/brand-settings`,
      settings,
      { headers: this.getAuthHeaders() }
    ).pipe(
      catchError(error => this.handleAuthError(error))
    );
  }

  uploadLogo(file: File): Observable<{ success: boolean; data: { url: string }; message: string }> {
    const formData = new FormData();
    formData.append('file', file);

    return this.http.post<{ success: boolean; data: { url: string }; message: string }>(
      `${this.baseUrl}/superadmin/upload-logo`,
      formData,
      { headers: { 'Authorization': `Bearer ${this._token()}` } }
    );
  }

  uploadFavicon(file: File): Observable<{ success: boolean; data: { url: string }; message: string }> {
    const formData = new FormData();
    formData.append('file', file);

    return this.http.post<{ success: boolean; data: { url: string }; message: string }>(
      `${this.baseUrl}/superadmin/upload-favicon`,
      formData,
      { headers: { 'Authorization': `Bearer ${this._token()}` } }
    );
  }

  changePassword(currentPassword: string, newPassword: string): Observable<{ success: boolean; message: string }> {
    return this.http.post<{ success: boolean; message: string }>(
      `${this.baseUrl}/superadmin/change-password`,
      { currentPassword, newPassword },
      { headers: this.getAuthHeaders() }
    );
  }

  getToken(): string | null {
    return this._token();
  }

  // Database Monitor Methods
  getDatabaseTables(): Observable<{ success: boolean; data: DatabaseTableInfo[] }> {
    return this.http.get<{ success: boolean; data: DatabaseTableInfo[] }>(
      `${this.baseUrl}/superadmin/database/tables`,
      { headers: this.getAuthHeaders() }
    ).pipe(
      catchError(error => this.handleAuthError(error))
    );
  }

  executeQuery(query: string): Observable<DatabaseQueryResponse> {
    return this.http.post<DatabaseQueryResponse>(
      `${this.baseUrl}/superadmin/database/query`,
      { query },
      { headers: this.getAuthHeaders() }
    ).pipe(
      catchError(error => this.handleAuthError(error))
    );
  }

  getDatabaseHealth(): Observable<{ success: boolean; data: DatabaseHealth }> {
    return this.http.get<{ success: boolean; data: DatabaseHealth }>(
      `${this.baseUrl}/superadmin/database/health`,
      { headers: this.getAuthHeaders() }
    ).pipe(
      catchError(error => this.handleAuthError(error))
    );
  }

  // Database Backup / Clone Tools
  getDbTables(): Observable<{ success: boolean; data: DbAdminTable[] }> {
    return this.http.get<{ success: boolean; data: DbAdminTable[] }>(
      `${this.baseUrl}/superadmin/dbtools/tables`,
      { headers: this.getAuthHeaders() }
    ).pipe(catchError(error => this.handleAuthError(error)));
  }

  /** Full pg_dump download (returns the raw .sql blob). */
  downloadFullBackup(): Observable<Blob> {
    return this.http.get(`${this.baseUrl}/superadmin/dbtools/backup`, {
      headers: this.getAuthHeaders(),
      responseType: 'blob'
    });
  }

  backupTable(tableName: string): Observable<{ success: boolean; message?: string; data?: { newTable: string } }> {
    return this.http.post<{ success: boolean; message?: string; data?: { newTable: string } }>(
      `${this.baseUrl}/superadmin/dbtools/tables/backup`,
      { tableName },
      { headers: this.getAuthHeaders() }
    ).pipe(catchError(error => this.handleAuthError(error)));
  }

  cloneTable(sourceTable: string, newTableName: string, includeData: boolean): Observable<{ success: boolean; message?: string }> {
    return this.http.post<{ success: boolean; message?: string }>(
      `${this.baseUrl}/superadmin/dbtools/tables/clone`,
      { sourceTable, newTableName, includeData },
      { headers: this.getAuthHeaders() }
    ).pipe(catchError(error => this.handleAuthError(error)));
  }

  dropTable(tableName: string): Observable<{ success: boolean; message?: string }> {
    return this.http.delete<{ success: boolean; message?: string }>(
      `${this.baseUrl}/superadmin/dbtools/tables/${encodeURIComponent(tableName)}`,
      { headers: this.getAuthHeaders() }
    ).pipe(catchError(error => this.handleAuthError(error)));
  }

  // Error Log Methods
  getErrorLogs(params: {
    severity?: string;
    errorType?: string;
    endpoint?: string;
    isResolved?: boolean;
    fromDate?: string;
    toDate?: string;
    page?: number;
    pageSize?: number;
  } = {}): Observable<{ success: boolean; data: ErrorLog[]; pagination: ErrorLogPagination }> {
    const queryParams = new URLSearchParams();
    if (params.severity) queryParams.append('severity', params.severity);
    if (params.errorType) queryParams.append('errorType', params.errorType);
    if (params.endpoint) queryParams.append('endpoint', params.endpoint);
    if (params.isResolved !== undefined) queryParams.append('isResolved', String(params.isResolved));
    if (params.fromDate) queryParams.append('fromDate', params.fromDate);
    if (params.toDate) queryParams.append('toDate', params.toDate);
    if (params.page) queryParams.append('page', String(params.page));
    if (params.pageSize) queryParams.append('pageSize', String(params.pageSize));

    const url = `${this.baseUrl}/superadmin/error-logs${queryParams.toString() ? '?' + queryParams.toString() : ''}`;

    return this.http.get<{ success: boolean; data: ErrorLog[]; pagination: ErrorLogPagination }>(
      url,
      { headers: this.getAuthHeaders() }
    ).pipe(
      catchError(error => this.handleAuthError(error))
    );
  }

  getErrorLogSummary(): Observable<{ success: boolean; data: ErrorLogSummary }> {
    return this.http.get<{ success: boolean; data: ErrorLogSummary }>(
      `${this.baseUrl}/superadmin/error-logs/summary`,
      { headers: this.getAuthHeaders() }
    ).pipe(
      catchError(error => this.handleAuthError(error))
    );
  }

  getErrorLogById(id: string): Observable<{ success: boolean; data: ErrorLog }> {
    return this.http.get<{ success: boolean; data: ErrorLog }>(
      `${this.baseUrl}/superadmin/error-logs/${id}`,
      { headers: this.getAuthHeaders() }
    ).pipe(
      catchError(error => this.handleAuthError(error))
    );
  }

  resolveErrorLog(id: string, resolvedNote?: string): Observable<{ success: boolean; message: string }> {
    return this.http.put<{ success: boolean; message: string }>(
      `${this.baseUrl}/superadmin/error-logs/${id}/resolve`,
      { resolvedNote },
      { headers: this.getAuthHeaders() }
    ).pipe(
      catchError(error => this.handleAuthError(error))
    );
  }

  deleteErrorLog(id: string): Observable<{ success: boolean; message: string }> {
    return this.http.delete<{ success: boolean; message: string }>(
      `${this.baseUrl}/superadmin/error-logs/${id}`,
      { headers: this.getAuthHeaders() }
    ).pipe(
      catchError(error => this.handleAuthError(error))
    );
  }

  clearOldErrorLogs(daysToKeep: number): Observable<{ success: boolean; message: string }> {
    return this.http.delete<{ success: boolean; message: string }>(
      `${this.baseUrl}/superadmin/error-logs/clear/${daysToKeep}`,
      { headers: this.getAuthHeaders() }
    ).pipe(
      catchError(error => this.handleAuthError(error))
    );
  }

  // Menu Access Methods
  getAllUsersMenuAccess(): Observable<{ success: boolean; data: UserMenuAccess[] }> {
    return this.http.get<{ success: boolean; data: UserMenuAccess[] }>(
      `${this.baseUrl}/menuaccess/users`,
      { headers: this.getAuthHeaders() }
    ).pipe(
      catchError(error => this.handleAuthError(error))
    );
  }

  getUserMenuAccess(userId: string): Observable<{ success: boolean; data: MenuAccessItem[] }> {
    return this.http.get<{ success: boolean; data: MenuAccessItem[] }>(
      `${this.baseUrl}/menuaccess/user/${userId}`,
      { headers: this.getAuthHeaders() }
    ).pipe(
      catchError(error => this.handleAuthError(error))
    );
  }

  updateUserMenuAccess(updateDto: UpdateMenuAccessDto): Observable<{ success: boolean; message: string }> {
    return this.http.put<{ success: boolean; message: string }>(
      `${this.baseUrl}/menuaccess/update`,
      updateDto,
      { headers: this.getAuthHeaders() }
    ).pipe(
      catchError(error => this.handleAuthError(error))
    );
  }

  // Admin User Management Methods
  getAllAdmins(params: { search?: string; page?: number; pageSize?: number } = {}):
      Observable<{ success: boolean; data: AdminUser[]; pagination?: PaginationMeta }> {
    const qp = new URLSearchParams();
    if (params.search) qp.append('search', params.search);
    if (params.page) qp.append('page', String(params.page));
    if (params.pageSize) qp.append('pageSize', String(params.pageSize));
    const url = `${this.baseUrl}/superadmin/admins${qp.toString() ? '?' + qp.toString() : ''}`;
    return this.http.get<{ success: boolean; data: AdminUser[]; pagination?: PaginationMeta }>(
      url, { headers: this.getAuthHeaders() }
    ).pipe(
      catchError(error => this.handleAuthError(error))
    );
  }

  getAdminById(id: string): Observable<{ success: boolean; data: AdminUser }> {
    return this.http.get<{ success: boolean; data: AdminUser }>(
      `${this.baseUrl}/superadmin/admins/${id}`,
      { headers: this.getAuthHeaders() }
    ).pipe(
      catchError(error => this.handleAuthError(error))
    );
  }

  createAdmin(admin: CreateAdminDto): Observable<{ success: boolean; message: string; data?: { id: string; email: string } }> {
    return this.http.post<{ success: boolean; message: string; data?: { id: string; email: string } }>(
      `${this.baseUrl}/superadmin/admins`,
      admin,
      { headers: this.getAuthHeaders() }
    ).pipe(
      catchError(error => this.handleAuthError(error))
    );
  }

  updateAdmin(id: string, admin: UpdateAdminDto): Observable<{ success: boolean; message: string }> {
    return this.http.put<{ success: boolean; message: string }>(
      `${this.baseUrl}/superadmin/admins/${id}`,
      admin,
      { headers: this.getAuthHeaders() }
    ).pipe(
      catchError(error => this.handleAuthError(error))
    );
  }

  deleteAdmin(id: string): Observable<{ success: boolean; message: string }> {
    return this.http.delete<{ success: boolean; message: string }>(
      `${this.baseUrl}/superadmin/admins/${id}`,
      { headers: this.getAuthHeaders() }
    ).pipe(
      catchError(error => this.handleAuthError(error))
    );
  }

  deleteCustomer(id: string): Observable<{ success: boolean; message: string }> {
    return this.http.delete<{ success: boolean; message: string }>(
      `${this.baseUrl}/superadmin/customers/${id}`,
      { headers: this.getAuthHeaders() }
    ).pipe(
      catchError(error => this.handleAuthError(error))
    );
  }

  resetAdminPassword(id: string, newPassword: string): Observable<{ success: boolean; message: string }> {
    return this.http.post<{ success: boolean; message: string }>(
      `${this.baseUrl}/superadmin/admins/${id}/reset-password`,
      { newPassword },
      { headers: this.getAuthHeaders() }
    ).pipe(
      catchError(error => this.handleAuthError(error))
    );
  }

  /**
   * Reset any non-superadmin user's password. Pass newPassword to set a chosen
   * value, or omit it to let the backend generate a reveal-once temp password
   * (returned in `tempPassword`).
   */
  resetUserPassword(id: string, newPassword?: string): Observable<ResetUserPasswordResult> {
    return this.http.post<ResetUserPasswordResult>(
      `${this.baseUrl}/superadmin/users/${id}/reset-password`,
      { newPassword: newPassword || null },
      { headers: this.getAuthHeaders() }
    ).pipe(
      catchError(error => this.handleAuthError(error))
    );
  }

  impersonateUser(id: string): Observable<ImpersonateResult> {
    return this.http.post<ImpersonateResult>(
      `${this.baseUrl}/superadmin/users/${id}/impersonate`,
      {},
      { headers: this.getAuthHeaders() }
    ).pipe(
      catchError(error => this.handleAuthError(error))
    );
  }

  getCustomers(params: { search?: string; page?: number; pageSize?: number } = {}):
      Observable<{ success: boolean; data: ManagedUser[]; pagination: PaginationMeta }> {
    const qp = new URLSearchParams();
    if (params.search) qp.append('search', params.search);
    if (params.page) qp.append('page', String(params.page));
    if (params.pageSize) qp.append('pageSize', String(params.pageSize));
    const url = `${this.baseUrl}/superadmin/customers${qp.toString() ? '?' + qp.toString() : ''}`;
    return this.http.get<{ success: boolean; data: ManagedUser[]; pagination: PaginationMeta }>(
      url, { headers: this.getAuthHeaders() }
    ).pipe(
      catchError(error => this.handleAuthError(error))
    );
  }

  getAuditLog(params: { action?: string; targetUserId?: string; page?: number; pageSize?: number } = {}):
      Observable<{ success: boolean; data: AuditLogEntry[]; pagination: PaginationMeta }> {
    const qp = new URLSearchParams();
    if (params.action) qp.append('action', params.action);
    if (params.targetUserId) qp.append('targetUserId', params.targetUserId);
    if (params.page) qp.append('page', String(params.page));
    if (params.pageSize) qp.append('pageSize', String(params.pageSize));
    const url = `${this.baseUrl}/superadmin/audit-log${qp.toString() ? '?' + qp.toString() : ''}`;
    return this.http.get<{ success: boolean; data: AuditLogEntry[]; pagination: PaginationMeta }>(
      url, { headers: this.getAuthHeaders() }
    ).pipe(
      catchError(error => this.handleAuthError(error))
    );
  }

  // ---------- Payment Gateways (SuperAdmin) ----------

  getPaymentGateways(): Observable<{ success: boolean; data: PaymentGateway[] }> {
    return this.http.get<{ success: boolean; data: PaymentGateway[] }>(
      `${this.baseUrl}/superadmin/payment-gateways`,
      { headers: this.getAuthHeaders() }
    ).pipe(catchError(error => this.handleAuthError(error)));
  }

  createPaymentGateway(dto: PaymentGatewaySave): Observable<{ success: boolean; message: string; data?: PaymentGateway }> {
    return this.http.post<{ success: boolean; message: string; data?: PaymentGateway }>(
      `${this.baseUrl}/superadmin/payment-gateways`,
      dto,
      { headers: this.getAuthHeaders() }
    ).pipe(catchError(error => this.handleAuthError(error)));
  }

  updatePaymentGateway(id: string, dto: PaymentGatewaySave): Observable<{ success: boolean; message: string }> {
    return this.http.put<{ success: boolean; message: string }>(
      `${this.baseUrl}/superadmin/payment-gateways/${id}`,
      dto,
      { headers: this.getAuthHeaders() }
    ).pipe(catchError(error => this.handleAuthError(error)));
  }

  deletePaymentGateway(id: string): Observable<{ success: boolean; message: string }> {
    return this.http.delete<{ success: boolean; message: string }>(
      `${this.baseUrl}/superadmin/payment-gateways/${id}`,
      { headers: this.getAuthHeaders() }
    ).pipe(catchError(error => this.handleAuthError(error)));
  }

  updateCheckoutPaymentFlags(
    allowCod: boolean,
    allowOnlinePayment: boolean,
    enablePromoCodes: boolean
  ): Observable<{ success: boolean; message: string }> {
    return this.http.put<{ success: boolean; message: string }>(
      `${this.baseUrl}/superadmin/checkout-payment-flags`,
      { allowCod, allowOnlinePayment, enablePromoCodes },
      { headers: this.getAuthHeaders() }
    ).pipe(catchError(error => this.handleAuthError(error)));
  }

  setDefaultPaymentGateway(id: string): Observable<{ success: boolean; message: string }> {
    return this.http.post<{ success: boolean; message: string }>(
      `${this.baseUrl}/superadmin/payment-gateways/${id}/default`,
      {},
      { headers: this.getAuthHeaders() }
    ).pipe(catchError(error => this.handleAuthError(error)));
  }

  private setToken(token: string): void {
    localStorage.setItem(SUPER_ADMIN_TOKEN_KEY, token);
    this._isAuthenticated.set(true);
    this._token.set(token);
  }

  private getStoredToken(): string | null {
    return localStorage.getItem(SUPER_ADMIN_TOKEN_KEY);
  }

  private hasStoredToken(): boolean {
    return !!this.getStoredToken();
  }

  private getAuthHeaders(): HttpHeaders {
    return new HttpHeaders({
      'Authorization': `Bearer ${this._token()}`
    });
  }

  private handleAuthError(error: any): Observable<never> {
    if (error.status === 401) {
      this.logout();
      this.router.navigate(['/super-admin/login']);
    }
    return throwError(() => error);
  }
}
