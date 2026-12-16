import { Component, OnInit, inject, effect, signal } from '@angular/core';
import { DOCUMENT } from '@angular/common';
import { NavigationEnd, Router, RouterOutlet } from '@angular/router';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { filter } from 'rxjs/operators';
import { AuthService } from './core/services/auth.service';
import { ThemeService } from './core/services/theme.service';
import { IdleSessionService } from './core/services/idle-session.service';
import { AdminSkinService } from './core/services/admin-skin.service';
import { IdlePromptComponent } from './shared/idle-prompt/idle-prompt.component';

/** Customer-facing areas. Every other route belongs to the admin. */
const CUSTOMER_AREA = /^\/(shop|auth|maintenance)?([/?#]|$)/;
/** Super-admin pages designed on a light background. */
const LIGHT_SUPER_ADMIN = /^\/super-admin\/(product-type-presets|admin-alerts|database)/;

@Component({
  selector: 'app-root',
  imports: [RouterOutlet, IdlePromptComponent],
  templateUrl: './app.html',
  styleUrl: './app.scss'
})
export class App implements OnInit {
  private authService = inject(AuthService);
  private themeService = inject(ThemeService);
  private idleService = inject(IdleSessionService);

  protected readonly title = signal('clothing-brand-admin');

  constructor() {
    inject(AdminSkinService);
    const body = inject(DOCUMENT).body;
    inject(Router).events.pipe(
      filter((e): e is NavigationEnd => e instanceof NavigationEnd),
      takeUntilDestroyed()
    ).subscribe(({ urlAfterRedirects: url }) => {
      const admin = !CUSTOMER_AREA.test(url);
      body.classList.toggle('adm', admin);
      body.classList.toggle('shop', !admin);
      body.classList.toggle('adm-night', url.startsWith('/super-admin') && !LIGHT_SUPER_ADMIN.test(url));
    });

    // Whenever the auth state OR the configured timeout changes, re-decide whether
    // the idle service should be running and with which timeout. This handles:
    //   - User logs in   → start
    //   - User logs out  → stop
    //   - Theme loads in → start (config arrived after the page)
    //   - Admin saves a new timeout value → restart with the new window
    effect(() => {
      const isAuthed = this.authService.isAuthenticated();
      const minutes = this.themeService.theme()?.idleTimeoutMinutes ?? 5;

      if (isAuthed && minutes > 0) {
        this.idleService.start(minutes);
      } else {
        this.idleService.stop();
      }
    });
  }

  ngOnInit(): void {
    // Force a fresh theme fetch on app boot so the idle timeout setting is current.
    // (Cached theme is applied earlier in the bootstrap chain for snappier first paint.)
    this.themeService.initializeTheme();
  }
}
