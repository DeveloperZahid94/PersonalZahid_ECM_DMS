import { ChangeDetectionStrategy, Component, computed, inject, signal } from '@angular/core';
import { FormBuilder, ReactiveFormsModule, Validators } from '@angular/forms';
import { RouterLink } from '@angular/router';
import { AuthService } from '../../../core/services/auth.service';
import { initials } from '../../../shared/shop/shop-copy';

@Component({
  selector: 'app-account',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [ReactiveFormsModule, RouterLink],
  template: `
    <div class="sh-wrap sh-page">
      <header>
        <span class="face" aria-hidden="true">{{ letters() }}</span>
        <div><h1 class="sh-h1">Hello, {{ user()?.firstName || 'there' }}</h1><p class="sh-lead">{{ user()?.email }}</p></div>
      </header>

      <ul>
        <li class="tint-almond"><a routerLink="/shop/orders"><i class="bi bi-box-seam" aria-hidden="true"></i><span><strong>My orders</strong>Follow, cancel or return</span><i class="bi bi-arrow-right" aria-hidden="true"></i></a></li>
        <li class="tint-pistachio"><a routerLink="/shop/cart"><i class="bi bi-bag" aria-hidden="true"></i><span><strong>My bag</strong>Pick up where you left off</span><i class="bi bi-arrow-right" aria-hidden="true"></i></a></li>
        <li class="tint-raisin"><a routerLink="/shop/contact"><i class="bi bi-chat-dots" aria-hidden="true"></i><span><strong>Get help</strong>Talk to us</span><i class="bi bi-arrow-right" aria-hidden="true"></i></a></li>
      </ul>

      <div class="rest">
        <section class="sh-panel">
          <h2 class="sh-h3">Your details</h2>
          <dl><div><dt>Name</dt><dd>{{ user()?.firstName }} {{ user()?.lastName }}</dd></div><div><dt>Email</dt><dd>{{ user()?.email }}</dd></div></dl>
          <button type="button" class="sh-btn sh-btn--line" (click)="auth.logout()">Sign out</button>
        </section>

        <section class="sh-panel">
          <h2 class="sh-h3">Change your password</h2>
          <form class="sh-form" [formGroup]="form" (ngSubmit)="save()">
            <div class="sh-field"><label for="pw-now">Current password</label><input id="pw-now" type="password" class="sh-input" formControlName="current" autocomplete="current-password"></div>
            <div class="sh-field"><label for="pw-new">New password</label><input id="pw-new" type="password" class="sh-input" formControlName="next" autocomplete="new-password"><small>At least 8 characters</small></div>
            @if (done()) { <p class="sh-note sh-note--ok" role="status"><i class="bi bi-check-circle" aria-hidden="true"></i><span>Your password has been changed.</span></p> }
            @if (problem()) { <p class="sh-note sh-note--bad" role="alert"><i class="bi bi-exclamation-circle" aria-hidden="true"></i><span>{{ problem() }}</span></p> }
            <button type="submit" class="sh-btn" [disabled]="form.invalid || busy()">@if (busy()) { <span class="sh-spin"></span> } Change password</button>
          </form>
        </section>
      </div>
    </div>
  `,
  styles: `
    :host { display: block; }
    header { display: flex; align-items: center; gap: 1.25rem; margin-bottom: clamp(1.5rem, 4vw, 2.5rem); }
    header > div { min-width: 0; }
    .sh-lead { margin-top: 0.25rem; overflow-wrap: anywhere; }
    .face { flex: none; display: grid; place-items: center; width: clamp(60px, 14vw, 84px); aspect-ratio: 1; border-radius: 50%; background: var(--sh-accent); color: #fff; font-family: var(--sh-display); font-size: clamp(1.4rem, 4vw, 2rem); font-weight: 850; }
    ul { display: grid; gap: 0.75rem; }
    li a { display: grid; grid-template-columns: auto 1fr auto; align-items: center; gap: 1rem; min-height: 92px; padding: 1.1rem 1.35rem; border-radius: 24px; background: var(--tint); color: var(--tint-ink); line-height: 1.35; }
    li i { font-size: 1.5rem; line-height: 1; transition: transform 0.25s var(--sh-ease); }
    li a:hover i:last-child { transform: translateX(5px); }
    li strong { display: block; font-family: var(--sh-display); line-height: 1; font-size: 2rem; font-weight: 850; letter-spacing: -0.005em; }
    .rest { display: grid; gap: 1rem; margin-top: 1rem; align-items: start; }
    dl { margin: 0 0 1.25rem; }
    dl div { display: grid; grid-template-columns: 5.5rem 1fr; padding-block: 0.6rem; border-bottom: 1px solid var(--sh-line); }
    dt { font-weight: 450; color: var(--sh-muted); }
    dd { margin: 0; font-weight: 600; overflow-wrap: anywhere; }
    form .sh-btn { justify-self: start; }
    @media (min-width: 900px) { ul { grid-template-columns: repeat(3, 1fr); gap: 1rem; } li a { min-height: 124px; } .rest { grid-template-columns: 1fr 1fr; } }
  `,
})
export class AccountComponent {
  protected readonly auth = inject(AuthService);
  protected readonly user = this.auth.user;
  protected readonly letters = computed(() => initials(this.user()?.firstName, this.user()?.lastName));

  protected readonly form = inject(FormBuilder).nonNullable.group({
    current: ['', Validators.required],
    next: ['', [Validators.required, Validators.minLength(8)]],
  });
  protected readonly busy = signal(false);
  protected readonly done = signal(false);
  protected readonly problem = signal<string | null>(null);

  protected save(): void {
    const { current, next } = this.form.getRawValue();
    this.busy.set(true);
    this.done.set(false);
    this.problem.set(null);
    this.auth.changePassword(current, next).subscribe({
      next: (r) => {
        this.busy.set(false);
        if (!r.success) return this.problem.set(r.message || 'Your password was not changed.');
        this.form.reset();
        this.done.set(true);
      },
      error: (e) => {
        this.busy.set(false);
        this.problem.set(e?.error?.message || e?.message || 'Your password was not changed. Please try again.');
      },
    });
  }
}
