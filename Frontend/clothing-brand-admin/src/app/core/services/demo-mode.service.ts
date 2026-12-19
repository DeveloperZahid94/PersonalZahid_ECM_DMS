import { HttpClient } from '@angular/common/http';
import { Injectable, computed, inject, signal } from '@angular/core';
import { environment } from '../../../environments/environment';
import { UserRole } from '../models';
import { AuthService } from './auth.service';

const STORAGE_KEY = 'admin_demo_mode';

/**
 * Demo mode: the admin works on a sample store (a separate database) instead of the
 * real one. Remembered per admin in this browser, so signing in as someone else
 * never starts in demo mode by surprise.
 */
@Injectable({ providedIn: 'root' })
export class DemoModeService {
  private readonly http = inject(HttpClient);
  private readonly auth = inject(AuthService);
  private readonly demoUserId = signal(localStorage.getItem(STORAGE_KEY));

  readonly available = computed(() => environment.demoMode && this.auth.user()?.role === UserRole.Admin);
  readonly active = computed(() => this.available() && this.demoUserId() === this.auth.user()?.id);
  readonly busy = signal(false);
  readonly error = signal('');

  /** @param path where to land afterwards: an open record may not exist in the other store. */
  toggle(path: string): void {
    if (this.active()) {
      localStorage.removeItem(STORAGE_KEY);
      this.reload(path);
    } else {
      this.prepare('start', path);
    }
  }

  reset(path: string): void {
    this.prepare('reset', path);
  }

  private prepare(action: 'start' | 'reset', path: string): void {
    const userId = this.auth.user()?.id;
    if (!userId || this.busy()) return;
    this.busy.set(true);
    this.error.set('');
    this.http.post<{ success: boolean }>(`${environment.apiUrl}/demo/${action}`, {}).subscribe({
      next: () => {
        localStorage.setItem(STORAGE_KEY, userId);
        this.reload(path);
      },
      error: err => {
        this.busy.set(false);
        this.error.set(err.status === 404
          ? 'Restart the API to turn on demo mode: the one running is an older version.'
          : err.error?.message || 'Demo mode could not start. Check that the API is running.');
      }
    });
  }

  /** A full load, so nothing fetched from one store stays on screen in the other. */
  private reload(path: string): void {
    window.location.assign(path);
  }
}
