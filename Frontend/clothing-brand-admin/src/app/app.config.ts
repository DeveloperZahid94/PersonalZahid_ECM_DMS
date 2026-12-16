import { ApplicationConfig, APP_INITIALIZER, provideBrowserGlobalErrorListeners, provideZoneChangeDetection } from '@angular/core';
import { provideRouter, TitleStrategy, withViewTransitions, withInMemoryScrolling } from '@angular/router';
import { provideHttpClient, withInterceptors } from '@angular/common/http';
import { provideAnimationsAsync } from '@angular/platform-browser/animations/async';
import { provideCharts, withDefaultRegisterables } from 'ng2-charts';

import { routes } from './app.routes';
import { demoModeInterceptor } from './core/interceptors/demo-mode.interceptor';
import { authInterceptor } from './core/interceptors/auth.interceptor';
import { errorInterceptor } from './core/interceptors/error.interceptor';
import { loadingInterceptor } from './core/interceptors/loading.interceptor';
import { ShopTitleStrategy } from './core/services/shop-title.strategy';
import { ThemeService } from './core/services/theme.service';

// Factory function for theme initialization
function initializeTheme(themeService: ThemeService) {
  return () => themeService.initializeTheme();
}

export const appConfig: ApplicationConfig = {
  providers: [
    provideBrowserGlobalErrorListeners(),
    provideZoneChangeDetection({ eventCoalescing: true }),
    provideRouter(
      routes,
      withViewTransitions(),
      // Scroll to top on new navigations (e.g. opening a product), but restore
      // the previous position on browser back/forward.
      withInMemoryScrolling({ scrollPositionRestoration: 'enabled', anchorScrolling: 'enabled' })
    ),
    { provide: TitleStrategy, useExisting: ShopTitleStrategy },
    provideHttpClient(
      withInterceptors([
        authInterceptor,
        demoModeInterceptor,
        errorInterceptor,
        loadingInterceptor
      ])
    ),
    provideAnimationsAsync(),
    provideCharts(withDefaultRegisterables()),
    // Initialize theme before app renders
    {
      provide: APP_INITIALIZER,
      useFactory: initializeTheme,
      deps: [ThemeService],
      multi: true
    }
  ]
};
