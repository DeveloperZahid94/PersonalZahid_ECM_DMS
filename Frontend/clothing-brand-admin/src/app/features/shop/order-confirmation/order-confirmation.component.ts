import { ChangeDetectionStrategy, Component, OnInit, computed, inject } from '@angular/core';
import { toSignal } from '@angular/core/rxjs-interop';
import { ActivatedRoute, Router, RouterLink } from '@angular/router';
import { NutBowlComponent } from '../../../shared/components/nut-bowl/nut-bowl.component';

@Component({
  selector: 'app-order-confirmation',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [RouterLink, NutBowlComponent],
  template: `
    <div class="sh-wrap sh-page">
      <div class="done tint-pistachio">
        <div class="bowl">@defer (on immediate) { <adm-nut-bowl /> }</div>
        <div class="say">
          <h1 class="sh-h1">Thank you.<br>Your order is in.</h1>
          @if (orderNumber()) { <p class="number"><span>Order number</span><strong>{{ orderNumber() }}</strong></p> }
          <p>We will check it and let you know when it is confirmed, packed and on its way.@if (email()) { Updates go to <strong>{{ email() }}</strong>.}</p>
          @if (guest()) { <p>Keep the order number. With it and your email you can track the order at any time.</p> }
          <div class="go">
            @if (guest()) { <a class="sh-btn sh-btn--lg" routerLink="/shop/track-order" [queryParams]="{ order: orderNumber(), email: email() }">Track this order</a> }
            @else if (orderId()) { <a class="sh-btn sh-btn--lg" [routerLink]="['/shop/orders', orderId()]">See this order</a> }
            <a class="sh-btn sh-btn--line sh-btn--lg" routerLink="/shop/products">Keep shopping</a>
          </div>
        </div>
      </div>
      <p class="sh-muted help">Something not right? <a class="sh-link" routerLink="/shop/contact">Contact us</a> and mention the order number.</p>
    </div>
  `,
  styles: `
    :host { display: block; }
    .done { display: grid; overflow: hidden; border-radius: clamp(24px, 4vw, 40px); background: var(--tint); color: #fff; }
    .bowl { position: relative; height: clamp(230px, 60vw, 320px); }
    adm-nut-bowl { position: absolute; inset: 0; }
    .say { display: grid; align-content: center; gap: 1.1rem; padding: 0.5rem clamp(1.25rem, 5vw, 4rem) clamp(1.75rem, 5vw, 4rem); }
    .say p { max-width: 50ch; overflow-wrap: anywhere; }
    .number span { display: block; color: var(--sh-ink-2); }
    .number strong { font-family: var(--sh-display); font-size: clamp(1.3rem, 6vw, 1.9rem); font-weight: 850; letter-spacing: -0.005em; }
    .go { display: flex; flex-wrap: wrap; gap: 0.75rem; margin-top: 0.5rem; }
    .sh-btn--line { border-color: rgb(255 255 255 / 0.5); }
    .help { margin-top: 1.5rem; text-align: center; }
    @media (max-width: 559.98px) { .go .sh-btn { width: 100%; } }
    @media (min-width: 960px) { .done { grid-template-columns: 1.1fr 1fr; min-height: 540px; } .bowl { order: 1; height: auto; mask-image: linear-gradient(90deg, transparent, #000 12%); } .say { padding-block: 4rem; } }
  `,
})
export class OrderConfirmationComponent implements OnInit {
  private readonly router = inject(Router);
  private readonly query = toSignal(inject(ActivatedRoute).queryParamMap, { requireSync: true });
  protected readonly orderId = computed(() => this.query().get('orderId') ?? '');
  protected readonly orderNumber = computed(() => this.query().get('orderNumber') ?? '');
  protected readonly email = computed(() => this.query().get('email') ?? '');
  protected readonly guest = computed(() => this.query().get('guest') === 'true');

  ngOnInit(): void {
    if (!this.orderId() && !this.orderNumber()) void this.router.navigate(['/shop']);
  }
}
