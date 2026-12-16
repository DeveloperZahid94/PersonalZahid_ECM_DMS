import { HttpInterceptorFn } from '@angular/common/http';
import { inject } from '@angular/core';
import { environment } from '../../../environments/environment';
import { DemoModeService } from '../services/demo-mode.service';

/** Pages that always show the real store, even while the admin is in demo mode. */
const REAL_PAGES = /^\/(shop|auth|maintenance|super-admin)(\/|$)/;

/** Sends admin requests to the demo store while demo mode is on. */
export const demoModeInterceptor: HttpInterceptorFn = (req, next) => {
  // Demo mode's own calls are made by the service this would inject.
  if (!req.url.startsWith(environment.apiUrl) || req.url.startsWith(`${environment.apiUrl}/demo/`) || REAL_PAGES.test(location.pathname)) {
    return next(req);
  }
  return inject(DemoModeService).active() ? next(req.clone({ setHeaders: { 'X-Demo-Mode': '1' } })) : next(req);
};
