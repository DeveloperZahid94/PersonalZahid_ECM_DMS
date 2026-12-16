import { DatePipe } from '@angular/common';
import { ChangeDetectionStrategy, Component, computed, input } from '@angular/core';
import { OrderDto } from '../../core/models';

const STEPS = [
  { status: 'Pending', title: 'Placed', icon: 'bi-bag-check', at: 'createdAt' },
  { status: 'Confirmed', title: 'Confirmed', icon: 'bi-check-lg', at: 'confirmedAt' },
  { status: 'Processing', title: 'Being packed', icon: 'bi-box2', at: 'processingAt' },
  { status: 'Shipped', title: 'On its way', icon: 'bi-truck', at: 'shippedAt' },
  { status: 'Delivered', title: 'Delivered', icon: 'bi-house-check', at: 'deliveredAt' },
] as const;

/** Where an order is. A list going down on phones, a line across with more room. */
@Component({
  selector: 'app-order-steps',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [DatePipe],
  template: `
    <ol>
      @for (s of steps(); track s.status) {
        <li [class.done]="s.done" [class.now]="s.now" [attr.aria-current]="s.now ? 'step' : null">
          <span><i class="bi" [class]="s.icon" aria-hidden="true"></i></span>
          <div><strong>{{ s.title }}</strong>@if (s.at) { <time>{{ s.at | date: 'd MMM, h:mm a' }}</time> }</div>
        </li>
      }
    </ol>
  `,
  styles: `
    ol { display: grid; margin: 0; padding: 0; list-style: none; }
    li { position: relative; display: grid; grid-template-columns: 44px 1fr; gap: 1rem; align-items: center; min-height: 68px; color: var(--sh-muted); }
    li + li::before { content: ''; position: absolute; left: 20px; bottom: calc(50% + 22px); height: 24px; width: 4px; border-radius: 4px; background: var(--sh-line); }
    li span { display: grid; place-items: center; width: 44px; height: 44px; border-radius: 50%; background: var(--sh-line); font-size: 1.15rem; }
    strong { display: block; font-weight: 600; line-height: 1.3; }
    time { font-size: 0.875rem; color: var(--sh-muted); }
    .done, .now { color: var(--sh-ink); }
    .done span { background: var(--sh-accent); color: #fff; }
    .now span { background: var(--sh-accent); color: #fff; box-shadow: 0 0 0 6px var(--sh-accent-soft); }
    .now strong { font-weight: 750; }
    li.done + li::before { background: var(--sh-accent); }
    @media (min-width: 760px) {
      ol { grid-template-columns: repeat(5, 1fr); }
      li { grid-template-columns: 1fr; justify-items: center; align-content: start; gap: 0.75rem; text-align: center; min-height: 0; }
      li + li::before { left: calc(-50% + 28px); right: calc(50% + 28px); width: auto; bottom: auto; top: 20px; height: 4px; }
    }
  `,
})
export class OrderStepsComponent {
  readonly order = input.required<OrderDto>();
  protected readonly steps = computed(() => {
    const order = this.order();
    const reached = STEPS.findIndex((s) => s.status === order.status);
    return STEPS.map((s, i) => ({ ...s, done: i < reached || (i === reached && s.status === 'Delivered'), now: i === reached && s.status !== 'Delivered', at: i <= reached ? order[s.at] : undefined }));
  });
}

/** Words a shopper would use for each status. */
export const STATUS_WORDS: Record<string, string> = {
  Pending: 'Waiting to be confirmed', Confirmed: 'Confirmed', Processing: 'Being packed', Shipped: 'On its way', Delivered: 'Delivered',
  Cancelled: 'Cancelled', Refunded: 'Refunded',
};

const METHODS: Record<string, string> = {
  credit_card: 'Credit card', debit_card: 'Debit card', cod: 'Cash on delivery', COD: 'Cash on delivery', Card: 'Paid online', bank_transfer: 'Bank transfer', NetBanking: 'Net banking',
};
export const payMethod = (m: string | undefined): string => METHODS[m ?? ''] ?? m ?? '';
