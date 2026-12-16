import { ChangeDetectionStrategy, Component, OnInit, inject } from '@angular/core';
import { Router, RouterLink } from '@angular/router';
import { AuthService } from '../../../core/services/auth.service';

/** Guests choose here: sign in, or go straight on. */
@Component({
  selector: 'app-checkout-gate',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [RouterLink],
  template: `
    <div class="sh-wrap sh-page">
      <nav class="sh-crumbs" aria-label="Breadcrumb"><a routerLink="/shop/cart">Bag</a><span aria-current="page">Checkout</span></nav>
      <h1 class="sh-h1">How would you like to check out?</h1>
      <div class="ways">
        <section class="guest">
          <h2 class="sh-h2">As a guest</h2>
          <p>No account needed. We ask for your email and phone to send updates, and you can track the order with its number.</p>
          <a class="sh-btn sh-btn--lg" routerLink="/shop/checkout" [queryParams]="{ mode: 'guest' }">Continue as a guest</a>
        </section>
        <section class="sh-panel">
          <h2 class="sh-h2">With an account</h2>
          <p>See all your orders in one place, cancel or return from your order page, and download invoices.</p>
          <div>
            <a class="sh-btn sh-btn--line sh-btn--lg" routerLink="/auth/login" [queryParams]="back">Sign in</a>
            <a class="sh-btn sh-btn--line sh-btn--lg" routerLink="/auth/register" [queryParams]="back">Create account</a>
          </div>
        </section>
      </div>
    </div>
  `,
  styles: `
    :host { display: block; }
    .ways { display: grid; gap: 1rem; margin-top: clamp(1.5rem, 4vw, 2.5rem); }
    section { display: grid; align-content: start; gap: 1rem; padding: clamp(1.5rem, 4vw, 3rem); border-radius: clamp(24px, 3vw, 32px); }
    .guest { background: var(--sh-accent-soft); }
    p { max-width: 46ch; color: var(--sh-ink-2); }
    section > div { display: grid; gap: 0.75rem; }
    .sh-btn { margin-top: 0.5rem; justify-self: start; }
    section > div .sh-btn { margin-top: 0; justify-self: stretch; }
    @media (max-width: 559.98px) { .sh-btn { justify-self: stretch; } }
    @media (min-width: 560px) { section > div { grid-template-columns: auto auto; justify-content: start; margin-top: 0.5rem; } }
    @media (min-width: 900px) { .ways { grid-template-columns: 1fr 1fr; gap: 1.5rem; } }
  `,
})
export class CheckoutGateComponent implements OnInit {
  private readonly auth = inject(AuthService);
  private readonly router = inject(Router);
  protected readonly back = { returnUrl: '/shop/checkout' };

  ngOnInit(): void {
    if (this.auth.isAuthenticated()) void this.router.navigate(['/shop/checkout'], { replaceUrl: true });
  }
}
