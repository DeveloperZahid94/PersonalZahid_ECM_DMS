import { inject } from '@angular/core';
import { Router, CanActivateFn } from '@angular/router';
import { SuperAdminService } from '../services/super-admin.service';

export const superAdminGuard: CanActivateFn = (route, state) => {
  const superAdminService = inject(SuperAdminService);
  const router = inject(Router);

  // Check if we have a stored token
  const token = superAdminService.getToken();

  if (!token) {
    router.navigate(['/super-admin/login']);
    return false;
  }

  // If we have a token, allow navigation
  // The API endpoints will return 401 if the token is invalid
  // and the service will handle logout on 401 responses
  return true;
};
