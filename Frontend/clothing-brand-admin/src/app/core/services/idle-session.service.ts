import { Injectable, NgZone, inject, signal } from '@angular/core';
import { AuthService } from './auth.service';

/**
 * Tracks user activity (mouse, keyboard, touch) and emits an `isPrompting` signal
 * after `idleTimeoutMs` of inactivity. While the prompt is showing, a 60s countdown
 * runs; if it reaches zero, the user is auto-logged-out.
 *
 * Activity listeners run OUTSIDE Angular's zone (via NgZone.runOutsideAngular) so
 * we don't trigger change detection on every mousemove. Only the relevant signal
 * writes happen inside the zone.
 */
@Injectable({ providedIn: 'root' })
export class IdleSessionService {
  private authService = inject(AuthService);
  private zone = inject(NgZone);

  // Confirm-prompt grace period in seconds (fixed per product spec).
  static readonly PROMPT_GRACE_SECONDS = 60;

  // The same activity events most consumer apps watch. `passive: true` keeps
  // scrolling smooth.
  private static readonly ACTIVITY_EVENTS = [
    'mousemove', 'mousedown', 'keydown', 'wheel', 'touchstart', 'touchmove', 'scroll', 'click'
  ];

  // Public reactive state for the prompt component.
  isPrompting = signal(false);
  countdownSeconds = signal(IdleSessionService.PROMPT_GRACE_SECONDS);

  private idleTimeoutMs = 0;
  private idleTimerId: ReturnType<typeof setTimeout> | null = null;
  private countdownTimerId: ReturnType<typeof setInterval> | null = null;
  private activityHandler: (() => void) | null = null;
  private listenersAttached = false;

  /** Activate idle tracking. Idempotent — calling twice updates the timeout. */
  start(idleTimeoutMinutes: number): void {
    if (!Number.isFinite(idleTimeoutMinutes) || idleTimeoutMinutes <= 0) {
      // 0 / unset / invalid → caller wants timeout disabled. Stop any running timers.
      this.stop();
      return;
    }

    this.idleTimeoutMs = idleTimeoutMinutes * 60 * 1000;
    this.attachListeners();
    this.resetIdleTimer();
  }

  /** Fully tear down: no more activity tracking, no prompt. */
  stop(): void {
    this.clearIdleTimer();
    this.clearCountdown();
    this.detachListeners();
    this.isPrompting.set(false);
    this.countdownSeconds.set(IdleSessionService.PROMPT_GRACE_SECONDS);
  }

  /** User clicked "Continue". Hide the prompt and start the idle clock over. */
  continueSession(): void {
    this.clearCountdown();
    this.isPrompting.set(false);
    this.countdownSeconds.set(IdleSessionService.PROMPT_GRACE_SECONDS);
    if (this.idleTimeoutMs > 0) {
      this.resetIdleTimer();
    }
  }

  /** User clicked "Log out" (or the countdown reached zero). */
  logOutNow(): void {
    this.stop();
    this.authService.logout();
  }

  // ----- internals -----

  private attachListeners(): void {
    if (this.listenersAttached || typeof document === 'undefined') return;

    // One handler instance per service lifetime so removeEventListener works.
    this.activityHandler = () => {
      // Activity DURING the prompt should NOT silently revive the session — the
      // user has to explicitly click "Continue" within 60s. We only reset the
      // idle clock when the prompt is NOT visible.
      if (this.isPrompting()) return;
      this.resetIdleTimer();
    };

    this.zone.runOutsideAngular(() => {
      for (const evt of IdleSessionService.ACTIVITY_EVENTS) {
        document.addEventListener(evt, this.activityHandler!, { passive: true, capture: true });
      }
    });

    this.listenersAttached = true;
  }

  private detachListeners(): void {
    if (!this.listenersAttached || !this.activityHandler || typeof document === 'undefined') return;
    for (const evt of IdleSessionService.ACTIVITY_EVENTS) {
      document.removeEventListener(evt, this.activityHandler, { capture: true } as EventListenerOptions);
    }
    this.activityHandler = null;
    this.listenersAttached = false;
  }

  private resetIdleTimer(): void {
    this.clearIdleTimer();
    if (this.idleTimeoutMs <= 0) return;

    this.zone.runOutsideAngular(() => {
      this.idleTimerId = setTimeout(() => {
        // Hop back into the zone so the prompt component re-renders.
        this.zone.run(() => this.showPrompt());
      }, this.idleTimeoutMs);
    });
  }

  private clearIdleTimer(): void {
    if (this.idleTimerId !== null) {
      clearTimeout(this.idleTimerId);
      this.idleTimerId = null;
    }
  }

  private showPrompt(): void {
    this.isPrompting.set(true);
    this.countdownSeconds.set(IdleSessionService.PROMPT_GRACE_SECONDS);
    this.startCountdown();
  }

  private startCountdown(): void {
    this.clearCountdown();
    this.zone.runOutsideAngular(() => {
      this.countdownTimerId = setInterval(() => {
        this.zone.run(() => {
          const next = this.countdownSeconds() - 1;
          if (next <= 0) {
            // Grace expired — force logout.
            this.logOutNow();
          } else {
            this.countdownSeconds.set(next);
          }
        });
      }, 1000);
    });
  }

  private clearCountdown(): void {
    if (this.countdownTimerId !== null) {
      clearInterval(this.countdownTimerId);
      this.countdownTimerId = null;
    }
  }
}
