import { inject } from '@angular/core';
import { Router, CanActivateFn } from '@angular/router';
import { ThemeService } from '../services/theme.service';
import { AuthService } from '../services/auth.service';

/**
 * Blocks the public storefront when the SuperAdmin has enabled maintenance mode,
 * redirecting customers to the maintenance page. Admins are allowed through so
 * they can keep managing the store while it's in maintenance.
 */
export const maintenanceGuard: CanActivateFn = () => {
  const theme = inject(ThemeService);
  const auth = inject(AuthService);
  const router = inject(Router);

  const inMaintenance = theme.theme()?.maintenanceMode === true;
  if (!inMaintenance) {
    return true;
  }

  // Admins bypass maintenance so they can still reach the app.
  if (auth.isAuthenticated() && auth.isAdmin()) {
    return true;
  }

  return router.createUrlTree(['/maintenance']);
};
