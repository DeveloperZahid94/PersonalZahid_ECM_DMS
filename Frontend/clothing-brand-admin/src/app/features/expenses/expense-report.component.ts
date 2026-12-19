import { Component, computed, effect, inject, input, signal, untracked } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { BaseChartDirective } from 'ng2-charts';
import { ChartConfiguration } from 'chart.js';
import * as XLSX from 'xlsx';
import { saveAs } from 'file-saver';
import { RupeePipe, rupee } from '../../shared/shop/rupee.pipe';
import { ExpenseService } from '../../core/services/expense.service';
import { ExpenseReport } from '../../core/models/expense.model';
import { METHODS, addDays, monthStart, niceDay, problem, today } from './expense-shared';

type Preset = 'month' | 'lastMonth' | '7d' | 'today' | 'custom';

/** What was spent, what was paid and what is still owed, for a period; with sales, to see what is left. */
@Component({
  selector: 'app-expense-report',
  imports: [FormsModule, RupeePipe, BaseChartDirective],
  styleUrls: ['./expense-ui.scss'],
  styles: [`
    .bar-row { display: flex; flex-wrap: wrap; gap: 10px; align-items: center; margin-bottom: 14px; }
    .dates { display: flex; gap: 10px; flex-wrap: wrap; label { display: grid; gap: 2px; font-size: 0.8rem; font-weight: 700; color: var(--adm-muted); } }
    .period { margin: 0 0 12px; color: var(--adm-muted); font-weight: 600; }
    .big .tile > strong { font-size: 1.9rem; }
    .up { color: #b3261e; font-weight: 700; } .down { color: #1f6b33; font-weight: 700; }
    .net { display: flex; flex-wrap: wrap; align-items: center; gap: 6px 10px; margin: 0 0 18px; padding: 14px 18px; border-radius: var(--adm-r);
      background: #eef7ee; border: 1px solid #cfe7d2; font-weight: 600;
      strong { font-size: 1.25rem; color: #1f6b33; } &.neg { background: #fde7ea; border-color: #f4c2ca; strong { color: #b3261e; } } }
    .two { display: grid; gap: 16px; grid-template-columns: minmax(0, 1.4fr) minmax(0, 1fr); margin-bottom: 16px;
      @media (max-width: 900px) { grid-template-columns: 1fr; } }
    .card-body h2 { font-size: 1.02rem; font-weight: 800; margin: 0 0 12px; }
    .bars { list-style: none; margin: 0; padding: 0; display: grid; gap: 10px; }
    .bars li { display: grid; grid-template-columns: minmax(110px, 0.8fr) minmax(0, 2fr) auto; gap: 10px; align-items: center; }
    .bars .name { font-weight: 600; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
    .bars .track { height: 12px; border-radius: 99px; background: var(--adm-surface-3); overflow: hidden; }
    .bars .fill { height: 100%; border-radius: inherit; background: linear-gradient(90deg, var(--adm-accent), rgba(var(--adm-accent-rgb), 0.65)); }
    .bars .val { font-weight: 700; font-variant-numeric: tabular-nums; text-align: right; min-width: 90px; small { display: block; font-weight: 500; color: var(--adm-muted); } }
    .owe-list { list-style: none; margin: 0; padding: 0;
      li { display: flex; justify-content: space-between; gap: 10px; padding: 9px 0; border-bottom: 1px solid var(--adm-line); }
      li:last-child { border-bottom: 0; } }
    .adv-note { margin: 12px 0 0; font-size: 0.86rem; color: #1f6b33; font-weight: 600; }
    .methods { display: grid; grid-template-columns: repeat(auto-fit, minmax(130px, 1fr)); gap: 10px;
      div { padding: 10px 12px; border-radius: 12px; background: var(--adm-surface-2); border: 1px solid var(--adm-line); }
      span { display: block; font-size: 0.78rem; color: var(--adm-muted); font-weight: 700; } strong { font-variant-numeric: tabular-nums; } }
    .chart { position: relative; height: 240px; }
    .more { margin: 4px 0 16px; }
  `],
  template: `
    <div class="bar-row">
      <div class="chips" role="group" aria-label="Period">
        @for (p of presets; track p.code) {
          <button type="button" class="chip" [class.on]="preset() === p.code" [attr.aria-pressed]="preset() === p.code" (click)="applyPreset(p.code)">{{ p.label }}</button>
        }
      </div>
      @if (preset() === 'custom') {
        <div class="dates">
          <label>From <input class="form-control form-control-sm" type="date" [max]="to()" [ngModel]="from()" (ngModelChange)="from.set($event); run()"></label>
          <label>To <input class="form-control form-control-sm" type="date" [min]="from()" [max]="todayDay" [ngModel]="to()" (ngModelChange)="to.set($event); run()"></label>
        </div>
      }
      <button type="button" class="btn btn-outline-success btn-sm ms-auto" (click)="exportExcel()" [disabled]="!report()"><i class="bi bi-file-earmark-excel me-1"></i>Excel</button>
    </div>

    @if (error()) { <p class="alert-line mb-3" role="alert"><i class="bi bi-exclamation-triangle"></i>{{ error() }}</p> }

    @if (report(); as r) {
      <p class="period">{{ r.from === r.to ? day(r.from) : day(r.from) + ' – ' + day(r.to) }}</p>

      <div class="tiles big" [class.dim]="loading()">
        <div class="tile"><span>You spent</span><strong>{{ r.spent | rupee }}</strong>
          <small>{{ r.count }} expense{{ r.count === 1 ? '' : 's' }}
            @if (change() !== null) { · <span [class.up]="change()! > 0" [class.down]="change()! < 0">{{ change()! > 0 ? 'up' : 'down' }} {{ abs(change()!) }}%</span> on the period before }</small></div>
        <div class="tile ok"><span>You paid</span><strong>{{ r.paidOut | rupee }}</strong>
          <small>{{ methodLine() || 'Nothing paid in this period' }}</small></div>
        <div class="tile warn" [class.zero]="!r.owedNow"><span>Still to pay</span><strong>{{ r.owedNow | rupee }}</strong>
          <small>@if (r.overdueCount) { <span class="tag late">{{ r.overdueCount }} overdue · {{ r.overdueAmount | rupee }}</span> }
            @else if (r.owedNow) { owed to suppliers, today } @else { nothing owed }</small></div>
      </div>

      <p class="net" [class.neg]="net() < 0">
        <span>Sales {{ r.sales | rupee }} <small class="muted">({{ r.salesOrders }} paid order{{ r.salesOrders === 1 ? '' : 's' }}@if (r.salesStore) { · online {{ r.salesOnline | rupee }}, store {{ r.salesStore | rupee }} })</small> − expenses {{ r.spent | rupee }} =</span>
        <strong>{{ net() < 0 ? '−' : '' }}{{ abs(net()) | rupee }}</strong>
        <span>{{ net() < 0 ? 'more spent than sold' : 'left over' }}</span>
      </p>

      <div class="two">
        <div class="card border-0 shadow-sm"><div class="card-body">
          <h2>Where the money went</h2>
          @if (!r.byCategory.length) { <p class="small-note mb-0">No expenses in this period.</p> }
          @else {
            <ul class="bars" aria-label="Expenses by category">
              @for (c of r.byCategory; track c.name) {
                <li><span class="name" [title]="c.name">{{ c.name }}</span>
                  <span class="track"><span class="fill" [style.width.%]="share(c.amount)" style="display: block"></span></span>
                  <span class="val">{{ c.amount | rupee }}<small>{{ pct(c.amount) }}% · {{ c.count }}</small></span></li>
              }
            </ul>
          }
        </div></div>
        <div class="card border-0 shadow-sm"><div class="card-body">
          <h2>Who you owe</h2>
          @if (!owing().length) { <p class="small-note mb-0">You don't owe any supplier right now.</p> }
          @else {
            <ul class="owe-list">
              @for (s of owing(); track s.id) { <li><span>{{ s.name }}</span><strong class="owe">{{ s.owed | rupee }}</strong></li> }
            </ul>
          }
          @if (r.advanceNow) { <p class="adv-note"><i class="bi bi-piggy-bank me-1"></i>Suppliers also hold {{ r.advanceNow | rupee }} of your advance.</p> }
        </div></div>
      </div>

      <button type="button" class="btn btn-light more" (click)="details.set(!details())" [attr.aria-expanded]="details()">
        <i class="bi" [class.bi-chevron-down]="!details()" [class.bi-chevron-up]="details()"></i> {{ details() ? 'Hide details' : 'More details' }}</button>

      @if (details()) {
        <div class="card border-0 shadow-sm mb-3"><div class="card-body">
          <h2>Spent and paid by day</h2>
          <div class="chart"><canvas baseChart type="bar" [data]="chartData()" [options]="chartOptions" aria-label="Spent and paid per day" role="img"></canvas></div>
        </div></div>
        <div class="card border-0 shadow-sm mb-3"><div class="card-body">
          <h2>How you paid</h2>
          <div class="methods">
            @for (m of methods; track m.code) { <div><span>{{ m.label }}</span><strong>{{ r.byMethod[m.code] | rupee }}</strong></div> }
            <div><span>Advances given</span><strong>{{ r.advancesGiven | rupee }}</strong></div>
            <div><span>Paid on the day bought</span><strong>{{ r.paidOnSpot | rupee }}</strong></div>
            <div><span>Bought on credit, still owed</span><strong>{{ r.onCredit | rupee }}</strong></div>
          </div>
        </div></div>
        @if (r.bySupplier.length) {
          <div class="card border-0 shadow-sm"><div class="card-body pb-0"><h2>All suppliers</h2></div>
            <div class="table-responsive"><table class="table align-middle mb-0">
              <thead><tr><th>Supplier</th><th class="num">Bought</th><th class="num">Paid</th><th class="num">Owed now</th><th class="num">Advance now</th></tr></thead>
              <tbody>
                @for (s of r.bySupplier; track s.id) {
                  <tr><td>{{ s.name }}</td><td class="num">{{ s.spent | rupee }}</td><td class="num">{{ s.paid | rupee }}</td>
                    <td class="num" [class.owe]="s.owed > 0">{{ s.owed | rupee }}</td><td class="num">{{ s.advance | rupee }}</td></tr>
                }
              </tbody>
            </table></div>
          </div>
        }
      }
    } @else if (loading()) {
      <div class="empty"><span class="spinner-border text-secondary"></span></div>
    }
  `
})
export class ExpenseReportComponent {
  private readonly service = inject(ExpenseService);

  /** Changes when expenses change, so the report is made again. */
  readonly refresh = input(0);

  readonly presets: { code: Preset; label: string }[] = [
    { code: 'month', label: 'This month' }, { code: 'lastMonth', label: 'Last month' },
    { code: '7d', label: 'Last 7 days' }, { code: 'today', label: 'Today' }, { code: 'custom', label: 'Pick dates' },
  ];
  readonly methods = METHODS;
  readonly todayDay = today();
  readonly preset = signal<Preset>('month');
  readonly from = signal(monthStart(this.todayDay));
  readonly to = signal(this.todayDay);
  readonly report = signal<ExpenseReport | null>(null);
  readonly loading = signal(false);
  readonly error = signal('');
  readonly details = signal(false);

  readonly change = computed(() => {
    const r = this.report();
    if (!r || !r.previousSpent) return null;
    return Math.round(((r.spent - r.previousSpent) / r.previousSpent) * 100);
  });
  readonly net = computed(() => (this.report()?.sales ?? 0) - (this.report()?.spent ?? 0));
  readonly owing = computed(() => (this.report()?.bySupplier ?? []).filter(s => s.owed > 0).slice(0, 8));
  readonly methodLine = computed(() => {
    const r = this.report();
    if (!r) return '';
    return METHODS.filter(m => r.byMethod[m.code] > 0).map(m => `${m.label} ${rupee(r.byMethod[m.code])}`).join(' · ');
  });
  readonly chartData = computed<ChartConfiguration<'bar'>['data']>(() => {
    const days = this.report()?.daily ?? [];
    return {
      labels: days.map(d => niceDay(d.day).replace(/ \d{4}$/, '')),
      datasets: [
        { label: 'Spent', data: days.map(d => d.spent), backgroundColor: 'rgba(184, 20, 60, 0.75)', borderRadius: 4 },
        { label: 'Paid', data: days.map(d => d.paid), backgroundColor: 'rgba(52, 145, 80, 0.7)', borderRadius: 4 },
      ]
    };
  });
  readonly chartOptions: ChartConfiguration<'bar'>['options'] = {
    responsive: true, maintainAspectRatio: false,
    plugins: { legend: { position: 'bottom' }, tooltip: { callbacks: { label: c => `${c.dataset.label}: ${rupee(c.parsed.y)}` } } },
    scales: { y: { beginAtZero: true, ticks: { callback: v => rupee(Number(v)) } }, x: { grid: { display: false } } }
  };

  day = niceDay;
  abs = Math.abs;

  constructor() {
    effect(() => {
      this.refresh();
      untracked(() => this.run());
    });
  }

  applyPreset(p: Preset): void {
    this.preset.set(p);
    const t = this.todayDay;
    if (p === 'month') { this.from.set(monthStart(t)); this.to.set(t); }
    if (p === 'lastMonth') { const end = addDays(monthStart(t), -1); this.from.set(monthStart(end)); this.to.set(end); }
    if (p === '7d') { this.from.set(addDays(t, -6)); this.to.set(t); }
    if (p === 'today') { this.from.set(t); this.to.set(t); }
    if (p !== 'custom') this.run();
  }

  run(): void {
    if (!this.from() || !this.to() || this.from() > this.to()) return;
    this.loading.set(true);
    this.error.set('');
    this.service.report(this.from(), this.to()).subscribe({
      next: r => { this.report.set(r); this.loading.set(false); },
      error: e => { this.loading.set(false); this.error.set(problem(e)); }
    });
  }

  share(amount: number): number {
    const top = this.report()?.byCategory[0]?.amount ?? 0;
    return top ? Math.max(2, (amount / top) * 100) : 0;
  }

  pct(amount: number): number {
    const spent = this.report()?.spent ?? 0;
    return spent ? Math.round((amount / spent) * 100) : 0;
  }

  exportExcel(): void {
    const r = this.report();
    if (!r) return;
    const wb = XLSX.utils.book_new();
    const summary: (string | number)[][] = [
      ['Expense report', `${r.from} to ${r.to}`], [],
      ['Spent', r.spent], ['Expenses', r.count], ['Spent in the period before', r.previousSpent],
      ['Paid out', r.paidOut], ...METHODS.map(m => [`  ${m.label}`, r.byMethod[m.code]] as (string | number)[]),
      ['Advances given', r.advancesGiven], ['Paid on the day bought', r.paidOnSpot], ['Bought on credit, still owed', r.onCredit], [],
      ['Still to pay (today)', r.owedNow], ['Overdue bills', r.overdueCount], ['Overdue amount', r.overdueAmount], ['Advance held by suppliers', r.advanceNow], [],
      ['Sales (paid orders)', r.sales], ['  Online', r.salesOnline], ['  Store (counter)', r.salesStore], ['Paid orders', r.salesOrders], ['Left over after expenses', r.sales - r.spent],
    ];
    XLSX.utils.book_append_sheet(wb, XLSX.utils.aoa_to_sheet(summary), 'Summary');
    XLSX.utils.book_append_sheet(wb, XLSX.utils.json_to_sheet(r.byCategory.map(c => ({ Category: c.name, Amount: c.amount, Expenses: c.count }))), 'By category');
    XLSX.utils.book_append_sheet(wb, XLSX.utils.json_to_sheet(r.bySupplier.map(s => ({
      Supplier: s.name, Bought: s.spent, Paid: s.paid, 'Owed now': s.owed, 'Advance now': s.advance }))), 'Suppliers');
    XLSX.utils.book_append_sheet(wb, XLSX.utils.json_to_sheet(r.daily.map(d => ({ Day: d.day, Spent: d.spent, Paid: d.paid }))), 'By day');
    const buf = XLSX.write(wb, { bookType: 'xlsx', type: 'array' });
    saveAs(new Blob([buf], { type: 'application/octet-stream' }), `expense-report-${r.from}-to-${r.to}.xlsx`);
  }
}
