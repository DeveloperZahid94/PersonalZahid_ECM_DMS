import { Component, computed, effect, inject, input, output, signal, untracked } from '@angular/core';
import { BaseChartDirective } from 'ng2-charts';
import { ChartConfiguration } from 'chart.js';
import * as XLSX from 'xlsx';
import { saveAs } from 'file-saver';
import { RupeePipe, rupee } from '../../shared/shop/rupee.pipe';
import { ProfitService } from '../../core/services/profit.service';
import { ProfitBasis, ProfitLine, ProfitLoss } from '../../core/models/profit.model';
import { problem } from '../expenses/expense-shared';
import { margin, marginTone, monthLabel, periodLabel } from './profit-shared';

/** Sales, less what the goods cost, less running expenses: what the business really made. */
@Component({
  selector: 'app-profit-loss',
  imports: [RupeePipe, BaseChartDirective],
  styleUrls: ['../expenses/expense-ui.scss', './profit-ui.scss'],
  styles: [`
    .layout { display: grid; gap: 16px; grid-template-columns: minmax(0, 1.5fr) minmax(0, 1fr); margin-bottom: 16px;
      @media (max-width: 1000px) { grid-template-columns: 1fr; } }
    .stmt { margin: 0; font-variant-numeric: tabular-nums;
      > div { display: flex; justify-content: space-between; gap: 12px; padding: 7px 0; border-bottom: 1px solid var(--adm-line); }
      dt { font-weight: 500; } dd { margin: 0; font-weight: 600; white-space: nowrap; }
      .sub dt { padding-left: 18px; color: var(--adm-muted); font-size: 0.92rem; } .sub dd { color: var(--adm-muted); font-weight: 500; }
      .minus dd::before { content: '− '; } .plus dd::before { content: '+ '; }
      .total { border-bottom: 2px solid var(--adm-line-strong); dt, dd { font-weight: 800; } }
      .total small { font-weight: 600; color: var(--adm-muted); margin-left: 6px; }
      .final { border: 0; margin-top: 6px; padding: 12px 14px; border-radius: 12px; background: #eef7ee;
        dt { font-weight: 800; font-size: 1.05rem; } dd { font-weight: 800; font-size: 1.3rem; color: #1f6b33; }
        &.neg { background: #fde7ea; dd { color: #b3261e; } } } }
    .basis { display: flex; flex-wrap: wrap; align-items: center; gap: 8px; margin: 0 0 14px; font-weight: 700; font-size: 0.88rem; color: var(--adm-muted); }
    .cats { list-style: none; margin: 0; padding: 0; display: grid; gap: 6px;
      label { display: flex; align-items: center; gap: 10px; padding: 8px 10px; border-radius: 10px; border: 1px solid var(--adm-line); cursor: pointer; }
      label:hover { border-color: var(--adm-accent); }
      input { width: 18px; height: 18px; accent-color: var(--adm-accent); }
      span { flex: 1; font-weight: 600; } small { color: var(--adm-muted); } }
    .chart { position: relative; height: 260px; }
    .note { font-size: 0.84rem; color: var(--adm-muted); margin: 10px 0 0; }
  `],
  template: `
    @if (error()) { <p class="alert-line mb-3" role="alert"><i class="bi bi-exclamation-triangle"></i>{{ error() }}</p> }

    @if (data(); as r) {
      <div class="period-row">
        <p class="period">{{ period(r.from, r.to) }} · {{ r.orders }} sale{{ r.orders === 1 ? '' : 's' }}</p>
        <button type="button" class="btn btn-outline-success btn-sm" (click)="exportExcel()"><i class="bi bi-file-earmark-excel me-1"></i>Excel</button>
      </div>

      @if (r.unitsWithoutCost) {
        <div class="missing" role="status">
          <i class="bi bi-exclamation-triangle-fill"></i>
          <div><strong>{{ r.unitsWithoutCost }} item{{ r.unitsWithoutCost === 1 ? '' : 's' }} sold for {{ r.salesWithoutCost | rupee }} {{ r.unitsWithoutCost === 1 ? 'has' : 'have' }} no cost price</strong>
            <span>{{ basis() === 'cost' ? 'So the profit below is higher than it really is.' : 'This does not change the profit below, which uses stock bought.' }}</span></div>
          <div class="acts">
            <button type="button" class="btn btn-sm btn-primary" (click)="goCosts.emit()">Enter cost prices</button>
            @if (r.fillableLines) {
              <button type="button" class="btn btn-sm btn-outline-secondary" (click)="fill(r.fillableLines)" [disabled]="filling()">{{ filling() ? 'Filling…' : 'Use today\\'s cost prices for past sales' }}</button>
            }
          </div>
        </div>
      }

      <div class="tiles" [class.dim]="loading()">
        <div class="tile"><span>Net sales</span><strong>{{ r.netSales | rupee }}</strong><small>before GST, after discounts and returns</small></div>
        <div class="tile" [class]="'tile ' + tone(r.grossProfit, r.netSales)"><span>Gross profit</span><strong>{{ signed(r.grossProfit) }}</strong>
          <small>{{ pct(r.grossProfit, r.netSales) }} · sales less {{ basis() === 'cost' ? 'cost of goods' : 'stock bought' }}</small></div>
        <div class="tile" [class]="'tile ' + tone(r.netProfit, r.netSales)"><span>Net profit</span><strong>{{ signed(r.netProfit) }}</strong>
          <small>{{ pct(r.netProfit, r.netSales) }} · after expenses</small></div>
        <div class="tile zero"><span>Expenses</span><strong>{{ r.totalExpenses | rupee }}</strong><small>running costs, not stock</small></div>
      </div>

      <div class="basis" role="group" aria-label="Count stock by">
        Count stock by
        <div class="chips">
          <button type="button" class="chip" [class.on]="basis() === 'cost'" [attr.aria-pressed]="basis() === 'cost'" (click)="setBasis('cost')">Cost price of what was sold</button>
          <button type="button" class="chip" [class.on]="basis() === 'purchases'" [attr.aria-pressed]="basis() === 'purchases'" (click)="setBasis('purchases')">Stock bought in this period</button>
        </div>
      </div>

      <div class="layout">
        <div class="card border-0 shadow-sm"><div class="card-body">
          <h2 class="h-card">Profit and loss</h2>
          <dl class="stmt">
            <div><dt>Items sold (before GST)</dt><dd>{{ r.itemSales | rupee }}</dd></div>
            @if (r.deliveryCharges) { <div class="plus"><dt>Delivery charges</dt><dd>{{ r.deliveryCharges | rupee }}</dd></div> }
            @if (r.discounts) { <div class="minus"><dt>Discounts</dt><dd>{{ r.discounts | rupee }}</dd></div> }
            @if (r.returns) { <div class="minus"><dt>Returns refunded</dt><dd>{{ r.returns | rupee }}</dd></div> }
            <div class="total"><dt>Net sales</dt><dd>{{ r.netSales | rupee }}</dd></div>
            <div class="minus"><dt>{{ basis() === 'cost' ? 'Cost of goods sold' : 'Stock bought' }}</dt><dd>{{ r.stockCost | rupee }}</dd></div>
            <div class="total"><dt>Gross profit <small>{{ pct(r.grossProfit, r.netSales) }}</small></dt><dd>{{ signed(r.grossProfit) }}</dd></div>
            @for (e of r.expenses; track e.name) { <div class="minus sub"><dt>{{ e.name }}</dt><dd>{{ e.amount | rupee }}</dd></div> }
            @if (r.deliveryPay) { <div class="minus sub"><dt>Delivery agents' earnings</dt><dd>{{ r.deliveryPay | rupee }}</dd></div> }
            @if (!r.expenses.length && !r.deliveryPay) { <div class="sub"><dt>No running expenses recorded</dt><dd>{{ 0 | rupee }}</dd></div> }
            <div class="minus"><dt>Expenses</dt><dd>{{ r.totalExpenses | rupee }}</dd></div>
            <div class="final" [class.neg]="r.netProfit < 0"><dt>Net profit <small>{{ pct(r.netProfit, r.netSales) }}</small></dt><dd>{{ signed(r.netProfit) }}</dd></div>
          </dl>
          <p class="note"><i class="bi bi-info-circle me-1"></i>GST of {{ r.gstCollected | rupee }} collected on these sales is not counted: it goes to the government.
            @if (basis() === 'cost') { Stock bought ({{ r.stockBought | rupee }}) is not taken off again: what was sold is counted at its cost price. }
            @else { Cost price of what was sold was {{ r.costOfSales | rupee }}. }
            Returned goods are not put back in stock, so their cost stays a cost.</p>
        </div></div>

        <div class="card border-0 shadow-sm"><div class="card-body">
          <h2 class="h-card">Which expenses are stock?</h2>
          <p class="small-note">Tick the expense categories where you buy goods to sell. They are not running expenses.</p>
          @if (!r.categories.length) { <p class="small-note mb-0">No expense categories yet. They appear when you record expenses.</p> }
          <ul class="cats">
            @for (c of r.categories; track c.id) {
              <li><label><input type="checkbox" [checked]="c.isStockPurchase" (change)="toggle(c, $any($event.target).checked)" [disabled]="saving()">
                <span>{{ c.name }}</span><small>{{ c.amount | rupee }}</small></label></li>
            }
          </ul>
        </div></div>
      </div>

      <div class="card border-0 shadow-sm"><div class="card-body">
        <h2 class="h-card">Month by month</h2>
        <div class="chart"><canvas baseChart type="bar" [data]="chart()" [options]="chartOptions" aria-label="Sales and profit by month" role="img"></canvas></div>
        <div class="table-responsive mt-3"><table class="table table-sm align-middle mb-0">
          <thead><tr><th>Month</th><th class="num">Sales</th><th class="num">{{ basis() === 'cost' ? 'Cost of goods' : 'Stock bought' }}</th>
            <th class="num">Gross profit</th><th class="num">Expenses</th><th class="num">Net profit</th><th class="num">Margin</th></tr></thead>
          <tbody>
            @for (m of trendDesc(); track m.month) {
              <tr><td>{{ month(m.month) }}</td><td class="num">{{ m.netSales | rupee }}</td><td class="num">{{ m.stockCost | rupee }}</td>
                <td class="num">{{ signed(m.grossProfit) }}</td><td class="num">{{ m.expenses | rupee }}</td>
                <td class="num fw-bold" [class.loss]="m.netProfit < 0" [class.gain]="m.netProfit > 0">{{ signed(m.netProfit) }}</td>
                <td class="num"><span class="tag" [class]="'tag ' + tone(m.netProfit, m.netSales)">{{ pct(m.netProfit, m.netSales) }}</span></td></tr>
            }
          </tbody>
        </table></div>
      </div></div>
    } @else if (loading()) {
      <div class="empty"><span class="spinner-border text-secondary"></span></div>
    }
  `
})
export class ProfitLossComponent {
  private readonly service = inject(ProfitService);

  readonly from = input.required<string>();
  readonly to = input.required<string>();
  /** Asked to open the cost prices. */
  readonly goCosts = output<void>();

  readonly basis = signal<ProfitBasis>((localStorage.getItem('profit_basis') as ProfitBasis) || 'cost');
  readonly data = signal<ProfitLoss | null>(null);
  readonly loading = signal(false);
  readonly filling = signal(false);
  readonly saving = signal(false);
  readonly error = signal('');

  /** The twelve months, starting from the first one with anything in it (at least three shown). */
  readonly trend = computed(() => {
    const t = this.data()?.trend ?? [];
    const first = t.findIndex(m => m.orders || m.expenses || m.netSales);
    return first < 0 ? t.slice(-3) : t.slice(Math.min(first, Math.max(t.length - 3, 0)));
  });
  readonly trendDesc = computed(() => [...this.trend()].reverse());
  readonly chart = computed<ChartConfiguration<'bar'>['data']>(() => {
    const t = this.trend();
    return {
      labels: t.map(m => monthLabel(m.month)),
      datasets: [
        { label: 'Net sales', data: t.map(m => m.netSales), backgroundColor: 'rgba(184, 20, 60, 0.25)', borderColor: 'rgba(184, 20, 60, 0.8)', borderWidth: 1, borderRadius: 4 },
        { label: 'Gross profit', data: t.map(m => m.grossProfit), backgroundColor: 'rgba(52, 145, 80, 0.35)', borderRadius: 4 },
        { label: 'Net profit', data: t.map(m => m.netProfit), backgroundColor: t.map(m => m.netProfit < 0 ? 'rgba(179, 38, 30, 0.85)' : 'rgba(31, 107, 51, 0.85)'), borderRadius: 4 },
      ]
    };
  });
  readonly chartOptions: ChartConfiguration<'bar'>['options'] = {
    responsive: true, maintainAspectRatio: false,
    plugins: { legend: { position: 'bottom' }, tooltip: { callbacks: { label: c => `${c.dataset.label}: ${rupee(c.parsed.y)}` } } },
    scales: { y: { ticks: { callback: v => rupee(Number(v)) } }, x: { grid: { display: false } } }
  };

  period = periodLabel;
  month = monthLabel;

  constructor() {
    effect(() => {
      this.from(); this.to(); this.basis();
      untracked(() => this.load());
    });
  }

  load(): void {
    this.loading.set(true);
    this.error.set('');
    this.service.summary(this.from(), this.to(), this.basis()).subscribe({
      next: r => { this.data.set(r); this.loading.set(false); },
      error: e => { this.loading.set(false); this.error.set(problem(e)); }
    });
  }

  setBasis(b: ProfitBasis): void {
    this.basis.set(b);
    localStorage.setItem('profit_basis', b);
  }

  toggle(c: ProfitLine, on: boolean): void {
    if (!c.id) return;
    this.saving.set(true);
    this.service.setStockCategories([{ id: c.id, isStockPurchase: on }]).subscribe({
      next: () => { this.saving.set(false); this.load(); },
      error: e => { this.saving.set(false); this.error.set(problem(e)); this.load(); }
    });
  }

  fill(lines: number): void {
    if (!confirm(`Give ${lines} sold item line${lines === 1 ? '' : 's'} without a cost the cost price they have today? Use this when your cost prices have not changed much.`)) return;
    this.filling.set(true);
    this.service.fillMissing().subscribe({
      next: () => { this.filling.set(false); this.load(); },
      error: e => { this.filling.set(false); this.error.set(problem(e)); }
    });
  }

  signed(n: number): string {
    return (n < 0 ? '− ' : '') + rupee(Math.abs(n));
  }
  pct(profit: number, sales: number): string {
    const m = margin(profit, sales);
    return m === null ? '—' : `${m}%`;
  }
  tone(profit: number, sales: number): string {
    return marginTone(margin(profit, sales));
  }

  exportExcel(): void {
    const r = this.data();
    if (!r) return;
    const stock = r.basis === 'cost' ? 'Cost of goods sold' : 'Stock bought';
    const rows: (string | number)[][] = [
      ['Profit and loss', `${r.from} to ${r.to}`], ['Amounts before GST'], [],
      ['Items sold', r.itemSales], ['Delivery charges', r.deliveryCharges], ['Discounts', -r.discounts], ['Returns refunded', -r.returns],
      ['Net sales', r.netSales], [stock, -r.stockCost], ['Gross profit', r.grossProfit], [],
      ...r.expenses.map(e => [e.name, -e.amount] as (string | number)[]),
      ...(r.deliveryPay ? [["Delivery agents' earnings", -r.deliveryPay] as (string | number)[]] : []),
      ['Expenses', -r.totalExpenses], ['Net profit', r.netProfit], [],
      ['GST collected (not counted)', r.gstCollected], ['Stock bought', r.stockBought], ['Cost of goods sold', r.costOfSales],
      ['Items sold without a cost price', r.unitsWithoutCost], ['Their sales', r.salesWithoutCost],
    ];
    const wb = XLSX.utils.book_new();
    XLSX.utils.book_append_sheet(wb, XLSX.utils.aoa_to_sheet(rows), 'Profit and loss');
    XLSX.utils.book_append_sheet(wb, XLSX.utils.json_to_sheet(r.trend.map(m => ({
      Month: m.month, Sales: m.netSales, [stock]: m.stockCost, 'Gross profit': m.grossProfit, Expenses: m.expenses, 'Net profit': m.netProfit, Orders: m.orders
    }))), 'By month');
    const buf = XLSX.write(wb, { bookType: 'xlsx', type: 'array' });
    saveAs(new Blob([buf], { type: 'application/octet-stream' }), `profit-and-loss-${r.from}-to-${r.to}.xlsx`);
  }
}
