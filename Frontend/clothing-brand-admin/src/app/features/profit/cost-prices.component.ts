import { Component, HostListener, computed, inject, input, linkedSignal, output, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { RouterLink } from '@angular/router';
import { RupeePipe, rupee } from '../../shared/shop/rupee.pipe';
import { measureOf } from '../../shared/shop/pack';
import { ProfitService } from '../../core/services/profit.service';
import { ProductCostRow, ProductCostSave } from '../../core/models/profit.model';
import { problem } from '../expenses/expense-shared';
import { margin, marginTone, parseCost } from './profit-shared';

interface Group { productId: string; product: string; sku: string; category: string | null; unit: string | null; isActive: boolean; rows: ProductCostRow[] }

const keyOf = (r: { productId: string; pack: string }) => `${r.productId}|${r.pack}`;

/**
 * What each product and pack costs the shop. Every sale from now on keeps the cost it had when
 * it was sold, so profit stays right when costs change later.
 */
@Component({
  selector: 'app-cost-prices',
  imports: [FormsModule, RouterLink, RupeePipe],
  styleUrls: ['../expenses/expense-ui.scss', './profit-ui.scss'],
  styles: [`
    .intro { margin: 0 0 14px; color: var(--adm-muted); max-width: 900px; }
    .prod td { background: var(--adm-surface-2); border-top: 2px solid var(--adm-line-strong); }
    .prod .name { font-weight: 800; } .prod .meta { color: var(--adm-muted); font-size: 0.82rem; }
    .rate { display: inline-flex; align-items: center; gap: 6px; font-size: 0.82rem; font-weight: 700; color: var(--adm-muted);
      input { width: 110px; } }
    .pack-row td:first-child { padding-left: 28px; }
    .cost-in { width: 130px; margin-left: auto; text-align: right; font-variant-numeric: tabular-nums;
      &.changed { border-color: var(--adm-accent); box-shadow: 0 0 0 2px rgba(var(--adm-accent-rgb), 0.15); }
      &.is-invalid { border-color: #b3261e; } }
    .savebar { position: sticky; bottom: 0; z-index: 5; display: flex; flex-wrap: wrap; align-items: center; justify-content: space-between; gap: 10px;
      margin-top: 12px; padding: 12px 16px; border-radius: var(--adm-r); background: var(--adm-surface); border: 1px solid var(--adm-line-strong);
      box-shadow: 0 -8px 24px rgb(40 10 25 / 0.12); strong { font-size: 0.95rem; } }
    .done { color: #1f6b33; font-weight: 700; }
    tr.off td { opacity: 0.6; }
    .state { display: flex; align-items: center; gap: 8px; margin: 0 0 12px; font-weight: 600; color: #1f6b33;
      &.todo { color: #8a5300; } }
    /* Phones: each pack becomes a small card, name and price on top, the cost box under them. */
    @media (max-width: 700px) {
      .cost-table thead { display: none; }
      .cost-table, .cost-table tbody { display: block; }
      .cost-table tr { display: grid; grid-template-columns: minmax(0, 1fr) auto; align-items: center; gap: 6px 12px;
        padding: 10px 12px; border-bottom: 1px solid var(--adm-line); }
      .cost-table td { display: block; padding: 0; border: 0; background: none; text-align: left; }
      .cost-table td.num { text-align: right; }
      .cost-table tr.prod { background: var(--adm-surface-2); border-top: 2px solid var(--adm-line-strong); }
      .cost-table td[colspan], .cost-table td.c-in { grid-column: 1 / -1; }
      .cost-table tr.pack-row td:first-child { padding-left: 0; font-weight: 700; }
      .cost-in { width: 100%; text-align: left; }
      .rate input { width: 120px; }
      .savebar > div { width: 100%; } .savebar .btn { flex: 1; }
    }
  `],
  template: `
    <p class="intro">Enter what one unit costs you to buy (or make), for each pack.
      Leave out GST if you claim it back; include it if you don't. Each sale keeps the cost it had on the day it was sold.</p>

    @if (error()) { <p class="alert-line mb-3" role="alert"><i class="bi bi-exclamation-triangle"></i>{{ error() }}</p> }

    @if (!loading() && activeRows()) {
      <p class="state" [class.todo]="missingCount()">
        @if (missingCount()) { <i class="bi bi-exclamation-circle-fill"></i>{{ missingCount() }} of {{ activeRows() }} products and packs for sale have no cost price yet. }
        @else { <i class="bi bi-check-circle-fill"></i>Every product and pack for sale has a cost price. }
      </p>
    }

    <div class="filters">
      <input class="form-control grow" type="search" placeholder="Search a product or SKU" aria-label="Search" [ngModel]="q()" (ngModelChange)="q.set($event); page.set(1)">
      <select class="form-select" aria-label="Category" [ngModel]="category()" (ngModelChange)="category.set($event); page.set(1)">
        <option value="">All categories</option>
        @for (c of categories(); track c) { <option [value]="c">{{ c }}</option> }
      </select>
      <div class="chips">
        <button type="button" class="chip" [class.on]="missing()" [attr.aria-pressed]="missing()" (click)="missing.set(!missing()); page.set(1)"><i class="bi bi-exclamation-circle"></i>Only without a cost</button>
        <button type="button" class="chip" [class.on]="hidden()" [attr.aria-pressed]="hidden()" (click)="hidden.set(!hidden()); page.set(1)"><i class="bi bi-eye-slash"></i>Show hidden products</button>
      </div>
    </div>

    <div class="card border-0 shadow-sm">
      <div class="table-responsive"><table class="table align-middle mb-0 cost-table">
        <thead><tr><th>Product / pack</th><th class="num">Sells for <small class="text-lowercase fw-normal">(before GST)</small></th>
          <th class="num">Costs you</th><th class="num">Profit each</th><th class="num">Margin</th></tr></thead>
        <tbody>
          @for (g of pageGroups(); track g.productId) {
            @if (g.rows.length === 1 && !g.rows[0].pack) {
              <tr class="prod" [class.off]="!g.isActive">
                <td><span class="name">{{ g.product }}</span> <a [routerLink]="['/products/edit', g.productId]" class="ms-1 small" title="Open the product"><i class="bi bi-box-arrow-up-right"></i></a>
                  <div class="meta">{{ g.sku }}{{ g.category ? ' · ' + g.category : '' }}{{ g.isActive ? '' : ' · hidden from the shop' }}</div></td>
                <td class="num">{{ g.rows[0].price | rupee }}</td>
                <td class="num c-in"><input class="form-control form-control-sm cost-in" inputmode="decimal" placeholder="Cost" [attr.aria-label]="'Cost of ' + g.product"
                  [class.changed]="isChanged(g.rows[0])" [class.is-invalid]="bad(g.rows[0])" [ngModel]="text(g.rows[0])" (ngModelChange)="edit(g.rows[0], $event)"></td>
                <td class="num">{{ each(g.rows[0]) }}</td>
                <td class="num">@if (m(g.rows[0]); as mm) { <span class="tag" [class]="'tag ' + mm.tone">{{ mm.text }}</span> }</td>
              </tr>
            } @else {
              <tr class="prod" [class.off]="!g.isActive">
                <td colspan="5"><div class="d-flex flex-wrap align-items-center gap-2 justify-content-between">
                  <div><span class="name">{{ g.product }}</span> <a [routerLink]="['/products/edit', g.productId]" class="ms-1 small" title="Open the product"><i class="bi bi-box-arrow-up-right"></i></a>
                    <div class="meta">{{ g.sku }}{{ g.category ? ' · ' + g.category : '' }}{{ g.isActive ? '' : ' · hidden from the shop' }}</div></div>
                  @if (measurable(g)) {
                    <label class="rate">Cost per {{ g.unit }} ₹
                      <input class="form-control form-control-sm" inputmode="decimal" placeholder="e.g. 900" [ngModel]="rates()[g.productId] ?? ''"
                        (ngModelChange)="setRate(g, $event)" [attr.aria-label]="'Cost per ' + g.unit + ' of ' + g.product"></label>
                  }
                </div></td>
              </tr>
              @for (r of g.rows; track r.pack) {
                <tr class="pack-row" [class.off]="!g.isActive">
                  <td>{{ r.pack }}</td>
                  <td class="num">{{ r.price | rupee }}</td>
                  <td class="num c-in"><input class="form-control form-control-sm cost-in" inputmode="decimal" placeholder="Cost" [attr.aria-label]="'Cost of ' + g.product + ' ' + r.pack"
                    [class.changed]="isChanged(r)" [class.is-invalid]="bad(r)" [ngModel]="text(r)" (ngModelChange)="edit(r, $event)"></td>
                  <td class="num">{{ each(r) }}</td>
                  <td class="num">@if (m(r); as mm) { <span class="tag" [class]="'tag ' + mm.tone">{{ mm.text }}</span> }</td>
                </tr>
              }
            }
          } @empty {
            <tr><td colspan="5" class="text-center muted py-4">{{ loading() ? 'Loading…' : missing() ? 'Every product shown has a cost price.' : 'No products match.' }}</td></tr>
          }
        </tbody>
      </table></div>
      @if (pages() > 1) {
        <div class="pager"><span>Products {{ (page() - 1) * size + 1 }}–{{ min(page() * size, groups().length) }} of {{ groups().length }}</span>
          <div class="btn-group btn-group-sm">
            <button type="button" class="btn btn-outline-secondary" [disabled]="page() === 1" (click)="page.set(page() - 1)" aria-label="Previous page"><i class="bi bi-chevron-left"></i></button>
            <button type="button" class="btn btn-outline-secondary" disabled>{{ page() }} / {{ pages() }}</button>
            <button type="button" class="btn btn-outline-secondary" [disabled]="page() === pages()" (click)="page.set(page() + 1)" aria-label="Next page"><i class="bi bi-chevron-right"></i></button>
          </div></div>
      }
    </div>

    @if (changes().length || saved()) {
      <div class="savebar" role="status">
        @if (changes().length) {
          <strong>{{ changes().length }} cost price{{ changes().length === 1 ? '' : 's' }} changed{{ invalid() ? ' · fix the boxes in red' : '' }}</strong>
          <div class="d-flex gap-2">
            <button type="button" class="btn btn-outline-secondary" (click)="discard()" [disabled]="saving()">Undo changes</button>
            <button type="button" class="btn btn-primary" (click)="save()" [disabled]="saving() || invalid()"><i class="bi bi-check2 me-1"></i>{{ saving() ? 'Saving…' : 'Save cost prices' }}</button>
          </div>
        } @else {
          <span class="done"><i class="bi bi-check-circle-fill me-1"></i>{{ saved() }}</span>
          <button type="button" class="btn btn-outline-primary btn-sm" (click)="changed.emit()">See the profit</button>
        }
      </div>
    }
  `
})
export class CostPricesComponent {
  private readonly service = inject(ProfitService);

  /** Opened from "Enter cost prices": show only what has no cost. */
  readonly onlyMissing = input(false);
  /** After saving, to see the profit again. */
  readonly changed = output<void>();

  readonly size = 12;
  readonly rows = signal<ProductCostRow[]>([]);
  readonly loading = signal(false);
  readonly saving = signal(false);
  readonly error = signal('');
  readonly saved = signal('');
  readonly q = signal('');
  readonly category = signal('');
  readonly missing = linkedSignal(() => this.onlyMissing());
  readonly hidden = signal(false);
  readonly page = signal(1);
  /** What was typed, by product and pack. */
  readonly edits = signal<Record<string, string>>({});
  readonly rates = signal<Record<string, string | undefined>>({});

  readonly categories = computed(() => [...new Set(this.rows().map(r => r.category).filter((c): c is string => !!c))].sort());
  readonly groups = computed<Group[]>(() => {
    const q = this.q().trim().toLowerCase();
    const map = new Map<string, Group>();
    for (const r of this.rows()) {
      if (!this.hidden() && !r.isActive) continue;
      if (this.category() && r.category !== this.category()) continue;
      if (q && !r.product.toLowerCase().includes(q) && !r.sku.toLowerCase().includes(q)) continue;
      let g = map.get(r.productId);
      if (!g) map.set(r.productId, g = { productId: r.productId, product: r.product, sku: r.sku, category: r.category, unit: r.unit, isActive: r.isActive, rows: [] });
      g.rows.push(r);
    }
    // "Only without a cost" keeps a product while one of its packs has none, so the list does not jump while typing.
    return [...map.values()].filter(g => !this.missing() || g.rows.some(r => r.cost === null));
  });
  readonly pages = computed(() => Math.max(1, Math.ceil(this.groups().length / this.size)));
  readonly pageGroups = computed(() => this.groups().slice((this.page() - 1) * this.size, this.page() * this.size));
  readonly activeRows = computed(() => this.rows().filter(r => r.isActive).length);
  readonly missingCount = computed(() => this.rows().filter(r => r.isActive && r.cost === null).length);
  readonly changes = computed<ProductCostSave[]>(() => {
    const out: ProductCostSave[] = [];
    for (const r of this.rows()) {
      const typed = this.edits()[keyOf(r)];
      if (typed === undefined) continue;
      const cost = parseCost(typed);
      if (cost !== r.cost) out.push({ productId: r.productId, pack: r.pack, cost: Number.isNaN(cost) ? NaN : cost });
    }
    return out;
  });
  readonly invalid = computed(() => this.changes().some(c => c.cost !== null && Number.isNaN(c.cost)));

  min = Math.min;

  constructor() {
    this.load();
  }

  @HostListener('window:beforeunload', ['$event'])
  onUnload(e: BeforeUnloadEvent): void {
    if (this.changes().length) e.preventDefault();
  }

  load(): void {
    this.loading.set(true);
    this.service.costs().subscribe({
      next: rows => { this.rows.set(rows); this.loading.set(false); },
      error: e => { this.loading.set(false); this.error.set(problem(e)); }
    });
  }

  text(r: ProductCostRow): string {
    return this.edits()[keyOf(r)] ?? (r.cost === null ? '' : String(r.cost));
  }
  edit(r: ProductCostRow, value: string): void {
    this.saved.set('');
    this.edits.update(e => ({ ...e, [keyOf(r)]: value }));
  }
  /** The cost as it stands on screen: typed, or saved. NaN while what was typed is not a number. */
  costOf(r: ProductCostRow): number | null {
    const typed = this.edits()[keyOf(r)];
    return typed === undefined ? r.cost : parseCost(typed);
  }
  isChanged(r: ProductCostRow): boolean {
    return this.changes().some(c => c.productId === r.productId && c.pack === r.pack);
  }
  bad(r: ProductCostRow): boolean {
    return Number.isNaN(this.costOf(r));
  }
  each(r: ProductCostRow): string {
    const c = this.costOf(r);
    if (c === null || Number.isNaN(c)) return '';
    const p = r.price - c;
    return (p < 0 ? '− ' : '') + rupee(Math.abs(p));
  }
  m(r: ProductCostRow): { text: string; tone: string } | null {
    const c = this.costOf(r);
    if (c === null || Number.isNaN(c)) return null;
    const mm = margin(r.price - c, r.price);
    return mm === null ? null : { text: `${mm}%`, tone: marginTone(mm) };
  }

  measurable(g: Group): boolean {
    return !!g.unit && g.rows.length > 1 && g.rows.every(r => measureOf(r.pack, g.unit!) > 0);
  }
  /** A cost per kg fills every pack by its weight. */
  setRate(g: Group, value: string): void {
    this.rates.update(r => ({ ...r, [g.productId]: value }));
    const rate = parseCost(value);
    if (rate === null || Number.isNaN(rate)) return;
    this.saved.set('');
    this.edits.update(e => {
      const next = { ...e };
      for (const r of g.rows) next[keyOf(r)] = String(Math.round(rate * measureOf(r.pack, g.unit!) * 100) / 100);
      return next;
    });
  }

  discard(): void {
    this.edits.set({});
    this.rates.set({});
  }

  save(): void {
    const list = this.changes();
    if (!list.length || this.invalid()) return;
    this.saving.set(true);
    this.error.set('');
    this.service.saveCosts(list).subscribe({
      next: n => {
        this.saving.set(false);
        this.rows.update(rows => rows.map(r => {
          const c = list.find(x => x.productId === r.productId && x.pack === r.pack);
          return c ? { ...r, cost: c.cost } : r;
        }));
        this.edits.set({});
        this.rates.set({});
        this.saved.set(`${n} cost price${n === 1 ? '' : 's'} saved. New sales use them from now on.`);
      },
      error: e => { this.saving.set(false); this.error.set(problem(e)); }
    });
  }
}
