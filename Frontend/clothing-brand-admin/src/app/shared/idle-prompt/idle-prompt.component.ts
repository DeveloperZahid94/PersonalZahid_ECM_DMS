import { Component, inject, computed } from '@angular/core';
import { CommonModule } from '@angular/common';
import { IdleSessionService } from '../../core/services/idle-session.service';

/**
 * Full-screen overlay shown when the idle-session service decides the user has been
 * inactive too long. Self-renders only when `isPrompting` is true.
 *
 * Mounted once at the app root so it covers both customer and admin shells.
 */
@Component({
  selector: 'app-idle-prompt',
  standalone: true,
  imports: [CommonModule],
  template: `
    @if (idleService.isPrompting()) {
      <div class="idle-backdrop" role="alertdialog" aria-modal="true" aria-labelledby="idle-title">
        <div class="idle-card">
          <div class="idle-icon">
            <i class="bi bi-hourglass-split"></i>
          </div>
          <h2 id="idle-title">Are you still there?</h2>
          <p>
            You've been idle for a while. For your security, you'll be signed out
            automatically in <strong>{{ secondsLeft() }}</strong> second{{ secondsLeft() === 1 ? '' : 's' }}.
          </p>

          <div class="idle-progress">
            <div class="idle-progress-bar" [style.width.%]="progressPercent()"></div>
          </div>

          <div class="idle-actions">
            <button type="button" class="btn-logout" (click)="logOut()">
              <i class="bi bi-box-arrow-right"></i> Sign out now
            </button>
            <button type="button" class="btn-continue" (click)="continue()" cdkFocusInitial autofocus>
              <i class="bi bi-check-lg"></i> I'm still here
            </button>
          </div>
        </div>
      </div>
    }
  `,
  styles: [`
    .idle-backdrop {
      position: fixed;
      inset: 0;
      background: rgba(15, 23, 42, 0.7);
      backdrop-filter: blur(4px);
      -webkit-backdrop-filter: blur(4px);
      display: flex;
      align-items: center;
      justify-content: center;
      z-index: 5000;
      padding: 1rem;
      animation: idle-fade 0.18s ease;
    }

    .idle-card {
      background: white;
      border-radius: 16px;
      max-width: 440px;
      width: 100%;
      padding: 2rem 1.75rem 1.75rem;
      text-align: center;
      box-shadow: 0 25px 60px rgba(0, 0, 0, 0.35);
      animation: idle-scale 0.2s ease;
    }

    .idle-icon {
      width: 64px;
      height: 64px;
      border-radius: 50%;
      background: linear-gradient(135deg, #fef3c7 0%, #fde68a 100%);
      color: #b45309;
      margin: 0 auto 0.875rem;
      font-size: 1.875rem;
      display: flex;
      align-items: center;
      justify-content: center;
    }

    h2 {
      margin: 0 0 0.5rem;
      font-size: 1.25rem;
      font-weight: 700;
      color: var(--adm-ink);
    }

    p {
      margin: 0 0 1.25rem;
      color: var(--adm-ink-2);
      font-size: 0.9375rem;
      line-height: 1.5;
    }
    p strong { color: var(--adm-ink); font-variant-numeric: tabular-nums; }

    .idle-progress {
      width: 100%;
      height: 6px;
      background: var(--adm-line);
      border-radius: 999px;
      overflow: hidden;
      margin-bottom: 1.5rem;
    }
    .idle-progress-bar {
      height: 100%;
      background: linear-gradient(90deg, #ef4444 0%, #f59e0b 100%);
      border-radius: 999px;
      transition: width 1s linear;
    }

    .idle-actions {
      display: flex;
      gap: 0.625rem;
      justify-content: center;
      flex-wrap: wrap;
    }

    .btn-logout, .btn-continue {
      display: inline-flex;
      align-items: center;
      gap: 0.4375rem;
      padding: 0.6875rem 1.25rem;
      border-radius: 10px;
      font-weight: 600;
      font-size: 0.9375rem;
      cursor: pointer;
      border: 1px solid transparent;
      transition: all 0.15s ease;
    }
    .btn-logout {
      background: white;
      border-color: var(--adm-line);
      color: var(--adm-ink-2);
    }
    .btn-logout:hover { background: var(--adm-surface-2); color: var(--adm-ink); }

    .btn-continue {
      background: linear-gradient(135deg, var(--adm-accent-strong) 0%, var(--adm-accent-strong) 100%);
      color: white;
      box-shadow: 0 4px 12px rgba(var(--adm-accent-rgb), 0.35);
    }
    .btn-continue:hover { box-shadow: 0 6px 16px rgba(var(--adm-accent-rgb), 0.5); transform: translateY(-1px); }
    .btn-continue:focus-visible { outline: 3px solid rgba(var(--adm-accent-rgb), 0.4); outline-offset: 3px; }

    @keyframes idle-fade { from { opacity: 0; } to { opacity: 1; } }
    @keyframes idle-scale { from { opacity: 0; transform: scale(0.96); } to { opacity: 1; transform: scale(1); } }

    @media (max-width: 480px) {
      .idle-card { padding: 1.5rem 1.25rem 1.25rem; }
      .idle-actions { flex-direction: column-reverse; }
      .btn-logout, .btn-continue { width: 100%; justify-content: center; }
    }
  `]
})
export class IdlePromptComponent {
  idleService = inject(IdleSessionService);

  secondsLeft = computed(() => this.idleService.countdownSeconds());

  // Bar shrinks from 100% → 0% as the countdown ticks down.
  progressPercent = computed(() => {
    const total = IdleSessionService.PROMPT_GRACE_SECONDS;
    const left = this.idleService.countdownSeconds();
    return Math.max(0, Math.min(100, (left / total) * 100));
  });

  continue(): void {
    this.idleService.continueSession();
  }

  logOut(): void {
    this.idleService.logOutNow();
  }
}
