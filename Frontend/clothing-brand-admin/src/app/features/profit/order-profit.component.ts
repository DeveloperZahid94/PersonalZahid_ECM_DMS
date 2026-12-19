import { Component, computed, effect, inject, input, linkedSignal, signal, untracked } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { RouterLink } from '@angular/router';
import * as XLSX from 'xlsx';
import { saveAs } from 'file-saver';
import { RupeePipe, rupee } from '../../shared/shop/rupee.pipe';
import { ProfitService } from '../../core/services/profit.service';
import { CounterSaleService } from '../../core/services/counter-sale.service';
import { OrderProfit, OrderProfitPage } from '../../core/models/profit.model';
import { niceDay, problem } from '../expenses/expense-shared';
import { margin, marginTone, periodLabel } from './profit-shared';

/** The profit of every sale in a period, lowest first if asked, to find what loses money. */
@Component({
  selector: 'app-order-profit',
  imports: [FormsModule, RouterLink, RupeePipe],
  styleUrls: ['../expenses/expense-ui.scss', './profit-ui.scss'],
  template: `
    @if (error()) { <p class="alert-line mb-3" role="alert"><i class="bi bi-exclamation-triangle"></i>{{ error() }}</p> }

    <div class="period-row">
      <p class="period">{{ period(from(), to()) }}</p>
      <button type="button" class="btn btn-outline-success btn-sm" (click)="exportExcel()" [disabled]="!data()?.total || exporting()"><i class="bi bi-file-earmark-excel me-1"></i>{{ exporting() ? 'Preparing…' : 'Excel' }}</button>
    </div>

    @if (data(); as d) {
      <div class="tiles" [class.dim]="loading()">
        <div class="tile"><span>Sales</span><strong>{{ d.netSales | rupee }}</strong><small>{{ d.total }} order{{ d.total === 1 ? '' : 's' }}</small></div>
        <div class="tile zero"><span>Cost of goods</span><strong>{{ d.cost | rupee }}</strong><small>at cost price</small></div>
        <div class="tile" [class]="'tile ' + toneOf(d.profit, d.netSales)"><span>Profit on orders</span><strong>{{ signed(d.profit) }}</strong><small>{{ pct(d.profit, d.netSales) }} · before running expenses</small></div>
        <div class="tile" [class]="d.lossMaking ? 'tile bad' : 'tile zero'"><span>Sold at a loss</span><strong>{{ d.lossMaking }}</strong><small>order{{ d.lossMaking === 1 ? '' : 's' }} cost more than they brought in</small></div>
      </div>
    }

    <div class="filters">
      @if (counterSales.usable()) {
        <div class="chips" role="group" aria-label="Where from">
          @for (s of sources; track s.code) {
            <button type="button" class="chip" [class.on]="source() === s.code" [attr.aria-pressed]="source() === s.code" (click)="source.set(s.code); page.set(1)">{{ s.label }}</button>
          }
        </div>
      }
      <select class="form-select ms-auto" aria-label="Sort by" [ngModel]="sort()" (ngModelChange)="sort.set($event); page.set(1)">
        <option value="new">Newest first</option><option value="low">Lowest profit first</option><option value="high">Highest profit first</option>
      </select>
    </div>

    <div class="card border-0 shadow-sm">
      <div class="table-responsive"><table class="table align-middle mb-0" [class.dim]="loading()">
        <thead><tr><th>Order</th><th>Customer</th><th class="num">Sales</th><th class="num">Cost</th><th class="num">Profit</th><th class="num">Margin</th></tr></thead>
        <tbody>
          @for (o of data()?.items ?? []; track o.orderId) {
            <tr>
              <td><a [routerLink]="['/orders', o.orderId]" class="fw-bold">{{ o.orderNumber }}</a>
                <div class="small-note">{{ day(o.day) }}@if (o.source === 'Store') { · <span class="tag info">Store</span> }</div></td>
              <td>{{ o.customer || '—' }}</td>
              <td class="num">{{ o.netSales | rupee }}
                @if (o.returns || o.discount || o.delivery) {
                  <div class="small-note">@if (o.discount) { −{{ o.discount | rupee }} off } @if (o.returns) { −{{ o.returns | rupee }} returned } @if (o.delivery) { +{{ o.delivery | rupee }} delivery }</div>
                }</td>
              <td class="num">@if (o.unitsWithoutCost) { <span class="no-cost">{{ o.unitsWithoutCost }} without cost</span> } @else { {{ o.cost | rupee }} }</td>
              <td class="num fw-bold" [class.loss]="!o.unitsWithoutCost && o.profit < 0" [class.gain]="!o.unitsWithoutCost && o.profit > 0">{{ o.unitsWithoutCost ? '—' : signed(o.profit) }}</td>
              <td class="num">@if (!o.unitsWithoutCost) { <span class="tag" [class]="'tag ' + toneOf(o.profit, o.netSales)">{{ pct(o.profit, o.netSales) }}</span> } @else { — }</td>
            </tr>
          } @empty {
            <tr><td colspan="6" class="text-center muted py-4">{{ loading() ? 'Loading…' : 'No sales in this period.' }}</td></tr>
          }
        </tbody>
      </table></div>
      @if (pages() > 1) {
        <div class="pager"><span>{{ (page() - 1) * size + 1 }}–{{ min(page() * size, data()!.total) }} of {{ data()!.total }}</span>
          <div class="btn-group btn-group-sm">
            <button type="button" class="btn btn-outline-secondary" [disabled]="page() === 1" (click)="page.set(page() - 1)" aria-label="Previous page"><i class="bi bi-chevron-left"></i></button>
            <button type="button" class="btn btn-outline-secondary" disabled>{{ page() }} / {{ pages() }}</button>
            <button type="button" class="btn btn-outline-secondary" [disabled]="page() === pages()" (click)="page.set(page() + 1)" aria-label="Next page"><i class="bi bi-chevron-right"></i></button>
          </div></div>
      }
    </div>
    <p class="small-note mt-2"><i class="bi bi-info-circle me-1"></i>Sales are before GST. A sale counts once it is paid or delivered, on the day it was ordered.</p>
  `
})
export class OrderProfitComponent {
  private readonly service = inject(ProfitService);
  readonly counterSales = inject(CounterSaleService);

  readonly from = input.required<string>();
  readonly to = input.required<string>();

  readonly size = 15;
  readonly sources = [{ code: '', label: 'All' }, { code: 'Online', label: 'Online' }, { code: 'Store', label: 'Store' }];
  readonly source = signal('');
  readonly sort = signal<'new' | 'low' | 'high'>('new');
  /** Back to the first page when the period changes. */
  readonly page = linkedSignal({ source: () => [this.from(), this.to()], computation: () => 1 });
  readonly data = signal<OrderProfitPage | null>(null);
  readonly loading = signal(false);
  readonly exporting = signal(false);
  readonly error = signal('');
  readonly pages = computed(() => Math.max(1, Math.ceil((this.data()?.total ?? 0) / this.size)));

  period = periodLabel;
  day = niceDay;
  min = Math.min;

  constructor() {
    effect(() => {
      const q = this.query(this.page(), this.size);
      untracked(() => this.load(q));
    });
  }

  private query(page: number, pageSize: number) {
    return {
      from: this.from(), to: this.to(), sort: this.sort(), page, pageSize,
      source: this.counterSales.usable() && this.source() ? this.source() : null,
    };
  }

  private load(q: ReturnType<OrderProfitComponent['query']>): void {
    this.loading.set(true);
    this.error.set('');
    this.service.orders(q).subscribe({
      next: r => { this.data.set(r); this.loading.set(false); },
      error: e => { this.loading.set(false); this.error.set(problem(e)); }
    });
  }

  signed(n: number): string {
    return (n < 0 ? '− ' : '') + rupee(Math.abs(n));
  }
  pct(profit: number, sales: number): string {
    const m = margin(profit, sales);
    return m === null ? '—' : `${m}%`;
  }
  toneOf(profit: number, sales: number): string {
    return marginTone(margin(profit, sales));
  }

  exportExcel(): void {
    this.exporting.set(true);
    this.service.orders(this.query(1, 5000)).subscribe({
      next: r => {
        this.exporting.set(false);
        const rows = r.items.map((o: OrderProfit) => ({
          Order: o.orderNumber, Date: o.day, Source: o.source, Customer: o.customer ?? '', Status: o.status,
          'Items (before GST)': o.itemSales, Delivery: o.delivery, Discount: o.discount, Returned: o.returns, Sales: o.netSales,
          Cost: o.unitsWithoutCost ? '' : o.cost, Profit: o.unitsWithoutCost ? '' : o.profit,
          'Margin %': o.unitsWithoutCost ? '' : (margin(o.profit, o.netSales) ?? ''), 'Units without cost price': o.unitsWithoutCost,
        }));
        const wb = XLSX.utils.book_new();
        XLSX.utils.book_append_sheet(wb, XLSX.utils.json_to_sheet(rows), 'Profit by order');
        const buf = XLSX.write(wb, { bookType: 'xlsx', type: 'array' });
        saveAs(new Blob([buf], { type: 'application/octet-stream' }), `profit-by-order-${r.from}-to-${r.to}.xlsx`);
      },
      error: e => { this.exporting.set(false); this.error.set(problem(e)); }
    });
  }
}
