import { A11yModule } from '@angular/cdk/a11y';
import { DatePipe } from '@angular/common';
import { ChangeDetectionStrategy, Component, OnInit, computed, inject, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { MatSnackBar } from '@angular/material/snack-bar';
import { ActivatedRoute, RouterLink } from '@angular/router';
import { OrderDto } from '../../../core/models/order.model';
import { ReturnEligibility, ReturnEligibleItem } from '../../../core/models/return.model';
import { OrderService } from '../../../core/services/order.service';
import { ReturnService } from '../../../core/services/return.service';
import { OrderBodyComponent } from '../../../shared/shop/order-body.component';
import { STATUS_WORDS } from '../../../shared/shop/order-steps.component';
import { RupeePipe } from '../../../shared/shop/rupee.pipe';

@Component({
  selector: 'app-guest-order-tracking',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [A11yModule, DatePipe, FormsModule, RouterLink, OrderBodyComponent, RupeePipe],
  template: `
    <div class="sh-wrap sh-page">
      @if (order(); as o) {
        <header>
          <div><h1 class="sh-h1">{{ words[o.status] || o.status }}</h1><p class="sh-lead">{{ o.orderNumber }}, placed {{ o.createdAt | date: 'd MMMM y' }}</p></div>
          <div class="acts">
            @if (o.status === 'Delivered') { <button type="button" class="sh-btn sh-btn--line sh-btn--sm" (click)="openReturn()"><i class="bi bi-arrow-return-left" aria-hidden="true"></i> Return items</button> }
            <a class="sh-btn sh-btn--line sh-btn--sm" routerLink="/shop/contact"><i class="bi bi-chat-dots" aria-hidden="true"></i> Get help</a>
            <button type="button" class="sh-btn sh-btn--line sh-btn--sm" (click)="again()"><i class="bi bi-search" aria-hidden="true"></i> Track another</button>
          </div>
        </header>
        <app-order-body [order]="o" />
      } @else {
        <div class="find tint-walnut">
          <div class="form">
            <h1 class="sh-h1">Where is my order?</h1>
            <p>Type the order number from your confirmation. It starts with ORD.</p>
            <form class="sh-form" (ngSubmit)="search()">
              <div class="sh-field"><label for="t-number">Order number</label><input id="t-number" name="number" class="sh-input" [(ngModel)]="number" autocomplete="off" autocapitalize="characters" placeholder="ORD-20261216-AB12CD"></div>
              <div class="sh-field"><label for="t-email">Email <small>(optional)</small></label><input id="t-email" name="email" type="email" class="sh-input" [(ngModel)]="email" autocomplete="email"></div>
              @if (problem()) { <p class="sh-note sh-note--bad" role="alert"><i class="bi bi-exclamation-circle" aria-hidden="true"></i><span>{{ problem() }}</span></p> }
              <button type="submit" class="sh-btn sh-btn--lg" [disabled]="loading()">@if (loading()) { <span class="sh-spin"></span> } Track it</button>
            </form>
            <p class="sh-small">Have an account? <a class="sh-link" routerLink="/shop/orders">See all your orders</a></p>
          </div>
          <img src="nuts/kashmiri-walnuts.webp" alt="">
        </div>
      }
    </div>

    @if (returnOpen()) {
      <div class="sh-scrim" (click)="returnOpen.set(false)" (keydown.escape)="returnOpen.set(false)">
        <div class="sh-sheet sh-form" role="dialog" aria-modal="true" aria-labelledby="gr-title" cdkTrapFocus cdkTrapFocusAutoCapture (click)="$event.stopPropagation()">
          <header><h2 id="gr-title" class="sh-h3">Return items</h2><button type="button" class="sh-icon" (click)="returnOpen.set(false)" aria-label="Close"><i class="bi bi-x-lg" aria-hidden="true"></i></button></header>
          <div class="sh-field"><label for="gr-email">Email used for this order</label><input id="gr-email" type="email" class="sh-input" [(ngModel)]="returnEmail" [disabled]="!!eligibility()?.isEligible" autocomplete="email"></div>

          @if (eligibility(); as e) {
            @if (!e.isEligible) {
              <p class="sh-note sh-note--warn"><i class="bi bi-info-circle" aria-hidden="true"></i><span>{{ e.reason }}</span></p>
            } @else {
              <div>
                <p class="sh-muted">Choose what to send back. Returns are open for {{ e.returnWindowDays }} days after delivery.</p>
                @for (item of returnable(); track item.orderItemId) {
                  <div class="pick">
                    <label class="sh-check"><input type="checkbox" [disabled]="codeSent()" [checked]="!!picked()[item.orderItemId]" (change)="pick(item, picked()[item.orderItemId] ? 0 : 1)"><span><strong>{{ item.productName }}</strong><small>{{ item.unitPrice | rupee }}</small></span></label>
                    @if (picked()[item.orderItemId]; as n) {
                      <span class="sh-qty"><button type="button" [disabled]="codeSent()" (click)="pick(item, n - 1)" aria-label="One less"><i class="bi bi-dash" aria-hidden="true"></i></button><output>{{ n }}</output><button type="button" [disabled]="codeSent() || n >= item.returnableQuantity" (click)="pick(item, n + 1)" aria-label="One more"><i class="bi bi-plus" aria-hidden="true"></i></button></span>
                    }
                  </div>
                }
              </div>
              <div class="sh-field"><label for="gr-why">Why are you returning it? <small>(optional)</small></label><textarea id="gr-why" class="sh-input" rows="2" [(ngModel)]="reason" [disabled]="codeSent()"></textarea></div>
              @if (codeSent()) {
                <div class="sh-field"><label for="gr-code">6-digit code sent to {{ returnEmail }}</label><input id="gr-code" class="sh-input code" inputmode="numeric" autocomplete="one-time-code" maxlength="6" [(ngModel)]="code"><button type="button" class="sh-link" [disabled]="busy()" (click)="sendCode()">Send it again</button></div>
                <button type="button" class="sh-btn" [disabled]="busy() || code.trim().length < 6" (click)="submit()">@if (busy()) { <span class="sh-spin"></span> } Ask for a return</button>
              } @else {
                <button type="button" class="sh-btn" [disabled]="busy() || !items().length" (click)="sendCode()">@if (busy()) { <span class="sh-spin"></span> } Email me a code to confirm</button>
              }
            }
          } @else {
            <button type="button" class="sh-btn" [disabled]="busy() || !returnEmail.trim()" (click)="check()">@if (busy()) { <span class="sh-spin"></span> } Continue</button>
          }
        </div>
      </div>
    }
  `,
  styles: `
    :host { display: block; }
    header { display: flex; flex-wrap: wrap; align-items: end; justify-content: space-between; gap: 1.25rem 2rem; margin-bottom: clamp(1.25rem, 3vw, 2rem); }
    .sh-lead { margin-top: 0.4rem; overflow-wrap: anywhere; }
    .acts { display: flex; flex-wrap: wrap; gap: 0.5rem; }
    .find { display: grid; overflow: hidden; border-radius: clamp(24px, 4vw, 40px); background: var(--tint); }
    .form { display: grid; align-content: center; gap: 1.25rem; padding: clamp(1.5rem, 5vw, 4.5rem) clamp(1.25rem, 5vw, 4.5rem); }
    .find img { display: none; }
    .sh-sheet header { margin-bottom: 0; align-items: center; flex-wrap: nowrap; }
    .pick { display: flex; flex-wrap: wrap; align-items: center; justify-content: space-between; gap: 0.25rem 1rem; padding-block: 0.5rem; border-bottom: 1px solid var(--sh-line); }
    .pick strong { display: block; font-weight: 650; line-height: 1.3; }
    .pick small { color: var(--sh-muted); }
    .code { font-size: 1.4rem; font-weight: 700; letter-spacing: 0.4em; }
    .sh-field .sh-link { justify-self: start; min-height: 36px; }
    @media (min-width: 900px) { .find { grid-template-columns: 1fr 1fr; min-height: 600px; } .find img { display: block; width: 100%; height: 100%; object-fit: cover; } }
  `,
})
export class GuestOrderTrackingComponent implements OnInit {
  private readonly api = inject(OrderService);
  private readonly returnApi = inject(ReturnService);
  private readonly toast = inject(MatSnackBar);
  private readonly query = inject(ActivatedRoute).snapshot.queryParamMap;

  protected readonly words = STATUS_WORDS;
  protected number = '';
  protected email = '';
  protected readonly loading = signal(false);
  protected readonly problem = signal<string | null>(null);
  protected readonly order = signal<OrderDto | null>(null);

  // ---- Return: check the email, choose items, confirm with a code ----
  protected readonly returnOpen = signal(false);
  protected readonly busy = signal(false);
  protected readonly codeSent = signal(false);
  protected readonly eligibility = signal<ReturnEligibility | null>(null);
  protected readonly returnable = computed(() => (this.eligibility()?.items ?? []).filter((i) => i.returnableQuantity > 0));
  protected readonly picked = signal<Record<string, number>>({});
  protected readonly items = computed(() => Object.entries(this.picked()).filter(([, n]) => n > 0).map(([orderItemId, quantity]) => ({ orderItemId, quantity })));
  protected returnEmail = '';
  protected reason = '';
  protected code = '';

  ngOnInit(): void {
    // Arriving from the confirmation page: no need to type anything.
    this.number = this.query.get('order') ?? '';
    this.email = this.query.get('email') ?? '';
    if (this.number) this.search();
  }

  protected search(): void {
    const email = this.email.trim();
    const orderNumber = this.number.trim();
    if (!orderNumber) return this.problem.set('Enter the order number. It is in your confirmation email.');
    if (email && !/^\S+@\S+\.\S+$/.test(email)) return this.problem.set('That email looks incomplete.');
    this.problem.set(null);
    this.loading.set(true);
    this.api.lookupGuestOrder({ email: email || null, orderNumber }).subscribe({
      next: (r) => {
        this.loading.set(false);
        if (r.success && r.data) this.order.set(r.data);
        else this.problem.set('We found no order with those details. Check them and try again.');
      },
      error: (e) => {
        this.loading.set(false);
        this.problem.set(e?.error?.message || 'We found no order with those details. Check them and try again.');
      },
    });
  }

  protected again(): void {
    this.order.set(null);
    this.number = '';
    this.email = '';
  }

  protected openReturn(): void {
    this.returnEmail = this.email.trim();
    this.reason = '';
    this.code = '';
    this.codeSent.set(false);
    this.eligibility.set(null);
    this.picked.set({});
    this.returnOpen.set(true);
  }

  protected pick(item: ReturnEligibleItem, quantity: number): void {
    this.picked.update((p) => ({ ...p, [item.orderItemId]: Math.max(0, quantity) }));
  }

  protected check(): void {
    this.busy.set(true);
    this.returnApi.getGuestEligibility(this.order()!.orderNumber, this.returnEmail.trim()).subscribe({
      next: (e) => { this.busy.set(false); this.eligibility.set(e); },
      error: (e) => this.fail(e, 'We could not check this order. Is the email right?'),
    });
  }

  protected sendCode(): void {
    this.busy.set(true);
    this.returnApi.requestGuestOtp(this.order()!.orderNumber, this.returnEmail.trim()).subscribe({
      next: (r) => {
        this.busy.set(false);
        if (r.success) this.codeSent.set(true);
        this.say(r.success ? 'The code is on its way to your email.' : r.message || 'The code could not be sent.');
      },
      error: (e) => this.fail(e, 'The code could not be sent.'),
    });
  }

  protected submit(): void {
    this.busy.set(true);
    this.returnApi.createGuestReturn({
      orderNumber: this.order()!.orderNumber, email: this.returnEmail.trim(), otp: this.code.trim(), reason: this.reason.trim() || undefined, items: this.items(),
    }).subscribe({
      next: (r) => {
        this.busy.set(false);
        if (r.success) this.returnOpen.set(false);
        this.say(r.success ? 'Your return request is in. We will email you about it.' : r.message || 'Your request was not sent.');
      },
      error: (e) => this.fail(e, 'Your request was not sent. Please try again.'),
    });
  }

  private fail(e: { error?: { message?: string } }, fallback: string): void {
    this.busy.set(false);
    this.say(e?.error?.message || fallback);
  }

  private say(message: string): void {
    this.toast.open(message, 'Close', { duration: 5000 });
  }
}
