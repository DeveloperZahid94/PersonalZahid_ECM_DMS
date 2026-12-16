import { ChangeDetectionStrategy, Component, input } from '@angular/core';
import { RupeePipe } from './rupee.pipe';

export interface TaxLine { label: string; amount: number }

/** The sums under a bag, a checkout or an order. */
@Component({
  selector: 'app-totals',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [RupeePipe],
  template: `
    <dl class="sh-sum">
      <div><dt>Subtotal</dt><dd>{{ subtotal() | rupee }}</dd></div>
      <div><dt>Delivery</dt><dd [class.free]="!delivery()">{{ delivery() ? (delivery() | rupee) : 'Free' }}</dd></div>
      @for (t of taxes(); track t.label) { <div><dt>{{ t.label }}</dt><dd>{{ t.amount | rupee }}</dd></div> }
      @if (discount() > 0) { <div class="off"><dt>Discount{{ code() ? ' (' + code() + ')' : '' }}</dt><dd>−{{ discount() | rupee }}</dd></div> }
      <div class="total"><dt>Total</dt><dd>{{ total() | rupee }}</dd></div>
    </dl>
  `,
  styles: `dl { margin: 0; }`,
})
export class TotalsComponent {
  readonly subtotal = input.required<number>();
  readonly delivery = input.required<number>();
  readonly taxes = input<TaxLine[]>([]);
  readonly discount = input(0);
  readonly code = input<string | undefined>();
  readonly total = input.required<number>();
}
