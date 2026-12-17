import { Injectable, inject } from '@angular/core';
import { Router } from '@angular/router';
import { Observable, map, catchError, throwError } from 'rxjs';
import { AuthService } from './auth.service';
import { SuperAdminService } from './super-admin.service';
import { AuthUser, UserRole } from '../models';

// Where we stash the SuperAdmin's prior AuthUser (if any) before swapping in the
// impersonated session. Kept separate from the active auth key so a normal logout
// doesn't accidentally drop the snapshot.
const PRIOR_SESSION_KEY = 'clothing_brand_admin_auth__prior';

@Injectable({
  providedIn: 'root'
})
export class ImpersonationService {
  private authService = inject(AuthService);
  private superAdminService = inject(SuperAdminService);
  private router = inject(Router);

  /**
   * Start an impersonation session as the given user. The SuperAdmin's prior
   * AuthUser (if any) is snapshotted so `stop()` can put it back. Navigates to
   * the right landing page for the target's role.
   */
  start(userId: string): Observable<AuthUser> {
    return this.superAdminService.impersonateUser(userId).pipe(
      map(result => {
        if (!result.success || !result.user) {
          throw new Error(result.message || 'Failed to start impersonation');
        }

        // Snapshot the existing auth session so we can restore it on Exit. If
        // there's no prior session (SuperAdmin opened the admin-management page
        // directly with no admin login), we save an empty marker so stop() knows
        // the difference between "no prior session" and "never impersonated".
        const prior = this.authService.user();
        localStorage.setItem(
          PRIOR_SESSION_KEY,
          JSON.stringify(prior ?? null)
        );

        const authUser = this.authService.setSessionFromAuthResponse(result.user, {
          impersonatedByEmail: 'SuperAdmin'
        });

        // Land on the most useful page for the target's role.
        const landing = authUser.role === UserRole.Admin ? '/dashboard' : '/shop';
        this.router.navigate([landing]);

        return authUser;
      }),
      catchError(error => {
        const message = error?.error?.message || error?.message || 'Impersonation failed';
        return throwError(() => new Error(message));
      })
    );
  }

  /**
   * Exit an active impersonation session. Restores the SuperAdmin's prior
   * session (or clears it if there was none) and sends them back to the
   * super-admin dashboard.
   */
  stop(): void {
    const snapshot = localStorage.getItem(PRIOR_SESSION_KEY);
    localStorage.removeItem(PRIOR_SESSION_KEY);

    if (snapshot && snapshot !== 'null') {
      try {
        const prior = JSON.parse(snapshot) as AuthUser;
        // Re-write the prior session directly so we don't trip the impersonation
        // flag again.
        this.authService.setSessionFromAuthResponse({
          userId: prior.id,
          email: prior.email,
          firstName: prior.firstName,
          lastName: prior.lastName,
          role: prior.role,
          token: prior.token,
          mustChangePassword: prior.mustChangePassword,
          isImpersonated: false
        });
      } catch {
        this.authService.clearLocalSession();
      }
    } else {
      this.authService.clearLocalSession();
    }

    this.router.navigate(['/super-admin/dashboard']);
  }

  hasSnapshot(): boolean {
    const v = localStorage.getItem(PRIOR_SESSION_KEY);
    return v !== null && v !== 'null' && v !== '';
  }
}
