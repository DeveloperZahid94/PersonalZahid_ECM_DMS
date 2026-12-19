import { Component, computed, effect, inject, input, output, signal, untracked } from '@angular/core';
import { FormsModule } from '@angular/forms';
import * as XLSX from 'xlsx';
import { saveAs } from 'file-saver';
import { RupeePipe, rupee } from '../../shared/shop/rupee.pipe';
import { ProfitService } from '../../core/services/profit.service';
import { ProductProfit } from '../../core/models/profit.model';
import { problem } from '../expenses/expense-shared';
import { margin, marginTone, periodLabel } from './profit-shared';

type Sort = 'profit' | 'margin' | 'sales' | 'units' | 'name';

/** What each product and pack earned: sold for, cost, profit and margin. */
@Component({
  selector: 'app-product-profit',
  imports: [FormsModule, RupeePipe],
  styleUrls: ['../expenses/expense-ui.scss', './profit-ui.scss'],
  template: `
    @if (error()) { <p class="alert-line mb-3" role="alert"><i class="bi bi-exclamation-triangle"></i>{{ error() }}</p> }

    <div class="period-row">
      <p class="period">{{ period(from(), to()) }}</p>
      <button type="button" class="btn btn-outline-success btn-sm" (click)="exportExcel()" [disabled]="!rows().length"><i class="bi bi-file-earmark-excel me-1"></i>Excel</button>
    </div>

    @if (rows().length) {
      <div class="tiles" [class.dim]="loading()">
        <div class="tile ok"><span>Earns you the most</span><strong>{{ best()?.product }}</strong>
          <small>{{ best()?.pack ? best()!.pack + ' · ' : '' }}{{ best()?.profit ?? 0 | rupee }} profit</small></div>
        <div class="tile" [class]="'tile ' + tone(thinnest())"><span>Thinnest margin</span><strong>{{ thinnest()?.product ?? '—' }}</strong>
          <small>@if (thinnest(); as t) { {{ t.pack ? t.pack + ' · ' : '' }}{{ pct(t) }} of its sales } @else { enter cost prices to see this }</small></div>
        <div class="tile"><span>Products sold</span><strong>{{ rows().length }}</strong><small>{{ units() }} units</small></div>
      </div>
    }

    <div class="filters">
      <input class="form-control grow" type="search" placeholder="Search a product" aria-label="Search a product" [ngModel]="q()" (ngModelChange)="q.set($event); page.set(1)">
      <select class="form-select" aria-label="Sort by" [ngModel]="sort()" (ngModelChange)="sort.set($event); page.set(1)">
        <option value="profit">Most profit first</option><option value="margin">Lowest margin first</option>
        <option value="sales">Most sales first</option><option value="units">Most sold first</option><option value="name">By name</option>
      </select>
    </div>

    <div class="card border-0 shadow-sm">
      <div class="table-responsive"><table class="table align-middle mb-0" [class.dim]="loading()">
        <thead><tr><th>Product</th><th class="num">Sold</th><th class="num">Sales</th><th class="num">Cost</th><th class="num">Profit</th>
          <th class="num">Per unit</th><th class="num">Margin</th></tr></thead>
        <tbody>
          @for (r of pageRows(); track r.productId + (r.pack ?? '')) {
            <tr>
              <td><strong>{{ r.product }}</strong>@if (r.pack) { <span class="muted"> · {{ r.pack }}</span> }
                @if (r.category) { <div class="small-note">{{ r.category }}</div> }</td>
              <td class="num">{{ r.units }}@if (r.unitsReturned) { <div class="small-note">{{ r.unitsReturned }} returned</div> }</td>
              <td class="num">{{ r.sales | rupee }}</td>
              <td class="num">@if (r.unitsWithoutCost === r.units) { <span class="no-cost">No cost price</span> }
                @else { {{ r.cost | rupee }}@if (r.unitsWithoutCost) { <div class="no-cost">{{ r.unitsWithoutCost }} without cost</div> } }</td>
              <td class="num fw-bold" [class.loss]="known(r) && r.profit < 0" [class.gain]="known(r) && r.profit > 0">{{ known(r) ? signed(r.profit) : '—' }}</td>
              <td class="num">{{ known(r) && r.units ? signed(r.profit / r.units) : '—' }}</td>
              <td class="num">@if (known(r)) { <span class="tag" [class]="'tag ' + tone(r)">{{ pct(r) }}</span> } @else { — }</td>
            </tr>
          } @empty {
            <tr><td colspan="7" class="text-center muted py-4">{{ loading() ? 'Loading…' : 'Nothing sold in this period.' }}</td></tr>
          }
        </tbody>
      </table></div>
      @if (pages() > 1) {
        <div class="pager"><span>{{ (page() - 1) * size + 1 }}–{{ min(page() * size, shown().length) }} of {{ shown().length }}</span>
          <div class="btn-group btn-group-sm">
            <button type="button" class="btn btn-outline-secondary" [disabled]="page() === 1" (click)="page.set(page() - 1)" aria-label="Previous page"><i class="bi bi-chevron-left"></i></button>
            <button type="button" class="btn btn-outline-secondary" disabled>{{ page() }} / {{ pages() }}</button>
            <button type="button" class="btn btn-outline-secondary" [disabled]="page() === pages()" (click)="page.set(page() + 1)" aria-label="Next page"><i class="bi bi-chevron-right"></i></button>
          </div></div>
      }
    </div>
    @if (anyMissing()) {
      <p class="small-note mt-2"><i class="bi bi-info-circle me-1"></i>Profit is shown only where every unit sold has a cost price.
        <button type="button" class="btn btn-link btn-sm p-0 align-baseline" (click)="goCosts.emit()">Enter cost prices</button></p>
    }
  `
})
export class ProductProfitComponent {
  private readonly service = inject(ProfitService);

  readonly from = input.required<string>();
  readonly to = input.required<string>();
  readonly goCosts = output<void>();

  readonly size = 15;
  readonly rows = signal<ProductProfit[]>([]);
  readonly loading = signal(false);
  readonly error = signal('');
  readonly q = signal('');
  readonly sort = signal<Sort>('profit');
  readonly page = signal(1);

  readonly shown = computed(() => {
    const q = this.q().trim().toLowerCase();
    const list = this.rows().filter(r => !q || r.product.toLowerCase().includes(q) || (r.pack ?? '').toLowerCase().includes(q));
    const m = (r: ProductProfit) => this.known(r) ? (margin(r.profit, r.sales) ?? 0) : Infinity;
    const by: Record<Sort, (a: ProductProfit, b: ProductProfit) => number> = {
      profit: (a, b) => (this.known(b) ? b.profit : -Infinity) - (this.known(a) ? a.profit : -Infinity),
      margin: (a, b) => m(a) - m(b),
      sales: (a, b) => b.sales - a.sales,
      units: (a, b) => b.units - a.units,
      name: (a, b) => a.product.localeCompare(b.product) || (a.pack ?? '').localeCompare(b.pack ?? ''),
    };
    return [...list].sort(by[this.sort()]);
  });
  readonly pages = computed(() => Math.max(1, Math.ceil(this.shown().length / this.size)));
  readonly pageRows = computed(() => this.shown().slice((this.page() - 1) * this.size, this.page() * this.size));
  readonly units = computed(() => this.rows().reduce((n, r) => n + r.units, 0));
  readonly best = computed<ProductProfit | null>(() => [...this.rows()].filter(r => this.known(r)).sort((a, b) => b.profit - a.profit)[0] ?? null);
  readonly thinnest = computed<ProductProfit | null>(() => [...this.rows()].filter(r => this.known(r) && r.sales > 0)
    .sort((a, b) => (margin(a.profit, a.sales) ?? 0) - (margin(b.profit, b.sales) ?? 0))[0] ?? null);
  readonly anyMissing = computed(() => this.rows().some(r => r.unitsWithoutCost > 0));

  period = periodLabel;
  min = Math.min;

  constructor() {
    effect(() => {
      this.from(); this.to();
      untracked(() => this.load());
    });
  }

  load(): void {
    this.loading.set(true);
    this.error.set('');
    this.service.products(this.from(), this.to()).subscribe({
      next: r => { this.rows.set(r.rows); this.page.set(1); this.loading.set(false); },
      error: e => { this.loading.set(false); this.error.set(problem(e)); }
    });
  }

  /** Profit is only known when every unit sold has a cost. */
  known(r: ProductProfit): boolean {
    return r.unitsWithoutCost === 0;
  }
  signed(n: number): string {
    return (n < 0 ? '− ' : '') + rupee(Math.abs(n));
  }
  pct(r: ProductProfit | null): string {
    const m = r ? margin(r.profit, r.sales) : null;
    return m === null ? '—' : `${m}%`;
  }
  tone(r: ProductProfit | null): string {
    return r ? marginTone(margin(r.profit, r.sales)) : '';
  }

  exportExcel(): void {
    const data = this.shown().map(r => ({
      Product: r.product, Pack: r.pack ?? '', Category: r.category ?? '', 'Units sold': r.units, 'Units returned': r.unitsReturned,
      'Sales (before GST)': r.sales, Cost: this.known(r) ? r.cost : '', Profit: this.known(r) ? r.profit : '',
      'Margin %': this.known(r) ? (margin(r.profit, r.sales) ?? '') : '', 'Units without cost price': r.unitsWithoutCost,
    }));
    const wb = XLSX.utils.book_new();
    XLSX.utils.book_append_sheet(wb, XLSX.utils.json_to_sheet(data), 'Profit by product');
    const buf = XLSX.write(wb, { bookType: 'xlsx', type: 'array' });
    saveAs(new Blob([buf], { type: 'application/octet-stream' }), `profit-by-product-${this.from()}-to-${this.to()}.xlsx`);
  }
}
