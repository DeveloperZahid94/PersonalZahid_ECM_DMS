import { Component, computed, inject, input, output, signal, OnInit } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { RupeePipe } from '../../shared/shop/rupee.pipe';
import { ExpenseService } from '../../core/services/expense.service';
import { ExpenseCategory, ExpenseDetail, PayMethod, PaymentMode, Supplier } from '../../core/models/expense.model';
import { METHODS, categoryChoices, newKey, parseAmount, problem, today } from './expense-shared';

/** Add an expense (and how it was paid), or change one. Payments of an existing expense are made from its detail. */
@Component({
  selector: 'app-expense-form',
  imports: [FormsModule, RupeePipe],
  styleUrls: ['./expense-ui.scss'],
  styles: [`
    .amount-box { display: flex; align-items: center; gap: 8px; padding: 6px 14px; border-radius: 14px; border: 1px solid var(--adm-line-strong); background: var(--adm-surface);
      &:focus-within { border-color: var(--adm-accent); box-shadow: 0 0 0 4px rgba(var(--adm-accent-rgb), 0.12); }
      span { font-size: 1.4rem; font-weight: 800; color: var(--adm-muted); }
      input { flex: 1; min-width: 0; border: 0; outline: 0; background: transparent; font-size: 1.8rem; font-weight: 800; letter-spacing: -0.02em; font-variant-numeric: tabular-nums; }
    }
    .sup-row { display: flex; gap: 8px; select { flex: 1; min-width: 0; } }
    .sup-bal { display: flex; flex-wrap: wrap; gap: 6px; margin: 6px 0 0; }
    .new-sup { display: grid; grid-template-columns: 1.4fr 1fr auto; gap: 8px; margin-top: 8px; padding: 10px; border-radius: 12px; background: var(--adm-surface-2); border: 1px dashed var(--adm-line-strong); }
    .right { padding: 16px; border-radius: 16px; background: var(--adm-surface-2); border: 1px solid var(--adm-line); display: grid; gap: 14px; align-content: start; }
    .adv { display: flex; flex-wrap: wrap; align-items: center; gap: 8px 12px; padding: 10px 12px; border-radius: 12px; background: #eef7ee; border: 1px solid #cfe7d2;
      input[type=text] { width: 140px; } }
    .two { display: grid; grid-template-columns: 1fr 1fr; gap: 12px; }
    @media (max-width: 560px) { .two, .new-sup { grid-template-columns: 1fr; } }
  `],
  template: `
    <div class="modal d-block" tabindex="-1" role="dialog" aria-modal="true" [attr.aria-label]="editing() ? 'Edit expense' : 'Add expense'" style="background: rgb(36 10 22 / 0.5)">
      <div class="modal-dialog modal-dialog-centered adm-dialog" style="--w: 1080px">
        <form class="modal-content" (ngSubmit)="save()" novalidate>
          <div class="modal-header">
            <h5 class="modal-title"><i class="bi bi-wallet2 me-2"></i>{{ editing() ? 'Edit expense' : 'Add expense' }}</h5>
            <button type="button" class="btn-close" aria-label="Close" (click)="closed.emit()"></button>
          </div>

          <div class="modal-body">
            <div class="adm-cols">
              <!-- What was bought -->
              <div class="adm-stack">
                <label class="form-label mb-0">
                  <span class="sec-label">Amount spent</span>
                  <span class="amount-box"><span>₹</span>
                    <input name="amount" inputmode="decimal" autocomplete="off" placeholder="0" maxlength="16" aria-label="Amount spent"
                           [ngModel]="amount()" (ngModelChange)="amount.set($event)" autofocus>
                  </span>
                </label>

                <div>
                  <label class="form-label" for="xf-cat">Category</label>
                  <input id="xf-cat" class="form-control" name="category" list="xf-cats" maxlength="60" autocomplete="off" placeholder="e.g. Packaging"
                         [ngModel]="category()" (ngModelChange)="category.set($event)">
                  <datalist id="xf-cats">@for (c of choices(); track c) { <option [value]="c"></option> }</datalist>
                  <div class="chips mt-2" role="group" aria-label="Common categories">
                    @for (c of quickChoices(); track c) {
                      <button type="button" class="chip" [class.on]="category().trim().toLowerCase() === c.toLowerCase()" (click)="category.set(c)">{{ c }}</button>
                    }
                  </div>
                </div>

                <div class="two">
                  <div><label class="form-label" for="xf-date">Date</label>
                    <input id="xf-date" class="form-control" type="date" name="date" [max]="todayDay" [ngModel]="date()" (ngModelChange)="date.set($event)"></div>
                  <div><label class="form-label" for="xf-ref">Bill / invoice no. <small class="muted">(optional)</small></label>
                    <input id="xf-ref" class="form-control" name="reference" maxlength="60" [ngModel]="reference()" (ngModelChange)="reference.set($event)"></div>
                </div>

                <div>
                  <label class="form-label" for="xf-sup">Supplier <small class="muted">{{ supplierNeeded() ? '(needed: you owe them)' : '(optional)' }}</small></label>
                  <div class="sup-row">
                    <select id="xf-sup" class="form-select" name="supplier" [ngModel]="supplierId()" (ngModelChange)="pickSupplier($event)"
                            [disabled]="supplierLocked()">
                      <option value="">No supplier (shop, market…)</option>
                      @for (s of activeSuppliers(); track s.id) { <option [value]="s.id">{{ s.name }}</option> }
                    </select>
                    @if (!editing()) {
                      <button type="button" class="btn btn-outline-secondary" (click)="addingSupplier.set(!addingSupplier())" [attr.aria-expanded]="addingSupplier()">
                        <i class="bi bi-plus-lg"></i> New</button>
                    }
                  </div>
                  @if (supplierLocked()) { <p class="small-note mt-1 mb-0">Its payments belong to this supplier. Void them to change it.</p> }
                  @if (supplier(); as s) {
                    <p class="sup-bal">
                      @if (s.owed > 0) { <span class="tag warn">You owe {{ s.owed | rupee }}</span> }
                      @if (s.advance > 0) { <span class="tag ok">Advance held {{ s.advance | rupee }}</span> }
                      @if (!s.owed && !s.advance) { <span class="small-note">Nothing owed, no advance.</span> }
                    </p>
                  }
                  @if (addingSupplier()) {
                    <div class="new-sup">
                      <input class="form-control" name="newSupName" maxlength="120" placeholder="Supplier name" aria-label="New supplier name"
                             [ngModel]="newSupplierName()" (ngModelChange)="newSupplierName.set($event)">
                      <input class="form-control" name="newSupPhone" maxlength="30" inputmode="tel" placeholder="Phone (optional)" aria-label="New supplier phone"
                             [ngModel]="newSupplierPhone()" (ngModelChange)="newSupplierPhone.set($event)">
                      <button type="button" class="btn btn-primary" (click)="addSupplier()" [disabled]="!newSupplierName().trim() || addingBusy()">Add</button>
                    </div>
                  }
                </div>

                <div>
                  <label class="form-label" for="xf-note">Remarks <small class="muted">(optional)</small></label>
                  <input id="xf-note" class="form-control" name="description" maxlength="300" placeholder="What was it for?"
                         [ngModel]="description()" (ngModelChange)="description.set($event)">
                </div>
              </div>

              <!-- How it was paid -->
              <div class="right">
                @if (!editing()) {
                  <div>
                    <span class="sec-label">How was it paid?</span>
                    <div class="seg" role="radiogroup" aria-label="How was it paid">
                      @for (m of modes; track m.code) {
                        <button type="button" role="radio" [attr.aria-checked]="mode() === m.code" [class.on]="mode() === m.code" (click)="mode.set(m.code)">
                          <i class="bi bi-{{ m.icon }}"></i>{{ m.label }}</button>
                      }
                    </div>
                  </div>

                  @if (advanceHeld() > 0) {
                    <div class="adv">
                      <label class="form-check mb-0"><input class="form-check-input" type="checkbox" name="useAdv" [ngModel]="useAdvance()" (ngModelChange)="toggleAdvance($event)">
                        Use advance <small class="muted">({{ advanceHeld() | rupee }} held)</small></label>
                      @if (useAdvance()) {
                        <input type="text" class="form-control form-control-sm" name="advAmt" inputmode="decimal" aria-label="Advance to use"
                               [ngModel]="advanceAmount()" (ngModelChange)="advanceAmount.set($event)">
                      }
                    </div>
                  }

                  @if (mode() === 'part') {
                    <div><label class="form-label" for="xf-paid">Paid now</label>
                      <input id="xf-paid" class="form-control" name="paidNow" inputmode="decimal" placeholder="0" [ngModel]="paidNow()" (ngModelChange)="paidNow.set($event)"></div>
                  }

                  @if (paidNum() > 0) {
                    <div>
                      <span class="sec-label">Paid by</span>
                      <div class="chips" role="radiogroup" aria-label="Paid by">
                        @for (m of methods; track m.code) {
                          <button type="button" role="radio" class="chip" [attr.aria-checked]="method() === m.code" [class.on]="method() === m.code" (click)="method.set(m.code)">
                            <i class="bi bi-{{ m.icon }}"></i>{{ m.label }}</button>
                        }
                      </div>
                    </div>
                    @if (method() && method() !== 'cash') {
                      <div><label class="form-label" for="xf-txn">{{ refLabel() }} <small class="muted">(optional)</small></label>
                        <input id="xf-txn" class="form-control" name="txn" maxlength="60" [ngModel]="transactionRef()" (ngModelChange)="transactionRef.set($event)"></div>
                    }
                  }

                  @if (owedNum() > 0) {
                    <div><label class="form-label" for="xf-due">Pay by <small class="muted">(optional)</small></label>
                      <input id="xf-due" class="form-control" type="date" name="due" [min]="date()" [ngModel]="dueDate()" (ngModelChange)="dueDate.set($event)"></div>
                  }

                  <dl class="sum" aria-live="polite">
                    @if (advanceNum() > 0) { <div><dt>From advance</dt><dd>{{ advanceNum() | rupee }}</dd></div> }
                    <div><dt>Paid now</dt><dd>{{ paidNum() | rupee }}</dd></div>
                    <div class="owed" [class.zero]="owedNum() <= 0"><dt>{{ supplier() ? 'Owed to ' + supplier()!.name : 'Still owed' }}</dt>
                      <dd>{{ (owedNum() > 0 ? owedNum() : 0) | rupee }}</dd></div>
                  </dl>
                } @else {
                  <dl class="sum">
                    <div><dt>Paid so far</dt><dd>{{ expense()!.paid | rupee }}</dd></div>
                    <div class="owed" [class.zero]="editOwed() <= 0"><dt>Still owed</dt><dd>{{ (editOwed() > 0 ? editOwed() : 0) | rupee }}</dd></div>
                  </dl>
                  @if (editOwed() > 0) {
                    <div><label class="form-label" for="xf-due2">Pay by <small class="muted">(optional)</small></label>
                      <input id="xf-due2" class="form-control" type="date" name="due" [min]="date()" [ngModel]="dueDate()" (ngModelChange)="dueDate.set($event)"></div>
                  }
                  <p class="small-note mb-0"><i class="bi bi-info-circle me-1"></i>Payments are recorded or voided from the expense itself, so their history stays.</p>
                }
              </div>
            </div>
          </div>

          <div class="modal-footer">
            <p class="status" role="status" [class.err]="!!error()">
              @if (error()) { <i class="bi bi-exclamation-triangle"></i>{{ error() }} }
              @else if (issue() && amount()) { <i class="bi bi-info-circle"></i>{{ issue() }} }
              @else if (amountNum()) { <i class="bi bi-check-circle"></i>Ready to save }
            </p>
            <button type="button" class="btn btn-secondary" (click)="closed.emit()">Cancel</button>
            <button type="submit" class="btn btn-primary" [disabled]="!!issue() || saving()">
              <i class="bi bi-check2 me-1"></i>{{ saving() ? 'Saving…' : editing() ? 'Save changes' : 'Save expense' }}</button>
          </div>
        </form>
      </div>
    </div>
  `
})
export class ExpenseFormComponent implements OnInit {
  private readonly service = inject(ExpenseService);

  readonly expense = input<ExpenseDetail | null>(null);
  readonly suppliers = input<Supplier[]>([]);
  readonly categories = input<ExpenseCategory[]>([]);
  readonly saved = output<ExpenseDetail>();
  readonly closed = output<void>();
  readonly supplierAdded = output<Supplier>();

  readonly methods = METHODS;
  readonly modes: { code: PaymentMode; label: string; icon: string }[] = [
    { code: 'full', label: 'Paid in full', icon: 'check-circle' },
    { code: 'part', label: 'Part paid', icon: 'pie-chart' },
    { code: 'credit', label: 'On credit', icon: 'hourglass-split' },
  ];
  readonly todayDay = today();
  private readonly key = newKey();

  readonly amount = signal('');
  readonly category = signal('');
  readonly date = signal(this.todayDay);
  readonly reference = signal('');
  readonly supplierId = signal('');
  readonly description = signal('');
  readonly dueDate = signal('');
  readonly mode = signal<PaymentMode>('full');
  readonly paidNow = signal('');
  readonly method = signal<PayMethod | null>('cash');
  readonly transactionRef = signal('');
  readonly useAdvance = signal(false);
  readonly advanceAmount = signal('');
  readonly addingSupplier = signal(false);
  readonly newSupplierName = signal('');
  readonly newSupplierPhone = signal('');
  readonly addingBusy = signal(false);
  readonly saving = signal(false);
  readonly error = signal('');
  private readonly localSuppliers = signal<Supplier[]>([]);

  readonly editing = computed(() => !!this.expense());
  readonly allSuppliers = computed(() => [...this.suppliers(), ...this.localSuppliers().filter(l => !this.suppliers().some(s => s.id === l.id))]);
  readonly activeSuppliers = computed(() => this.allSuppliers().filter(s => !s.archived || s.id === this.supplierId()));
  readonly supplier = computed(() => this.allSuppliers().find(s => s.id === this.supplierId()) ?? null);
  readonly choices = computed(() => categoryChoices(this.categories()));
  readonly quickChoices = computed(() => this.choices().slice(0, 8));
  readonly refLabel = computed(() => METHODS.find(m => m.code === this.method())?.refLabel ?? 'Reference');
  readonly supplierLocked = computed(() => this.editing() && this.expense()!.payments.some(p => !p.voidedAt) && !!this.expense()!.supplierId);

  readonly amountNum = computed(() => parseAmount(this.amount()) ?? 0);
  readonly advanceHeld = computed(() => this.supplier()?.advance ?? 0);
  readonly advanceNum = computed(() => this.useAdvance() ? (parseAmount(this.advanceAmount()) ?? 0) : 0);
  readonly paidNum = computed(() => {
    const left = Math.max(this.amountNum() - this.advanceNum(), 0);
    switch (this.mode()) {
      case 'full': return left;
      case 'credit': return 0;
      default: return parseAmount(this.paidNow()) ?? 0;
    }
  });
  readonly owedNum = computed(() => round(this.amountNum() - this.advanceNum() - this.paidNum()));
  readonly editOwed = computed(() => round(this.amountNum() - (this.expense()?.paid ?? 0)));
  readonly supplierNeeded = computed(() => this.editing() ? this.editOwed() > 0 : this.owedNum() > 0);

  /** What still stops the form from being saved, in words. */
  readonly issue = computed(() => {
    const amount = parseAmount(this.amount());
    if (amount === null || amount <= 0) return 'Enter the amount spent, like 1250 or 1250.50.';
    if (!this.category().trim()) return 'Choose or type a category.';
    if (!this.date() || this.date() > this.todayDay) return 'Choose a date that is not in the future.';
    if (this.editing()) {
      if (amount < this.expense()!.paid) return `The amount cannot be less than the ${fmt(this.expense()!.paid)} already paid.`;
      if (this.editOwed() > 0 && !this.supplierId()) return 'Choose the supplier you owe the rest to.';
      return '';
    }
    if (this.useAdvance()) {
      const adv = parseAmount(this.advanceAmount());
      if (adv === null || adv <= 0) return 'Enter how much of the advance to use.';
      if (adv > this.advanceHeld()) return `The supplier's advance is only ${fmt(this.advanceHeld())}.`;
      if (adv > amount) return 'The advance used cannot be more than the amount.';
    }
    if (this.mode() === 'part') {
      const paid = parseAmount(this.paidNow());
      const left = round(amount - this.advanceNum());
      if (paid === null || paid <= 0 || paid >= left) return `For part paid, enter an amount above zero and below ${fmt(left)}.`;
    }
    if (this.paidNum() > 0 && !this.method()) return 'Choose how it was paid.';
    if (this.owedNum() > 0 && !this.supplierId()) return 'Choose the supplier you owe the rest to, or add one.';
    if (this.dueDate() && this.dueDate() < this.date()) return 'The pay-by date cannot be before the expense date.';
    return '';
  });

  ngOnInit(): void {
    const e = this.expense();
    if (e) {
      this.amount.set(String(e.amount));
      this.category.set(e.category);
      this.date.set(e.date);
      this.reference.set(e.reference ?? '');
      this.supplierId.set(e.supplierId ?? '');
      this.description.set(e.description ?? '');
      this.dueDate.set(e.dueDate ?? '');
    }
  }

  pickSupplier(id: string): void {
    this.supplierId.set(id);
    this.useAdvance.set(false);
  }

  toggleAdvance(on: boolean): void {
    this.useAdvance.set(on);
    if (on && !this.advanceAmount()) {
      this.advanceAmount.set(String(Math.min(this.advanceHeld(), this.amountNum() || this.advanceHeld())));
    }
  }

  addSupplier(): void {
    this.addingBusy.set(true);
    this.error.set('');
    this.service.saveSupplier(null, {
      name: this.newSupplierName().trim(), phone: this.newSupplierPhone().trim() || null,
      email: null, gstin: null, address: null, note: null, version: 0
    }).subscribe({
      next: s => {
        this.localSuppliers.update(list => [...list, s]);
        this.supplierId.set(s.id);
        this.addingSupplier.set(false);
        this.newSupplierName.set('');
        this.newSupplierPhone.set('');
        this.addingBusy.set(false);
        this.supplierAdded.emit(s);
      },
      error: e => { this.error.set(problem(e)); this.addingBusy.set(false); }
    });
  }

  save(): void {
    if (this.issue() || this.saving()) return;
    this.saving.set(true);
    this.error.set('');
    const base = {
      date: this.date(), category: this.category().trim(), supplierId: this.supplierId() || null,
      amount: this.amountNum(), description: this.description().trim() || null, reference: this.reference().trim() || null,
    };
    const request = this.editing()
      ? this.service.update(this.expense()!.id, {
          ...base, dueDate: this.editOwed() > 0 ? this.dueDate() || null : null, version: this.expense()!.version
        })
      : this.service.create({
          ...base, dueDate: this.owedNum() > 0 ? this.dueDate() || null : null,
          payment: this.mode(), paidNow: this.mode() === 'part' ? this.paidNum() : 0,
          method: this.paidNum() > 0 ? this.method() : null,
          transactionRef: this.paidNum() > 0 && this.method() !== 'cash' ? this.transactionRef().trim() || null : null,
          useAdvance: this.advanceNum(), key: this.key
        });
    request.subscribe({
      next: e => { this.saving.set(false); this.saved.emit(e); },
      error: e => { this.saving.set(false); this.error.set(problem(e)); }
    });
  }
}

function round(n: number): number {
  return Math.round(n * 100) / 100;
}

function fmt(n: number): string {
  return new Intl.NumberFormat('en-IN', { style: 'currency', currency: 'INR', maximumFractionDigits: 2 }).format(n);
}
