import { Component, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { today } from '../expenses/expense-shared';
import { CostPricesComponent } from './cost-prices.component';
import { OrderProfitComponent } from './order-profit.component';
import { ProductProfitComponent } from './product-profit.component';
import { ProfitLossComponent } from './profit-loss.component';
import { PERIODS, PeriodCode, periodDates } from './profit-shared';

type View = 'pnl' | 'products' | 'orders' | 'costs';

/** Reports → Profit: profit and loss, profit by product and by order, and the cost prices behind them. */
@Component({
  selector: 'app-profit-page',
  imports: [FormsModule, ProfitLossComponent, ProductProfitComponent, OrderProfitComponent, CostPricesComponent],
  styleUrls: ['../expenses/expense-ui.scss'],
  styles: [`
    .top { display: flex; flex-wrap: wrap; align-items: center; gap: 12px; margin-bottom: 16px; }
    .views { display: inline-flex; flex-wrap: wrap; gap: 4px; padding: 4px; border-radius: 14px; background: var(--adm-surface-3);
      button { display: inline-flex; align-items: center; gap: 6px; border: 0; background: transparent; padding: 8px 14px; border-radius: 10px;
        font-weight: 700; color: var(--adm-muted); white-space: nowrap; }
      button.on { background: var(--adm-surface); color: var(--adm-accent); box-shadow: 0 2px 6px rgb(50 20 36 / 0.12); } }
    .when { display: flex; flex-wrap: wrap; align-items: center; gap: 10px; margin-left: auto; }
    .dates { display: flex; gap: 8px; label { display: grid; gap: 2px; font-size: 0.78rem; font-weight: 700; color: var(--adm-muted); } }
    @media (max-width: 700px) { .views { width: 100%; button { flex: 1; justify-content: center; padding: 8px 6px; } .lbl { display: none; } .short { display: inline; } } .when { margin-left: 0; } }
    .short { display: none; }
  `],
  template: `
    <div class="top">
      <div class="views" role="tablist" aria-label="Profit views">
        @for (v of views; track v.code) {
          <button type="button" role="tab" [class.on]="view() === v.code" [attr.aria-selected]="view() === v.code" (click)="open(v.code)" [attr.aria-label]="v.label" [title]="v.label">
            <i class="bi bi-{{ v.icon }}"></i><span class="lbl">{{ v.label }}</span><span class="short">{{ v.short }}</span></button>
        }
      </div>
      @if (view() !== 'costs') {
        <div class="when">
          <div class="chips" role="group" aria-label="Period">
            @for (p of periods; track p.code) {
              <button type="button" class="chip" [class.on]="period() === p.code" [attr.aria-pressed]="period() === p.code" (click)="choose(p.code)">{{ p.label }}</button>
            }
          </div>
          @if (period() === 'custom') {
            <div class="dates">
              <label>From <input class="form-control form-control-sm" type="date" [max]="to()" [ngModel]="from()" (ngModelChange)="$event && from.set($event)"></label>
              <label>To <input class="form-control form-control-sm" type="date" [min]="from()" [max]="todayDay" [ngModel]="to()" (ngModelChange)="$event && to.set($event)"></label>
            </div>
          }
        </div>
      }
    </div>

    @switch (view()) {
      @case ('pnl') { <app-profit-loss [from]="from()" [to]="to()" (goCosts)="open('costs', true)" /> }
      @case ('products') { <app-product-profit [from]="from()" [to]="to()" (goCosts)="open('costs', true)" /> }
      @case ('orders') { <app-order-profit [from]="from()" [to]="to()" /> }
      @case ('costs') { <app-cost-prices [onlyMissing]="onlyMissing()" (changed)="open('pnl')" /> }
    }
  `
})
export class ProfitPageComponent {
  readonly views: { code: View; label: string; short: string; icon: string }[] = [
    { code: 'pnl', label: 'Profit & loss', short: 'P&L', icon: 'graph-up-arrow' },
    { code: 'products', label: 'By product', short: 'Products', icon: 'box-seam' },
    { code: 'orders', label: 'By order', short: 'Orders', icon: 'receipt' },
    { code: 'costs', label: 'Cost prices', short: 'Costs', icon: 'tags' },
  ];
  readonly periods = PERIODS;
  readonly todayDay = today();
  readonly view = signal<View>('pnl');
  readonly onlyMissing = signal(false);
  readonly period = signal<PeriodCode>('month');
  readonly from = signal(periodDates('month').from);
  readonly to = signal(periodDates('month').to);

  open(view: View, onlyMissing = false): void {
    this.onlyMissing.set(onlyMissing);
    this.view.set(view);
  }

  choose(code: PeriodCode): void {
    this.period.set(code);
    if (code === 'custom') return;
    const d = periodDates(code);
    this.from.set(d.from);
    this.to.set(d.to);
  }
}
