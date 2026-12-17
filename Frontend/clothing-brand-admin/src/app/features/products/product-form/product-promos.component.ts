import { DatePipe } from '@angular/common';
import { Component, OnInit, inject, input, signal } from '@angular/core';
import { FormBuilder, ReactiveFormsModule, Validators } from '@angular/forms';
import { MatDialog } from '@angular/material/dialog';
import { PromoCode, PromoCodeSave } from '../../../core/models';
import { PromoCodeService } from '../../../core/services/promo-code.service';
import { ThemeService } from '../../../core/services/theme.service';
import { ConfirmDialogComponent } from '../../../shared/components/confirm-dialog/confirm-dialog.component';
import { RupeePipe } from '../../../shared/shop/rupee.pipe';

/** Promo codes of one saved product. They save on their own, apart from the product form. */
@Component({
  selector: 'app-product-promos',
  imports: [DatePipe, ReactiveFormsModule, RupeePipe],
  template: `
    @if (!theme.theme()?.enablePromoCodes) {
      <p class="off"><i class="bi bi-info-circle" aria-hidden="true"></i> Promo codes are switched off for the whole shop, so customers cannot use these yet. A super admin can turn them on under Payment Gateways.</p>
    }
    @if (loading()) { <p class="quiet"><span class="spinner-border spinner-border-sm"></span> Loading codes</p> }
    @else {
      @for (c of codes(); track c.id) {
        <div class="code">
          <div><strong>{{ c.code }}</strong>
            <small>{{ c.discountType === 'percent' ? c.discountValue + '%' : (c.discountValue | rupee) }} off@if (c.startDate) {, from {{ c.startDate | date: 'd MMM y' }}}@if (c.endDate) {, until {{ c.endDate | date: 'd MMM y' }}}</small></div>
          @if (!c.isActive) { <span class="badge bg-secondary">Off</span> }
          <button type="button" class="icon" (click)="open(c)" [attr.aria-label]="'Edit ' + c.code"><i class="bi bi-pencil" aria-hidden="true"></i></button>
          <button type="button" class="icon" (click)="remove(c)" [attr.aria-label]="'Delete ' + c.code"><i class="bi bi-trash3" aria-hidden="true"></i></button>
        </div>
      } @empty { @if (!editing()) { <p class="quiet">No codes for this product yet.</p> } }
    }

    @if (editing()) {
      <form [formGroup]="form" (ngSubmit)="save()">
        <label>Code<input class="form-control up" formControlName="code" placeholder="EID10" maxlength="64" autocomplete="off"></label>
        <label>Discount
          <span class="pair"><input type="number" class="form-control" formControlName="discountValue" min="0.01" step="0.01" inputmode="decimal"><select class="form-select" formControlName="discountType" aria-label="Kind of discount"><option value="percent">% off</option><option value="amount">₹ off</option></select></span>
        </label>
        <label>Starts <em>optional</em><input type="date" class="form-control" formControlName="startDate"></label>
        <label>Ends <em>optional</em><input type="date" class="form-control" formControlName="endDate"></label>
        <div class="foot">
          <label class="form-check form-switch"><input type="checkbox" class="form-check-input" formControlName="isActive"> Customers can use it</label>
          <button type="button" class="btn btn-outline-secondary btn-sm" (click)="editing.set(null)">Cancel</button>
          <button type="submit" class="btn btn-primary btn-sm" [disabled]="form.invalid || saving()">@if (saving()) { <span class="spinner-border spinner-border-sm"></span> } {{ current ? 'Save code' : 'Add code' }}</button>
        </div>
        @if (problem()) { <p class="err" role="alert">{{ problem() }}</p> }
      </form>
    } @else { <button type="button" class="btn btn-outline-primary btn-sm" (click)="open()"><i class="bi bi-plus-lg" aria-hidden="true"></i> Add a code</button> }
  `,
  styles: `
    :host { display: grid; gap: 0.75rem; justify-items: start; > * { width: 100%; } > .btn { width: auto; } }
    p { margin: 0; } .quiet { color: var(--adm-muted); } .err { grid-column: 1 / -1; color: #b3261e; font-weight: 600; font-size: 0.88rem; }
    .off { padding: 0.75rem 1rem; border-radius: 12px; background: #fdf4e0; color: #6e4703; font-size: 0.9rem; }
    .code { display: flex; align-items: center; gap: 0.6rem; padding: 0.6rem 0.6rem 0.6rem 1rem; border-radius: 13px; background: var(--adm-surface-2); border: 1px solid var(--adm-line); > div { flex: 1; min-width: 0; } strong, small { display: block; overflow-wrap: anywhere; } small { color: var(--adm-muted); } }
    .icon { width: 38px; height: 38px; border: 0; border-radius: 10px; background: none; color: var(--adm-ink-2); &:hover { background: var(--adm-surface-3); color: var(--adm-accent); } }
    form { display: grid; gap: 0.9rem; padding: 1rem; border-radius: 15px; background: var(--adm-surface-2); border: 1px solid var(--adm-line); @media (min-width: 560px) { grid-template-columns: 1fr 1fr; } }
    form > label { display: grid; gap: 0.35rem; font-size: 0.88rem; font-weight: 700; color: var(--adm-ink-2); }
    em { font-style: normal; font-weight: 500; color: var(--adm-muted); } form > label:has(em) { grid-template-columns: auto 1fr; input { grid-column: 1 / -1; } }
    .form-control, .form-select { min-height: 44px; } .up { text-transform: uppercase; &::placeholder { text-transform: none; } }
    .pair { display: grid; grid-template-columns: 1fr 104px; gap: 0.5rem; }
    .foot { grid-column: 1 / -1; display: flex; flex-wrap: wrap; align-items: center; gap: 0.6rem; label { flex: 1 1 180px; margin: 0; } }
  `,
})
export class ProductPromosComponent implements OnInit {
  readonly productId = input.required<string>();
  protected readonly theme = inject(ThemeService);
  protected readonly codes = signal<PromoCode[]>([]);
  protected readonly loading = signal(true);
  protected readonly saving = signal(false);
  protected readonly problem = signal('');
  /** 'new', the code being edited, or null while the small form is closed. */
  protected readonly editing = signal<PromoCode | 'new' | null>(null);
  protected get current(): PromoCode | null { const e = this.editing(); return e === 'new' ? null : e; }

  private readonly api = inject(PromoCodeService);
  private readonly dialog = inject(MatDialog);
  protected readonly form = inject(FormBuilder).nonNullable.group({
    code: ['', [Validators.required, Validators.maxLength(64)]],
    discountType: ['percent' as PromoCodeSave['discountType'], Validators.required],
    discountValue: [10, [Validators.required, Validators.min(0.01)]],
    isActive: [true],
    startDate: [''],
    endDate: [''],
  });

  ngOnInit(): void { this.load(); }

  private load(): void {
    this.api.listForProduct(this.productId()).subscribe({
      next: (r) => { this.codes.set(r.data ?? []); this.loading.set(false); },
      error: () => this.loading.set(false),
    });
  }

  protected open(c?: PromoCode): void {
    this.problem.set('');
    this.form.reset(c && { code: c.code, discountType: c.discountType, discountValue: c.discountValue, isActive: c.isActive, startDate: c.startDate?.slice(0, 10) ?? '', endDate: c.endDate?.slice(0, 10) ?? '' });
    this.editing.set(c ?? 'new');
  }

  protected save(): void {
    if (this.form.invalid) return;
    const v = this.form.getRawValue();
    const day = (s: string) => (s ? new Date(s).toISOString() : null);
    const body: PromoCodeSave = { ...v, code: v.code.trim().toUpperCase(), productId: this.productId(), startDate: day(v.startDate), endDate: day(v.endDate) };
    this.saving.set(true);
    this.problem.set('');
    const call = this.current ? this.api.update(this.current.id, body) : this.api.create(body);
    call.subscribe({
      next: (r) => {
        this.saving.set(false);
        if (!r.success) return this.problem.set(r.message || 'The code was not saved.');
        this.editing.set(null);
        this.load();
      },
      error: (e) => { this.saving.set(false); this.problem.set(e?.error?.message || 'The code was not saved. Please try again.'); },
    });
  }

  protected remove(c: PromoCode): void {
    this.dialog.open(ConfirmDialogComponent, { data: { title: `Delete ${c.code}?`, message: 'Customers can no longer use this code.', confirmText: 'Delete', confirmColor: 'warn' } })
      .afterClosed().subscribe((yes) => {
        if (!yes) return;
        this.api.delete(c.id).subscribe({
          next: (r) => (r.success ? this.load() : this.problem.set(r.message || 'The code was not deleted.')),
          error: () => this.problem.set('The code was not deleted. Please try again.'),
        });
      });
  }
}
