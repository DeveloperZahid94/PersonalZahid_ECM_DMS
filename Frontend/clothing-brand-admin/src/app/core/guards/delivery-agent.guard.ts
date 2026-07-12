import { inject } from '@angular/core';
import { CanActivateFn, Router } from '@angular/router';
import { AuthService } from '../services/auth.service';
import { UserRole } from '../models';

export const deliveryAgentGuard: CanActivateFn = () => {
  const authService = inject(AuthService);
  const router = inject(Router);

  const user = authService.user();

  if (user && user.role === UserRole.DeliveryAgent) {
    return true;
  }

  // Redirect to login if not authenticated or not a delivery agent
  router.navigate(['/auth/login']);
  return false;
};

export const deliveryAgentOrAdminGuard: CanActivateFn = () => {
  const authService = inject(AuthService);
  const router = inject(Router);

  const user = authService.user();

  if (user && (user.role === UserRole.DeliveryAgent || user.role === UserRole.Admin || user.role === UserRole.SuperAdmin)) {
    return true;
  }

  router.navigate(['/auth/login']);
  return false;
};
