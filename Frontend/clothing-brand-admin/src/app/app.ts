import { Component, OnInit, inject, effect, signal } from '@angular/core';
import { RouterOutlet } from '@angular/router';
import { AuthService } from './core/services/auth.service';
import { ThemeService } from './core/services/theme.service';
import { IdleSessionService } from './core/services/idle-session.service';
import { IdlePromptComponent } from './shared/idle-prompt/idle-prompt.component';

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
