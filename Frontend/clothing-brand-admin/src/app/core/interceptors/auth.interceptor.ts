import { HttpInterceptorFn } from '@angular/common/http';
import { inject } from '@angular/core';
import { AuthService } from '../services/auth.service';

export const authInterceptor: HttpInterceptorFn = (req, next) => {
  const authService = inject(AuthService);

  const token = authService.getToken();
  const userId = authService.getUserId();
  const userRole = authService.getUserRole();

  if (token) {
    // Debug: Log auth info being sent with requests (especially for menu access)
    if (req.url.includes('menuaccess')) {
      console.log('[AuthInterceptor] Request to:', req.url);
      console.log('[AuthInterceptor] X-User-Id:', userId);
      console.log('[AuthInterceptor] X-User-Role:', userRole);
    }

    const authReq = req.clone({
      setHeaders: {
        // Super Admin calls bring their own token.
        ...(req.headers.has('Authorization') ? {} : { Authorization: `Bearer ${token}` }),
        'X-User-Id': userId || '',
        'X-User-Role': userRole || ''
      }
    });
    return next(authReq);
  }

  return next(req);
};
