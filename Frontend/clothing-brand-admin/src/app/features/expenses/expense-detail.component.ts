import { Component, computed, inject, input, linkedSignal, output, signal } from '@angular/core';
import { Observable } from 'rxjs';
import { DatePipe } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { RupeePipe } from '../../shared/shop/rupee.pipe';
import { ExpenseService } from '../../core/services/expense.service';
import { ExpenseDetail, PayMethod } from '../../core/models/expense.model';
import { EXPENSE_STATUS, METHODS, methodLabel, newKey, niceDay, parseAmount, problem, today } from './expense-shared';

/** One expense: what was bought, every payment made on it, paying what is left, and voiding. */
@Component({
  selector: 'app-expense-detail',
  imports: [FormsModule, RupeePipe, DatePipe],
  styleUrls: ['./expense-ui.scss'],
  styles: [`
    .head { display: flex; flex-wrap: wrap; align-items: baseline; gap: 6px 14px; margin-bottom: 14px;
      strong { font-size: 1.7rem; font-weight: 800; letter-spacing: -0.02em; font-variant-numeric: tabular-nums; } }
    .bar { height: 8px; border-radius: 99px; background: var(--adm-surface-3); overflow: hidden; margin: 6px 0 4px;
      span { display: block; height: 100%; background: linear-gradient(90deg, #3c9a52, #57b86c); border-radius: inherit; } }
    .remark { margin: 12px 0 0; padding: 10px 12px; border-left: 3px solid var(--adm-accent); background: var(--adm-surface-2); border-radius: 0 10px 10px 0; }
    .pays td { vertical-align: middle; }
    .void-row td { background: #fff7f8; }
    .panel { padding: 16px; border-radius: 16px; background: var(--adm-surface-2); border: 1px solid var(--adm-line); display: grid; gap: 12px; align-content: start; }
    .two { display: grid; grid-template-columns: 1fr 1fr; gap: 10px; }
    .layout { display: grid; gap: 1.1rem 1.5rem; align-items: start; grid-template-columns: minmax(0, 1fr);
      @media (min-width: 860px) { grid-template-columns: minmax(0, 1.5fr) minmax(280px, 1fr); } }
    .danger-zone { border-color: #f4c2ca; background: #fffafa; }
    @media (max-width: 560px) { .two { grid-template-columns: 1fr; } }
  `],
  template: `
    <div class="modal d-block" tabindex="-1" role="dialog" aria-modal="true" aria-label="Expense" style="background: rgb(36 10 22 / 0.5)">
      <div class="modal-dialog modal-dialog-centered adm-dialog" style="--w: 1120px">
        <div class="modal-content">
          <div class="modal-header">
            <h5 class="modal-title"><i class="bi bi-receipt me-2"></i>{{ e().category }}@if (e().supplier) { <span class="muted fw-semibold"> · {{ e().supplier }}</span> }</h5>
            <button type="button" class="btn-close" aria-label="Close" (click)="closed.emit()"></button>
          </div>

          <div class="modal-body">
            <div class="layout">
              <div>
                <div class="head">
                  <strong>{{ e().amount | rupee }}</strong>
                  <span class="tag {{ status().tone }}">{{ status().label }}</span>
                  @if (e().overdue) { <span class="tag late">Overdue</span> }
                </div>
                @if (e().status !== 'void') {
                  <div class="bar" role="progressbar" [attr.aria-valuenow]="paidPct()" aria-valuemin="0" aria-valuemax="100" aria-label="Paid so far"><span [style.width.%]="paidPct()"></span></div>
                  <p class="small-note mb-3">{{ e().paid | rupee }} paid · <span [class.owe]="e().due > 0">{{ e().due | rupee }} still owed</span></p>
                } @else {
                  <p class="alert-line mb-3"><i class="bi bi-slash-circle"></i>Voided{{ e().voidedBy ? ' by ' + e().voidedBy : '' }}: {{ e().voidReason }}</p>
                }

                <dl class="facts">
                  <div><dt>Date</dt><dd>{{ day(e().date) }}</dd></div>
                  <div><dt>Supplier</dt><dd>{{ e().supplier ?? 'None' }}</dd></div>
                  <div><dt>Bill no.</dt><dd>{{ e().reference ?? '—' }}</dd></div>
                  @if (e().dueDate) { <div><dt>Pay by</dt><dd [class.owe]="e().overdue">{{ day(e().dueDate) }}</dd></div> }
                  <div><dt>Added by</dt><dd>{{ e().createdBy ?? '—' }}</dd></div>
                </dl>
                @if (e().description) { <p class="remark">{{ e().description }}</p> }

                <h6 class="mt-4 mb-2 fw-bold">Payments</h6>
                @if (!e().payments.length) {
                  <p class="small-note">Nothing paid yet.</p>
                } @else {
                  <div class="table-responsive">
                    <table class="table table-sm align-middle mb-0 pays">
                      <thead><tr><th>Date</th><th>Paid by</th><th>Reference / note</th><th class="num">Amount</th><th></th></tr></thead>
                      <tbody>
                        @for (p of e().payments; track p.id) {
                          <tr [class.void]="!!p.voidedAt">
                            <td>{{ day(p.paidOn) }}</td>
                            <td>{{ methodName(p.method) }}<br><small class="muted">{{ p.by ?? '' }}</small></td>
                            <td>{{ p.transactionRef ?? '' }}@if (p.transactionRef && p.note) { · }{{ p.note ?? '' }}
                              @if (p.voidedAt) { <br><small class="text-danger">Voided: {{ p.voidReason }}</small> }</td>
                            <td class="num fw-bold">{{ p.amount | rupee }}</td>
                            <td class="text-end">
                              @if (!p.voidedAt && e().status !== 'void') {
                                <button type="button" class="btn btn-sm btn-link text-danger" (click)="startVoidPayment(p.id)">Void</button>
                              }
                            </td>
                          </tr>
                          @if (voidingPayment() === p.id) {
                            <tr class="void-row"><td colspan="5">
                              <div class="d-flex flex-wrap gap-2 align-items-center">
                                <input class="form-control form-control-sm" style="flex: 1 1 220px" maxlength="300" placeholder="Why is it wrong? e.g. Entered twice"
                                       [ngModel]="voidReason()" (ngModelChange)="voidReason.set($event)" aria-label="Reason for voiding the payment">
                                <button type="button" class="btn btn-sm btn-danger" [disabled]="voidReason().trim().length < 3 || busy()" (click)="voidPayment(p.id)">Void payment</button>
                                <button type="button" class="btn btn-sm btn-secondary" (click)="voidingPayment.set(null)">Keep it</button>
                              </div>
                            </td></tr>
                          }
                        }
                      </tbody>
                    </table>
                  </div>
                }
              </div>

              <div class="adm-stack">
                @if (e().status !== 'void' && e().due > 0) {
                  <form class="panel" (ngSubmit)="pay()" novalidate>
                    <span class="sec-label mb-0">Record a payment</span>
                    <div class="two">
                      <div><label class="form-label" for="pd-amt">Amount</label>
                        <input id="pd-amt" class="form-control" name="amount" inputmode="decimal" [ngModel]="payAmount()" (ngModelChange)="payAmount.set($event)"></div>
                      <div><label class="form-label" for="pd-on">Paid on</label>
                        <input id="pd-on" class="form-control" type="date" name="paidOn" [max]="todayDay" [ngModel]="paidOn()" (ngModelChange)="paidOn.set($event)"></div>
                    </div>
                    <div class="chips" role="radiogroup" aria-label="Paid by">
                      @for (m of methods; track m.code) {
                        <button type="button" role="radio" class="chip" [attr.aria-checked]="payMethod() === m.code" [class.on]="payMethod() === m.code" (click)="payMethod.set(m.code)">
                          <i class="bi bi-{{ m.icon }}"></i>{{ m.label }}</button>
                      }
                      @if (e().advanceAvailable > 0) {
                        <button type="button" role="radio" class="chip" [attr.aria-checked]="payMethod() === 'advance'" [class.on]="payMethod() === 'advance'" (click)="payMethod.set('advance')">
                          <i class="bi bi-piggy-bank"></i>From advance ({{ e().advanceAvailable | rupee }})</button>
                      }
                    </div>
                    @if (payMethod() !== 'advance') {
                      <div class="two">
                        <div><label class="form-label" for="pd-ref">{{ refLabel() }}</label>
                          <input id="pd-ref" class="form-control" name="ref" maxlength="60" placeholder="Optional" [ngModel]="payRef()" (ngModelChange)="payRef.set($event)"></div>
                        <div><label class="form-label" for="pd-note">Note</label>
                          <input id="pd-note" class="form-control" name="note" maxlength="200" placeholder="Optional" [ngModel]="payNote()" (ngModelChange)="payNote.set($event)"></div>
                      </div>
                    }
                    @if (payIssue() && payAmount()) { <p class="small-note mb-0"><i class="bi bi-info-circle me-1"></i>{{ payIssue() }}</p> }
                    <button type="submit" class="btn btn-primary" [disabled]="!!payIssue() || busy()"><i class="bi bi-cash-coin me-1"></i>Record payment</button>
                  </form>
                }

                @if (error()) { <p class="alert-line" role="alert"><i class="bi bi-exclamation-triangle"></i>{{ error() }}</p> }

                @if (e().status !== 'void') {
                  <div class="panel danger-zone">
                    <span class="sec-label mb-0">Entered by mistake?</span>
                    @if (!voidingExpense()) {
                      <p class="small-note mb-0">Voiding keeps it in the history, crossed out, and voids its payments. Money taken from an advance goes back to it.</p>
                      <button type="button" class="btn btn-outline-danger" (click)="voidingExpense.set(true); voidReason.set('')"><i class="bi bi-slash-circle me-1"></i>Void this expense</button>
                    } @else {
                      <input class="form-control" maxlength="300" placeholder="Why? e.g. Entered twice" [ngModel]="voidReason()" (ngModelChange)="voidReason.set($event)" aria-label="Reason for voiding the expense">
                      <div class="d-flex gap-2">
                        <button type="button" class="btn btn-danger" [disabled]="voidReason().trim().length < 3 || busy()" (click)="voidExpense()">Void expense</button>
                        <button type="button" class="btn btn-secondary" (click)="voidingExpense.set(false)">Keep it</button>
                      </div>
                    }
                  </div>
                }
              </div>
            </div>
          </div>

          <div class="modal-footer">
            <p class="status">Added {{ e().createdAt | date: 'd MMM y, h:mm a' }}</p>
            @if (e().status !== 'void') {
              <button type="button" class="btn btn-outline-primary" (click)="edit.emit()"><i class="bi bi-pencil me-1"></i>Edit details</button>
            }
            <button type="button" class="btn btn-secondary" (click)="closed.emit()">Close</button>
          </div>
        </div>
      </div>
    </div>
  `
})
export class ExpenseDetailComponent {
  private readonly service = inject(ExpenseService);

  readonly expense = input.required<ExpenseDetail>();
  /** The expense after a change, so the list can refresh. */
  readonly changed = output<ExpenseDetail>();
  readonly edit = output<void>();
  readonly closed = output<void>();

  readonly methods = METHODS;
  readonly todayDay = today();
  /** The expense as shown: what was passed in, then as it is after each change made here. */
  readonly e = linkedSignal(() => this.expense());

  readonly payAmount = linkedSignal(() => this.e().due > 0 ? String(this.e().due) : '');
  readonly paidOn = signal(this.todayDay);
  readonly payMethod = signal<PayMethod | 'advance'>('cash');
  readonly payRef = signal('');
  readonly payNote = signal('');
  readonly voidingPayment = signal<string | null>(null);
  readonly voidingExpense = signal(false);
  readonly voidReason = signal('');
  readonly busy = signal(false);
  readonly error = signal('');
  private payKey = newKey();

  readonly status = computed(() => EXPENSE_STATUS[this.e().status]);
  readonly paidPct = computed(() => Math.min(100, Math.round((this.e().paid / this.e().amount) * 100)));
  readonly refLabel = computed(() => METHODS.find(m => m.code === this.payMethod())?.refLabel ?? 'Reference');
  readonly payIssue = computed(() => {
    const amount = parseAmount(this.payAmount());
    if (amount === null || amount <= 0) return 'Enter the amount paid.';
    if (amount > this.e().due) return `That is more than the ${fmt(this.e().due)} still owed.`;
    if (this.payMethod() === 'advance' && amount > this.e().advanceAvailable) return `The advance held is only ${fmt(this.e().advanceAvailable)}.`;
    if (!this.paidOn() || this.paidOn() > this.todayDay) return 'Choose a payment date that is not in the future.';
    return '';
  });

  private show(expense: ExpenseDetail): void {
    this.e.set(expense);
    if (this.payMethod() === 'advance' && expense.advanceAvailable <= 0) this.payMethod.set('cash');
  }

  day = niceDay;
  methodName = methodLabel;

  pay(): void {
    if (this.payIssue() || this.busy()) return;
    this.run(this.service.pay(this.e().id, {
      amount: parseAmount(this.payAmount())!, method: this.payMethod(), paidOn: this.paidOn(),
      transactionRef: this.payMethod() === 'advance' ? null : this.payRef().trim() || null,
      note: this.payMethod() === 'advance' ? null : this.payNote().trim() || null, key: this.payKey
    }), () => {
      this.payKey = newKey();
      this.payRef.set('');
      this.payNote.set('');
    });
  }

  startVoidPayment(id: string): void {
    this.voidingPayment.set(id);
    this.voidReason.set('');
  }

  voidPayment(id: string): void {
    this.run(this.service.voidPayment(id, this.voidReason().trim()), () => this.voidingPayment.set(null));
  }

  voidExpense(): void {
    this.run(this.service.void(this.e().id, this.voidReason().trim()), () => this.voidingExpense.set(false));
  }

  /** Does the change, then shows the expense as it is now. */
  private run(request: Observable<unknown>, after: () => void): void {
    this.busy.set(true);
    this.error.set('');
    request.subscribe({
      next: () => this.service.get(this.e().id).subscribe({
        next: fresh => { after(); this.busy.set(false); this.show(fresh); this.changed.emit(fresh); },
        error: e => { this.busy.set(false); this.error.set(problem(e)); }
      }),
      error: e => { this.busy.set(false); this.error.set(problem(e)); }
    });
  }
}

function fmt(n: number): string {
  return new Intl.NumberFormat('en-IN', { style: 'currency', currency: 'INR', maximumFractionDigits: 2 }).format(n);
}
