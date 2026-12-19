import { Component, OnInit, computed, inject, signal } from '@angular/core';
import { ActivatedRoute, Router } from '@angular/router';
import { FormsModule } from '@angular/forms';
import { MatPaginatorModule, PageEvent } from '@angular/material/paginator';
import * as XLSX from 'xlsx';
import { saveAs } from 'file-saver';
import { Subject, debounceTime } from 'rxjs';
import { RupeePipe } from '../../shared/shop/rupee.pipe';
import { ExpenseService } from '../../core/services/expense.service';
import { ExpenseCategory, ExpenseDetail, ExpenseRow, ExpenseSummary, Supplier } from '../../core/models/expense.model';
import { ExpenseFormComponent } from './expense-form.component';
import { ExpenseDetailComponent } from './expense-detail.component';
import { SuppliersComponent } from './suppliers.component';
import { ExpenseReportComponent } from './expense-report.component';
import { EXPENSE_STATUS, addDays, methodLabel, monthStart, niceDay, problem, today } from './expense-shared';

type Tab = 'expenses' | 'suppliers' | 'report';
type Preset = 'today' | 'yesterday' | '7d' | '30d' | 'month' | 'custom';

/** The expense tracker: day-to-day expenses, suppliers and credit, and the report. */
@Component({
  selector: 'app-expenses-page',
  imports: [FormsModule, MatPaginatorModule, RupeePipe, ExpenseFormComponent, ExpenseDetailComponent, SuppliersComponent, ExpenseReportComponent],
  styleUrls: ['./expense-ui.scss'],
  styles: [`
    .head { display: flex; flex-wrap: wrap; align-items: flex-end; gap: 12px; margin-bottom: 18px; > div { flex: 1 1 auto; } }
    .tabs { display: flex; gap: 6px; flex-wrap: wrap; margin-bottom: 18px; padding: 5px; border-radius: 16px; background: var(--adm-surface-3); width: fit-content; max-width: 100%;
      button { display: inline-flex; align-items: center; gap: 7px; padding: 9px 16px; border: 0; border-radius: 12px; background: transparent; font-weight: 700; color: var(--adm-muted);
        &[aria-selected='true'] { background: var(--adm-surface); color: var(--adm-accent); box-shadow: 0 2px 8px rgb(50 20 36 / 0.12); } } }
    @media (max-width: 560px) { .tabs { width: 100%; display: grid; grid-template-columns: repeat(3, minmax(0, 1fr));
      button { flex-direction: column; justify-content: center; gap: 2px; padding: 8px 4px; font-size: 0.8rem; text-align: center; } } }
    .filters { display: grid; gap: 12px; padding: 14px 16px; margin-bottom: 16px; border-radius: var(--adm-r); background: var(--adm-surface); border: 1px solid var(--adm-line); box-shadow: var(--adm-lift);
      grid-template-columns: auto 1fr; align-items: center;
      @media (max-width: 1100px) { grid-template-columns: 1fr; } }
    .frow { display: flex; flex-wrap: wrap; gap: 10px; align-items: center; }
    .frow input[type=date] { width: 150px; }
    .search { flex: 1 1 240px; min-width: 200px; }
    .what strong { display: block; } .what small { color: var(--adm-muted); }
    .when { white-space: nowrap; }
    .fchip { display: inline-flex; align-items: center; gap: 6px; padding: 4px 6px 4px 12px; border-radius: 99px; background: var(--adm-accent-soft, #fde7ea); font-weight: 600; font-size: 0.85rem;
      button { border: 0; background: transparent; padding: 0 4px; } }
  `],
  template: `
    <div class="container-fluid">
      <div class="head">
        <div>
          <h1>Expenses</h1>
          <p>What the business spends, who it owes, and what is left after sales.</p>
        </div>
        <button type="button" class="btn btn-primary" (click)="add()"><i class="bi bi-plus-lg me-1"></i>Add expense</button>
      </div>

      <div class="tabs" role="tablist" aria-label="Expense sections">
        <button type="button" role="tab" [attr.aria-selected]="tab() === 'expenses'" (click)="setTab('expenses')"><i class="bi bi-receipt"></i>Expenses</button>
        <button type="button" role="tab" [attr.aria-selected]="tab() === 'suppliers'" (click)="setTab('suppliers')"><i class="bi bi-shop"></i>Suppliers &amp; credit</button>
        <button type="button" role="tab" [attr.aria-selected]="tab() === 'report'" (click)="setTab('report')"><i class="bi bi-bar-chart-line"></i>Report</button>
      </div>

      @switch (tab()) {
        @case ('expenses') {
          <div class="filters">
            <div class="chips" role="group" aria-label="Dates">
              @for (p of presets; track p.code) {
                <button type="button" class="chip" [class.on]="preset() === p.code" [attr.aria-pressed]="preset() === p.code" (click)="applyPreset(p.code)">{{ p.label }}</button>
              }
            </div>
            <div class="frow">
              <input class="form-control form-control-sm" type="date" aria-label="From" [max]="to()" [ngModel]="from()" (ngModelChange)="customRange($event, to())">
              <span class="muted">to</span>
              <input class="form-control form-control-sm" type="date" aria-label="To" [min]="from()" [ngModel]="to()" (ngModelChange)="customRange(from(), $event)">
              <input class="form-control form-control-sm search" type="search" maxlength="60" placeholder="Category, supplier, remarks, bill or transaction no.…" aria-label="Search expenses"
                     [ngModel]="q()" (ngModelChange)="q.set($event); typed.next()">
            </div>
            <div class="chips" role="group" aria-label="Status">
              @for (s of statuses; track s.code) {
                <button type="button" class="chip" [class.on]="status() === s.code" [attr.aria-pressed]="status() === s.code" (click)="status.set(s.code); reload()">{{ s.label }}</button>
              }
            </div>
            <div class="frow">
              <select class="form-select form-select-sm" style="max-width: 240px" aria-label="Supplier" [ngModel]="supplierId()" (ngModelChange)="supplierId.set($event); reload()">
                <option value="">All suppliers</option>
                @for (s of suppliers(); track s.id) { <option [value]="s.id">{{ s.name }}</option> }
              </select>
              <select class="form-select form-select-sm" style="max-width: 220px" aria-label="Category" [ngModel]="categoryId()" (ngModelChange)="categoryId.set($event); reload()">
                <option value="">All categories</option>
                @for (c of categories(); track c.id) { <option [value]="c.id">{{ c.name }}</option> }
              </select>
              <button type="button" class="btn btn-outline-success btn-sm ms-auto" (click)="exportExcel()" [disabled]="exporting() || !total()">
                <i class="bi bi-file-earmark-excel me-1"></i>{{ exporting() ? 'Exporting…' : 'Excel' }}</button>
            </div>
          </div>

          @if (error()) { <p class="alert-line mb-3" role="alert"><i class="bi bi-exclamation-triangle"></i>{{ error() }}</p> }

          @if (summary(); as s) {
            <div class="tiles" [class.dim]="loading()">
              <div class="tile"><span>Spent</span><strong>{{ s.spent | rupee }}</strong><small>{{ s.count }} expense{{ s.count === 1 ? '' : 's' }} · {{ rangeLabel() }}</small></div>
              <div class="tile ok"><span>Paid</span><strong>{{ s.paid | rupee }}</strong><small>{{ s.paidCount }} fully paid</small></div>
              <div class="tile warn" [class.zero]="!s.owed"><span>Still owed</span><strong>{{ s.owed | rupee }}</strong><small>{{ s.unpaid }} on credit · {{ s.partial }} part paid</small></div>
              <div class="tile bad" [class.zero]="!s.overdue"><span>Overdue</span><strong>{{ s.overdue }}</strong><small>past their pay-by date</small></div>
            </div>
          }

          <div class="card border-0 shadow-sm" [class.dim]="loading()">
            @if (!summary() && loading()) {
              <div class="empty"><span class="spinner-border text-secondary"></span></div>
            } @else if (!items().length) {
              <div class="empty"><i class="bi bi-wallet2"></i>
                <strong>{{ filtered() ? 'No expenses match' : 'No expenses in these dates' }}</strong>
                <p>{{ filtered() ? 'Try other dates or filters.' : 'Record what you spend: stock, packaging, courier, rent… paid now or on credit.' }}</p>
                @if (!filtered()) { <button type="button" class="btn btn-primary" (click)="add()"><i class="bi bi-plus-lg me-1"></i>Add an expense</button> }
              </div>
            } @else {
              <div class="table-responsive">
                <table class="table table-hover align-middle mb-0">
                  <thead><tr><th>Date</th><th>Expense</th><th>Status</th><th class="num">Amount</th><th class="num">Paid</th><th class="num">Owed</th></tr></thead>
                  <tbody>
                    @for (e of items(); track e.id) {
                      <tr class="clickable" tabindex="0" [class.void]="e.status === 'void'" (click)="open(e.id)" (keydown.enter)="open(e.id)"
                          [attr.aria-label]="'Open expense ' + e.category + ' ' + e.amount">
                        <td class="when">{{ day(e.date) }}</td>
                        <td class="what"><strong>{{ e.category }}</strong>
                          <small>{{ e.supplier ?? 'No supplier' }}@if (e.description) { · {{ e.description }} }@if (e.reference) { · No. {{ e.reference }} }</small></td>
                        <td><span class="tag {{ statusMeta[e.status].tone }}">{{ statusMeta[e.status].label }}</span>
                          @if (e.overdue) { <span class="tag late ms-1">Overdue</span> }</td>
                        <td class="num fw-bold">{{ e.amount | rupee }}</td>
                        <td class="num">{{ e.status === 'void' ? '—' : (e.paid | rupee) }}</td>
                        <td class="num" [class.owe]="e.due > 0">{{ e.status === 'void' ? '—' : (e.due | rupee) }}</td>
                      </tr>
                    }
                  </tbody>
                </table>
              </div>
              <mat-paginator [length]="total()" [pageIndex]="page() - 1" [pageSize]="pageSize()" [pageSizeOptions]="[10, 25, 50, 100]"
                             (page)="onPage($event)" aria-label="Expense pages"></mat-paginator>
            }
          </div>
        }
        @case ('suppliers') {
          <app-suppliers [refresh]="version()" (openExpense)="open($event)" (changed)="loadLookups()" />
        }
        @case ('report') {
          <app-expense-report [refresh]="version()" />
        }
      }
    </div>

    @if (formOpen()) {
      <app-expense-form [expense]="editing()" [suppliers]="suppliers()" [categories]="categories()"
                        (saved)="onSaved($event)" (closed)="formOpen.set(false)" (supplierAdded)="loadLookups()" />
    }
    @if (detail(); as d) {
      <app-expense-detail [expense]="d" (changed)="onChanged()" (edit)="startEdit(d)" (closed)="detail.set(null)" />
    }
  `
})
export class ExpensesPageComponent implements OnInit {
  private readonly service = inject(ExpenseService);
  private readonly route = inject(ActivatedRoute);
  private readonly router = inject(Router);

  readonly presets: { code: Preset; label: string }[] = [
    { code: 'today', label: 'Today' }, { code: 'yesterday', label: 'Yesterday' }, { code: '7d', label: '7 days' },
    { code: '30d', label: '30 days' }, { code: 'month', label: 'This month' },
  ];
  readonly statuses = [
    { code: 'all', label: 'All' }, { code: 'owed', label: 'Owed' }, { code: 'overdue', label: 'Overdue' },
    { code: 'paid', label: 'Paid' }, { code: 'void', label: 'Void' },
  ];
  readonly statusMeta = EXPENSE_STATUS;
  readonly todayDay = today();

  readonly tab = signal<Tab>('expenses');
  readonly preset = signal<Preset>('month');
  readonly from = signal(monthStart(this.todayDay));
  readonly to = signal(this.todayDay);
  readonly q = signal('');
  readonly status = signal('all');
  readonly supplierId = signal('');
  readonly categoryId = signal('');
  readonly page = signal(1);
  readonly pageSize = signal(25);

  readonly items = signal<ExpenseRow[]>([]);
  readonly summary = signal<ExpenseSummary | null>(null);
  readonly total = signal(0);
  readonly loading = signal(false);
  readonly exporting = signal(false);
  readonly error = signal('');
  readonly suppliers = signal<Supplier[]>([]);
  readonly categories = signal<ExpenseCategory[]>([]);
  /** Goes up after every change, so the suppliers tab and the report fetch again. */
  readonly version = signal(0);

  readonly formOpen = signal(false);
  readonly editing = signal<ExpenseDetail | null>(null);
  readonly detail = signal<ExpenseDetail | null>(null);

  readonly typed = new Subject<void>();
  readonly filtered = computed(() => !!this.q().trim() || this.status() !== 'all' || !!this.supplierId() || !!this.categoryId());
  readonly rangeLabel = computed(() => this.from() === this.to() ? niceDay(this.from()) : `${niceDay(this.from())} – ${niceDay(this.to())}`);

  day = niceDay;

  constructor() {
    this.typed.pipe(debounceTime(300)).subscribe(() => this.reload());
  }

  ngOnInit(): void {
    const tab = this.route.snapshot.queryParamMap.get('tab');
    if (tab === 'suppliers' || tab === 'report') this.tab.set(tab);
    this.loadLookups();
    this.load();
  }

  setTab(tab: Tab): void {
    this.tab.set(tab);
    this.router.navigate([], { queryParams: { tab: tab === 'expenses' ? null : tab }, replaceUrl: true });
  }

  loadLookups(): void {
    this.service.suppliers().subscribe({ next: s => this.suppliers.set(s), error: () => { /* the list still works */ } });
    this.service.categories().subscribe({ next: c => this.categories.set(c), error: () => { /* the list still works */ } });
  }

  applyPreset(p: Preset): void {
    const t = this.todayDay;
    const range: Record<Exclude<Preset, 'custom'>, [string, string]> = {
      today: [t, t], yesterday: [addDays(t, -1), addDays(t, -1)], '7d': [addDays(t, -6), t], '30d': [addDays(t, -29), t], month: [monthStart(t), t],
    };
    if (p === 'custom') return;
    this.preset.set(p);
    [this.from, this.to].forEach((s, i) => s.set(range[p][i]));
    this.reload();
  }

  customRange(from: string, to: string): void {
    if (!from || !to || from > to) return;
    this.preset.set('custom');
    this.from.set(from);
    this.to.set(to);
    this.reload();
  }

  reload(): void {
    this.page.set(1);
    this.load();
  }

  load(): void {
    this.loading.set(true);
    this.service.list(this.query(this.page(), this.pageSize())).subscribe({
      next: p => {
        this.items.set(p.items); this.summary.set(p.summary); this.total.set(p.total);
        this.loading.set(false); this.error.set('');
      },
      error: e => { this.loading.set(false); this.error.set(problem(e)); }
    });
  }

  private query(page: number, pageSize: number) {
    return {
      from: this.from(), to: this.to(), status: this.status(), q: this.q().trim() || undefined,
      supplierId: this.supplierId() || undefined, categoryId: this.categoryId() || undefined, page, pageSize
    };
  }

  onPage(e: PageEvent): void {
    this.page.set(e.pageIndex + 1);
    this.pageSize.set(e.pageSize);
    this.load();
  }

  add(): void {
    this.editing.set(null);
    this.formOpen.set(true);
  }

  open(id: string): void {
    this.service.get(id).subscribe({ next: d => this.detail.set(d), error: e => this.error.set(problem(e)) });
  }

  startEdit(d: ExpenseDetail): void {
    this.detail.set(null);
    this.editing.set(d);
    this.formOpen.set(true);
  }

  onSaved(e: ExpenseDetail): void {
    this.formOpen.set(false);
    this.editing.set(null);
    this.detail.set(e);
    this.onChanged();
    this.loadLookups();
  }

  onChanged(): void {
    this.version.update(v => v + 1);
    this.load();
  }

  /** Every expense matching the filters, not just this page. */
  exportExcel(): void {
    this.exporting.set(true);
    const rows: ExpenseRow[] = [];
    const next = (page: number): void => void this.service.list(this.query(page, 100)).subscribe({
      next: p => {
        rows.push(...p.items);
        if (rows.length < p.total && p.items.length) { next(page + 1); return; }
        this.exporting.set(false);
        const sheet = XLSX.utils.json_to_sheet(rows.map(e => ({
          Date: e.date, Category: e.category, Supplier: e.supplier ?? '', Remarks: e.description ?? '', 'Bill no.': e.reference ?? '',
          Status: EXPENSE_STATUS[e.status].label, Amount: e.amount, Paid: e.status === 'void' ? 0 : e.paid, Owed: e.due,
          'Pay by': e.dueDate ?? '', Overdue: e.overdue ? 'Yes' : ''
        })));
        const wb = XLSX.utils.book_new();
        XLSX.utils.book_append_sheet(wb, sheet, 'Expenses');
        const buf = XLSX.write(wb, { bookType: 'xlsx', type: 'array' });
        saveAs(new Blob([buf], { type: 'application/octet-stream' }), `expenses-${this.from()}-to-${this.to()}.xlsx`);
      },
      error: e => { this.exporting.set(false); this.error.set(problem(e)); }
    });
    next(1);
  }

  methodName = methodLabel;
}
