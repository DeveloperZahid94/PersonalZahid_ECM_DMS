import { Component, inject } from '@angular/core';
import { CommonModule } from '@angular/common';
import { AuthService } from '../../core/services/auth.service';
import { ImpersonationService } from '../../core/services/impersonation.service';

/**
 * Red top-of-screen banner shown whenever the active session was started via
 * SuperAdmin impersonation. Reads `authService.isImpersonating()` and gives the
 * SuperAdmin a one-click way to drop back into their own session.
 */
@Component({
  selector: 'app-impersonation-banner',
  standalone: true,
  imports: [CommonModule],
  template: `
    @if (auth.isImpersonating()) {
      <div class="impersonation-banner">
        <i class="bi bi-shield-fill-exclamation"></i>
        <span>
          <strong>Impersonation active</strong> — you are signed in as
          <strong>{{ auth.user()?.email }}</strong> on behalf of SuperAdmin.
          Actions you take here are attributed to this user.
        </span>
        <button type="button" class="exit-btn" (click)="exit()">
          <i class="bi bi-box-arrow-right"></i> Exit
        </button>
      </div>
    }
  `,
  styles: [`
    .impersonation-banner {
      position: sticky;
      top: 0;
      z-index: 2000;
      display: flex;
      align-items: center;
      gap: 0.75rem;
      padding: 0.6rem 1rem;
      background: repeating-linear-gradient(
        45deg,
        #b91c1c,
        #b91c1c 14px,
        #991b1b 14px,
        #991b1b 28px
      );
      color: white;
      font-size: 0.875rem;
      box-shadow: 0 2px 6px rgba(0, 0, 0, 0.25);
    }

    .impersonation-banner i {
      font-size: 1.25rem;
    }

    .impersonation-banner span {
      flex: 1;
    }

    .exit-btn {
      display: inline-flex;
      align-items: center;
      gap: 0.4rem;
      padding: 0.4rem 0.9rem;
      background: rgba(0, 0, 0, 0.35);
      border: 1px solid rgba(255, 255, 255, 0.4);
      border-radius: 6px;
      color: white;
      font-weight: 600;
      cursor: pointer;
      transition: background 0.15s;
    }

    .exit-btn:hover {
      background: rgba(0, 0, 0, 0.55);
    }
  `]
})
export class ImpersonationBannerComponent {
  auth = inject(AuthService);
  private impersonation = inject(ImpersonationService);

  exit(): void {
    this.impersonation.stop();
  }
}
