import { Injectable, signal, computed } from '@angular/core';
import { Router } from '@angular/router';
import { BehaviorSubject, Observable, of, throwError } from 'rxjs';
import { tap, catchError, map } from 'rxjs/operators';
import { ApiService } from './api.service';
import { AuthUser, LoginRequest, LoginResponse, UserRole, RegisterRequest, RegisterResponse } from '../models';

const AUTH_KEY = 'clothing_brand_admin_auth';

/** Whether a token from the API is still within its time. The API itself checks that it is genuine. */
function isLive(token: string | undefined): boolean {
  try {
    const claims = JSON.parse(atob(token!.split('.')[1].replace(/-/g, '+').replace(/_/g, '/')));
    return claims.exp * 1000 > Date.now();
  } catch {
    return false;
  }
}

@Injectable({
  providedIn: 'root'
})
export class AuthService {
  private currentUserSubject = new BehaviorSubject<AuthUser | null>(this.getStoredUser());
  public currentUser$ = this.currentUserSubject.asObservable();

  // Signals for reactive state
  private _isAuthenticated = signal(this.hasStoredUser());
  private _currentUser = signal<AuthUser | null>(this.getStoredUser());

  isAuthenticated = computed(() => this._isAuthenticated());
  user = computed(() => this._currentUser());
  isAdmin = computed(() => this._currentUser()?.role === UserRole.Admin);
  // Drives the impersonation banner. Read by ImpersonationBannerComponent.
  isImpersonating = computed(() => this._currentUser()?.isImpersonated === true);
  // Drives the force-change-password redirect.
  mustChangePassword = computed(() => this._currentUser()?.mustChangePassword === true);

  constructor(
    private apiService: ApiService,
    private router: Router
  ) {}

  quickRegisterCustomer(email: string, firstName: string, lastName: string, password: string): Observable<AuthUser> {
    // Quick registration for customers during checkout
    return this.apiService.post<any>('auth/register-customer', {
      email,
      firstName,
      lastName,
      password
    }).pipe(
      map(response => {
        if (response.success && response.data) {
          const data = response.data;
          const authUser: AuthUser = {
            id: data.userId || data.id,
            email: data.email,
            firstName: data.firstName,
            lastName: data.lastName,
            role: data.role as UserRole || UserRole.Customer,
            token: data.token
          };
          this.setSession(authUser);
          return authUser;
        }
        throw new Error(response.message || 'Registration failed');
      }),
      catchError(error => {
        // Extract error message from API response
        const errorMessage = error.error?.message || error.message || 'Registration failed. Please try again.';
        console.error('Customer registration error:', error);
        return throwError(() => new Error(errorMessage));
      })
    );
  }

  login(credentials: LoginRequest): Observable<AuthUser> {
    return this.apiService.post<any>('auth/login', credentials).pipe(
      map(response => {
        if (response.success && response.data) {
          // Backend returns data directly as AuthResponseDto (userId, email, firstName, etc.)
          const data = response.data;
          const authUser: AuthUser = {
            id: data.userId || data.id,
            email: data.email,
            firstName: data.firstName,
            lastName: data.lastName,
            role: data.role as UserRole,
            token: data.token,
            mustChangePassword: data.mustChangePassword === true,
            isImpersonated: false
          };
          this.setSession(authUser);
          return authUser;
        }
        throw new Error(response.message || 'Login failed');
      }),
      catchError(error => {
        console.error('[AuthService] Login error:', error);
        return throwError(() => new Error(error.error?.message || 'Invalid email or password'));
      })
    );
  }

  /**
   * Replace the current session with one for the given user. Used by
   * ImpersonationService after a successful /superadmin/users/{id}/impersonate.
   * Does not call the login endpoint — the impersonate endpoint already returned
   * a server-issued session payload.
   */
  setSessionFromAuthResponse(data: any, opts: { impersonatedByEmail?: string } = {}): AuthUser {
    const authUser: AuthUser = {
      id: data.userId || data.id,
      email: data.email,
      firstName: data.firstName,
      lastName: data.lastName,
      role: data.role as UserRole,
      token: data.token,
      mustChangePassword: data.mustChangePassword === true,
      isImpersonated: data.isImpersonated === true,
      impersonatedByEmail: opts.impersonatedByEmail ?? data.impersonatedByEmail
    };
    this.setSession(authUser);
    return authUser;
  }

  changePassword(currentPassword: string, newPassword: string): Observable<{ success: boolean; message: string; token?: string }> {
    const userId = this.getUserId();
    if (!userId) {
      return throwError(() => new Error('Not authenticated'));
    }
    return this.apiService.post<{ success: boolean; message: string; token?: string }>(
      'auth/change-password',
      { userId, currentPassword, newPassword }
    ).pipe(
      tap(response => {
        // The old token stops working with the old password. Clearing mustChangePassword stops
        // route guards from redirecting back to the force-change screen.
        const current = this._currentUser();
        if (response.success && current) {
          this.setSession({ ...current, token: response.token ?? current.token, mustChangePassword: false });
        }
      }),
      catchError(error => {
        return throwError(() => new Error(error.error?.message || 'Failed to change password'));
      })
    );
  }

  register(registerData: RegisterRequest): Observable<AuthUser> {
    // Call the real API endpoint we just created
    return this.apiService.post<RegisterResponse>('auth/register', registerData).pipe(
      map(response => {
        if (response.success && response.data) {
          const authUser: AuthUser = {
            id: response.data.userId,
            email: response.data.email,
            firstName: response.data.firstName,
            lastName: response.data.lastName,
            role: response.data.role as UserRole,
            token: response.data.token
          };
          this.setSession(authUser);
          return authUser;
        }
        throw new Error(response.message || 'Registration failed');
      }),
      catchError(error => {
        console.error('Registration error:', error);
        return throwError(() => new Error(error.error?.message || error.message || 'Registration failed. Please try again.'));
      })
    );
  }

  logout(): void {
    this.clearLocalSession();
    this.router.navigate(['/auth/login']);
  }

  /**
   * Clear the in-memory + localStorage session without navigating. Used by
   * ImpersonationService when ending an impersonation that had no prior session
   * to restore — we don't want an auto-redirect to /auth/login fighting our
   * subsequent navigation to /super-admin/dashboard.
   */
  clearLocalSession(): void {
    localStorage.removeItem(AUTH_KEY);
    this.currentUserSubject.next(null);
    this._isAuthenticated.set(false);
    this._currentUser.set(null);
  }

  getToken(): string | null {
    const user = this.getStoredUser();
    return user?.token || null;
  }

  getUserId(): string | null {
    const user = this.getStoredUser();
    return user?.id || null;
  }

  getUserRole(): UserRole | null {
    const user = this.getStoredUser();
    return user?.role || null;
  }

  private setSession(user: AuthUser): void {
    localStorage.setItem(AUTH_KEY, JSON.stringify(user));
    this.currentUserSubject.next(user);
    this._isAuthenticated.set(true);
    this._currentUser.set(user);
  }

  private getStoredUser(): AuthUser | null {
    try {
      const stored = localStorage.getItem(AUTH_KEY);
      const user: AuthUser | null = stored ? JSON.parse(stored) : null;
      // An expired session, or one from before tokens were signed, is simply over: the visitor
      // carries on signed out instead of being sent to the sign-in page by the first failed call.
      return user && isLive(user.token) ? user : null;
    } catch {
      return null;
    }
  }

  private hasStoredUser(): boolean {
    return this.getStoredUser() !== null;
  }

  forgotPassword(email: string): Observable<{ success: boolean; message: string; resetToken?: string }> {
    return this.apiService.post<{ success: boolean; message: string; resetToken?: string }>('auth/forgot-password', { email }).pipe(
      map(response => response),
      catchError(error => {
        return throwError(() => new Error(error.error?.message || 'Failed to process request'));
      })
    );
  }

  resetPassword(email: string, token: string, newPassword: string): Observable<{ success: boolean; message: string }> {
    return this.apiService.post<{ success: boolean; message: string }>('auth/reset-password', {
      email,
      token,
      newPassword
    }).pipe(
      map(response => response),
      catchError(error => {
        return throwError(() => new Error(error.error?.message || 'Failed to reset password'));
      })
    );
  }

  validateResetToken(email: string, token: string): Observable<{ success: boolean; isValid: boolean }> {
    return this.apiService.get<{ success: boolean; isValid: boolean }>(`auth/validate-reset-token?email=${encodeURIComponent(email)}&token=${encodeURIComponent(token)}`).pipe(
      map(response => response),
      catchError(error => {
        return throwError(() => new Error(error.error?.message || 'Failed to validate token'));
      })
    );
  }

  // OTP Login Methods
  requestOtp(email: string): Observable<{ success: boolean; message: string; expiresInMinutes?: number }> {
    return this.apiService.post<{ success: boolean; message: string; expiresInMinutes?: number }>('auth/request-otp', { email }).pipe(
      map(response => response),
      catchError(error => {
        return throwError(() => new Error(error.error?.message || 'Failed to send OTP'));
      })
    );
  }

  verifyOtp(email: string, otpCode: string): Observable<AuthUser> {
    return this.apiService.post<any>('auth/verify-otp', { email, otpCode }).pipe(
      map(response => {
        if (response.success && response.data) {
          const data = response.data;
          const authUser: AuthUser = {
            id: data.userId || data.id,
            email: data.email,
            firstName: data.firstName,
            lastName: data.lastName,
            role: data.role as UserRole,
            token: data.token
          };
          this.setSession(authUser);
          return authUser;
        }
        throw new Error(response.message || 'OTP verification failed');
      }),
      catchError(error => {
        return throwError(() => new Error(error.error?.message || 'Invalid or expired OTP code'));
      })
    );
  }

  checkEmailServiceStatus(): Observable<{ isEmailEnabled: boolean }> {
    return this.apiService.get<{ success: boolean; isEmailEnabled: boolean }>('auth/email-status').pipe(
      map(response => ({ isEmailEnabled: response.isEmailEnabled ?? false })),
      catchError(() => of({ isEmailEnabled: false }))
    );
  }
}
