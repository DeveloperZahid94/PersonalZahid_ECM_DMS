import { Component, computed, effect, inject, input, output, signal, untracked } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { RupeePipe } from '../../shared/shop/rupee.pipe';
import { ExpenseService } from '../../core/services/expense.service';
import { PayMethod, Supplier, SupplierLedger } from '../../core/models/expense.model';
import { METHODS, methodLabel, newKey, niceDay, parseAmount, problem, today } from './expense-shared';

/** Suppliers with what is owed to each and the advance each holds; a supplier's statement; giving advances. */
@Component({
  selector: 'app-suppliers',
  imports: [FormsModule, RupeePipe],
  styleUrls: ['./expense-ui.scss'],
  styles: [`
    .toolbar { display: flex; flex-wrap: wrap; gap: 10px; align-items: center; margin-bottom: 14px;
      .search { flex: 1 1 260px; max-width: 420px; } }
    .who strong { display: block; } .who small { color: var(--adm-muted); }
    .panel { padding: 16px; border-radius: 16px; background: var(--adm-surface-2); border: 1px solid var(--adm-line); display: grid; gap: 12px; align-content: start; }
    .balances { display: grid; grid-template-columns: 1fr 1fr; gap: 10px;
      div { padding: 12px; border-radius: 12px; background: var(--adm-surface); border: 1px solid var(--adm-line); }
      span { display: block; font-size: 0.76rem; font-weight: 700; text-transform: uppercase; color: var(--adm-muted); }
      strong { font-size: 1.3rem; font-variant-numeric: tabular-nums; } }
    .two { display: grid; grid-template-columns: 1fr 1fr; gap: 10px; }
    .entry-type { font-size: 0.78rem; font-weight: 700; }
    .t-bill { color: #a4461d; } .t-payment { color: #1f6b33; } .t-advance { color: #23558f; } .t-from_advance { color: #6a3d9a; }
    .layout { display: grid; gap: 1.1rem 1.5rem; align-items: start; grid-template-columns: minmax(0, 1fr);
      @media (min-width: 860px) { grid-template-columns: minmax(280px, 1fr) minmax(0, 1.7fr); } }
    .scroll { max-height: 46vh; overflow: auto; }
    @media (max-width: 560px) { .two { grid-template-columns: 1fr; } }
  `],
  template: `
    <div class="tiles">
      <div class="tile warn" [class.zero]="!totals().owed"><span>You owe suppliers</span><strong>{{ totals().owed | rupee }}</strong>
        <small>{{ totals().owing }} supplier{{ totals().owing === 1 ? '' : 's' }} · {{ totals().bills }} open bill{{ totals().bills === 1 ? '' : 's' }}</small></div>
      <div class="tile ok" [class.zero]="!totals().advance"><span>Advance they hold</span><strong>{{ totals().advance | rupee }}</strong>
        <small>paid ahead, used against their next bills</small></div>
      <div class="tile"><span>Suppliers</span><strong>{{ totals().count }}</strong><small>{{ archived() ? 'including archived' : 'active' }}</small></div>
    </div>

    <div class="toolbar">
      <input class="form-control search" type="search" placeholder="Search name, phone or GSTIN…" maxlength="60" aria-label="Search suppliers"
             [ngModel]="q()" (ngModelChange)="q.set($event)">
      <label class="form-check mb-0"><input class="form-check-input" type="checkbox" [ngModel]="archived()" (ngModelChange)="archived.set($event); load()"> Show archived</label>
      <button type="button" class="btn btn-primary ms-auto" (click)="openForm(null)"><i class="bi bi-plus-lg me-1"></i>Add supplier</button>
    </div>

    @if (error()) { <p class="alert-line mb-3" role="alert"><i class="bi bi-exclamation-triangle"></i>{{ error() }}</p> }

    <div class="card border-0 shadow-sm">
      @if (loading() && !suppliers().length) {
        <div class="empty"><span class="spinner-border text-secondary"></span></div>
      } @else if (!shown().length) {
        <div class="empty"><i class="bi bi-shop"></i>
          <strong>{{ q() ? 'No supplier matches' : 'No suppliers yet' }}</strong>
          <p>{{ q() ? 'Try another name.' : 'Add the people and shops you buy from, to track what you owe them.' }}</p>
          @if (!q()) { <button type="button" class="btn btn-primary" (click)="openForm(null)"><i class="bi bi-plus-lg me-1"></i>Add the first supplier</button> }
        </div>
      } @else {
        <div class="table-responsive">
          <table class="table table-hover align-middle mb-0">
            <thead><tr><th>Supplier</th><th class="num">Bought</th><th class="num">You owe</th><th class="num">Advance held</th><th class="num">Open bills</th><th>Last activity</th></tr></thead>
            <tbody>
              @for (s of shown(); track s.id) {
                <tr class="clickable" tabindex="0" (click)="openLedger(s.id)" (keydown.enter)="openLedger(s.id)" [attr.aria-label]="'Open ' + s.name">
                  <td class="who"><strong>{{ s.name }} @if (s.archived) { <span class="tag bad">Archived</span> }</strong>
                    <small>{{ s.phone ?? '' }}@if (s.phone && s.gstin) { · }@if (s.gstin) { GSTIN {{ s.gstin }} }</small></td>
                  <td class="num">{{ s.bought | rupee }}</td>
                  <td class="num" [class.owe]="s.owed > 0">{{ s.owed | rupee }}</td>
                  <td class="num">{{ s.advance | rupee }}</td>
                  <td class="num">{{ s.openBills }}</td>
                  <td>{{ day(s.lastActivity) || '—' }}</td>
                </tr>
              }
            </tbody>
          </table>
        </div>
      }
    </div>

    <!-- Add / edit supplier -->
    @if (formOpen()) {
      <div class="modal d-block" tabindex="-1" role="dialog" aria-modal="true" aria-label="Supplier" style="background: rgb(36 10 22 / 0.5)">
        <div class="modal-dialog modal-dialog-centered adm-dialog" style="--w: 860px">
          <form class="modal-content" (ngSubmit)="saveSupplier()" novalidate>
            <div class="modal-header">
              <h5 class="modal-title"><i class="bi bi-shop me-2"></i>{{ editingId() ? 'Edit supplier' : 'Add supplier' }}</h5>
              <button type="button" class="btn-close" aria-label="Close" (click)="formOpen.set(false)"></button>
            </div>
            <div class="modal-body">
              <div class="adm-cols">
                <div><label class="form-label" for="sf-name">Name</label>
                  <input id="sf-name" class="form-control" name="name" maxlength="120" [ngModel]="f.name" (ngModelChange)="f.name = $event" autofocus></div>
                <div><label class="form-label" for="sf-phone">Phone <small class="muted">(optional)</small></label>
                  <input id="sf-phone" class="form-control" name="phone" maxlength="30" inputmode="tel" [ngModel]="f.phone" (ngModelChange)="f.phone = $event"></div>
                <div><label class="form-label" for="sf-email">Email <small class="muted">(optional)</small></label>
                  <input id="sf-email" class="form-control" name="email" type="email" maxlength="150" [ngModel]="f.email" (ngModelChange)="f.email = $event"></div>
                <div><label class="form-label" for="sf-gst">GSTIN <small class="muted">(optional)</small></label>
                  <input id="sf-gst" class="form-control text-uppercase" name="gstin" maxlength="15" placeholder="01ABCDE1234F1Z5" [ngModel]="f.gstin" (ngModelChange)="f.gstin = $event"></div>
                <div><label class="form-label" for="sf-addr">Address <small class="muted">(optional)</small></label>
                  <input id="sf-addr" class="form-control" name="address" maxlength="300" [ngModel]="f.address" (ngModelChange)="f.address = $event"></div>
                <div><label class="form-label" for="sf-note">Note <small class="muted">(optional)</small></label>
                  <input id="sf-note" class="form-control" name="note" maxlength="300" placeholder="e.g. Gives 30 days credit" [ngModel]="f.note" (ngModelChange)="f.note = $event"></div>
              </div>
            </div>
            <div class="modal-footer">
              <p class="status" [class.err]="!!formError()">@if (formError()) { <i class="bi bi-exclamation-triangle"></i>{{ formError() }} }</p>
              <button type="button" class="btn btn-secondary" (click)="formOpen.set(false)">Cancel</button>
              <button type="submit" class="btn btn-primary" [disabled]="!f.name.trim() || busy()">{{ busy() ? 'Saving…' : 'Save supplier' }}</button>
            </div>
          </form>
        </div>
      </div>
    }

    <!-- Statement -->
    @if (ledger(); as l) {
      <div class="modal d-block" tabindex="-1" role="dialog" aria-modal="true" [attr.aria-label]="l.name" style="background: rgb(36 10 22 / 0.5)">
        <div class="modal-dialog modal-dialog-centered adm-dialog" style="--w: 1180px">
          <div class="modal-content">
            <div class="modal-header">
              <h5 class="modal-title"><i class="bi bi-shop me-2"></i>{{ l.name }} @if (l.archived) { <span class="tag bad">Archived</span> }</h5>
              <button type="button" class="btn-close" aria-label="Close" (click)="ledger.set(null)"></button>
            </div>
            <div class="modal-body">
              <div class="layout">
                <div class="adm-stack">
                  <div class="balances">
                    <div><span>You owe</span><strong [class.owe]="l.owed > 0">{{ l.owed | rupee }}</strong></div>
                    <div><span>Advance held</span><strong>{{ l.advance | rupee }}</strong></div>
                  </div>
                  <dl class="facts">
                    <div><dt>Phone</dt><dd>{{ l.phone ?? '—' }}</dd></div>
                    <div><dt>Email</dt><dd>{{ l.email ?? '—' }}</dd></div>
                    <div><dt>GSTIN</dt><dd>{{ l.gstin ?? '—' }}</dd></div>
                    @if (l.address) { <div><dt>Address</dt><dd>{{ l.address }}</dd></div> }
                    @if (l.note) { <div><dt>Note</dt><dd>{{ l.note }}</dd></div> }
                  </dl>

                  @if (!l.archived) {
                    <form class="panel" (ngSubmit)="giveAdvance()" novalidate>
                      <span class="sec-label mb-0">Pay an advance</span>
                      <p class="small-note mb-0">Money paid ahead of a bill. It is used up when you pay their next bills "from advance".</p>
                      <div class="two">
                        <div><label class="form-label" for="ad-amt">Amount</label>
                          <input id="ad-amt" class="form-control" name="amount" inputmode="decimal" [ngModel]="advAmount()" (ngModelChange)="advAmount.set($event)"></div>
                        <div><label class="form-label" for="ad-on">Paid on</label>
                          <input id="ad-on" class="form-control" type="date" name="paidOn" [max]="todayDay" [ngModel]="advOn()" (ngModelChange)="advOn.set($event)"></div>
                      </div>
                      <div class="chips" role="radiogroup" aria-label="Paid by">
                        @for (m of methods; track m.code) {
                          <button type="button" role="radio" class="chip" [attr.aria-checked]="advMethod() === m.code" [class.on]="advMethod() === m.code" (click)="advMethod.set(m.code)">
                            <i class="bi bi-{{ m.icon }}"></i>{{ m.label }}</button>
                        }
                      </div>
                      <div class="two">
                        <div><label class="form-label" for="ad-ref">Reference</label>
                          <input id="ad-ref" class="form-control" name="ref" maxlength="60" placeholder="Optional" [ngModel]="advRef()" (ngModelChange)="advRef.set($event)"></div>
                        <div><label class="form-label" for="ad-note">Note</label>
                          <input id="ad-note" class="form-control" name="note" maxlength="200" placeholder="Optional" [ngModel]="advNote()" (ngModelChange)="advNote.set($event)"></div>
                      </div>
                      <button type="submit" class="btn btn-primary" [disabled]="!advOk() || busy()"><i class="bi bi-piggy-bank me-1"></i>Record advance</button>
                    </form>
                  }
                  @if (ledgerError()) { <p class="alert-line" role="alert"><i class="bi bi-exclamation-triangle"></i>{{ ledgerError() }}</p> }
                </div>

                <div class="adm-stack">
                  <div>
                    <h6 class="fw-bold mb-2">Open bills</h6>
                    @if (!l.open.length) { <p class="small-note mb-0">Nothing owed.</p> }
                    @else {
                      <div class="table-responsive"><table class="table table-sm table-hover align-middle mb-0">
                        <thead><tr><th>Date</th><th>Bill</th><th class="num">Amount</th><th class="num">Owed</th></tr></thead>
                        <tbody>
                          @for (b of l.open; track b.id) {
                            <tr class="clickable" tabindex="0" (click)="openExpense.emit(b.id)" (keydown.enter)="openExpense.emit(b.id)">
                              <td>{{ day(b.date) }}</td>
                              <td>{{ b.category }}@if (b.reference) { <small class="muted"> · No. {{ b.reference }}</small> }
                                @if (b.overdue) { <span class="tag late ms-1">Overdue</span> }</td>
                              <td class="num">{{ b.amount | rupee }}</td>
                              <td class="num owe">{{ b.due | rupee }}</td>
                            </tr>
                          }
                        </tbody>
                      </table></div>
                    }
                  </div>
                  <div>
                    <h6 class="fw-bold mb-2">Statement</h6>
                    @if (!l.entries.length) { <p class="small-note mb-0">No bills or payments yet.</p> }
                    @else {
                      <div class="table-responsive scroll"><table class="table table-sm align-middle mb-0">
                        <thead><tr><th>Date</th><th>What</th><th>Details</th><th class="num">Amount</th></tr></thead>
                        <tbody>
                          @for (x of l.entries; track x.type + x.id) {
                            <tr [class.void]="x.voided" [class.clickable]="!!x.expenseId" (click)="x.expenseId && openExpense.emit(x.expenseId)">
                              <td>{{ day(x.date) }}</td>
                              <td><span class="entry-type t-{{ x.type }}">{{ entryLabel(x.type) }}</span>@if (x.method && x.type !== 'from_advance') { <small class="muted"> · {{ methodName(x.method) }}</small> }</td>
                              <td>{{ x.text ?? '' }}@if (x.reference) { <small class="muted"> · {{ x.reference }}</small> }
                                @if (x.voided) { <br><small class="text-danger">Voided: {{ x.voidReason }}</small> }</td>
                              <td class="num fw-bold">{{ x.amount | rupee }}</td>
                            </tr>
                          }
                        </tbody>
                      </table></div>
                    }
                  </div>
                </div>
              </div>
            </div>
            <div class="modal-footer">
              <p class="status"></p>
              @if (l.archived) {
                <button type="button" class="btn btn-outline-primary" (click)="restore(l.id)" [disabled]="busy()">Restore supplier</button>
              } @else {
                <button type="button" class="btn btn-outline-danger" (click)="archive(l.id)" [disabled]="busy()" title="Only when nothing is owed and no advance is held">Archive</button>
                <button type="button" class="btn btn-outline-primary" (click)="openForm(l)"><i class="bi bi-pencil me-1"></i>Edit</button>
              }
              <button type="button" class="btn btn-secondary" (click)="ledger.set(null)">Close</button>
            </div>
          </div>
        </div>
      </div>
    }
  `
})
export class SuppliersComponent {
  private readonly service = inject(ExpenseService);

  /** Changes when expenses change elsewhere, so balances are fetched again. */
  readonly refresh = input(0);
  readonly openExpense = output<string>();
  /** Suppliers were added or changed. */
  readonly changed = output<void>();

  readonly methods = METHODS;
  readonly todayDay = today();
  readonly suppliers = signal<Supplier[]>([]);
  readonly loading = signal(false);
  readonly error = signal('');
  readonly q = signal('');
  readonly archived = signal(false);
  readonly busy = signal(false);

  readonly formOpen = signal(false);
  readonly editingId = signal<string | null>(null);
  readonly formError = signal('');
  f = { name: '', phone: '', email: '', gstin: '', address: '', note: '', version: 0 };

  readonly ledger = signal<SupplierLedger | null>(null);
  readonly ledgerError = signal('');
  readonly advAmount = signal('');
  readonly advOn = signal(this.todayDay);
  readonly advMethod = signal<PayMethod>('upi');
  readonly advRef = signal('');
  readonly advNote = signal('');
  private advKey = newKey();

  readonly shown = computed(() => {
    const q = this.q().trim().toLowerCase();
    return q ? this.suppliers().filter(s => [s.name, s.phone, s.gstin].some(v => v?.toLowerCase().includes(q))) : this.suppliers();
  });
  readonly totals = computed(() => {
    const list = this.suppliers().filter(s => !s.archived);
    return {
      owed: list.reduce((t, s) => t + s.owed, 0), advance: list.reduce((t, s) => t + s.advance, 0),
      owing: list.filter(s => s.owed > 0).length, bills: list.reduce((t, s) => t + s.openBills, 0), count: this.suppliers().length
    };
  });
  readonly advOk = computed(() => {
    const a = parseAmount(this.advAmount());
    return a !== null && a > 0 && !!this.advOn() && this.advOn() <= this.todayDay;
  });

  day = niceDay;
  methodName = methodLabel;

  constructor() {
    effect(() => {
      this.refresh();
      untracked(() => {
        this.load();
        const open = this.ledger();
        if (open) this.openLedger(open.id);
      });
    });
  }

  load(): void {
    this.loading.set(true);
    this.service.suppliers(this.archived()).subscribe({
      next: list => { this.suppliers.set(list); this.loading.set(false); this.error.set(''); },
      error: e => { this.loading.set(false); this.error.set(problem(e)); }
    });
  }

  entryLabel(type: string): string {
    return { bill: 'Bill', payment: 'Paid', advance: 'Advance given', from_advance: 'Paid from advance' }[type] ?? type;
  }

  openForm(s: Supplier | null): void {
    this.editingId.set(s?.id ?? null);
    this.f = {
      name: s?.name ?? '', phone: s?.phone ?? '', email: s?.email ?? '', gstin: s?.gstin ?? '',
      address: s?.address ?? '', note: s?.note ?? '', version: s?.version ?? 0
    };
    this.formError.set('');
    this.formOpen.set(true);
  }

  saveSupplier(): void {
    if (!this.f.name.trim() || this.busy()) return;
    this.busy.set(true);
    const blank = (v: string) => v.trim() || null;
    this.service.saveSupplier(this.editingId(), {
      name: this.f.name.trim(), phone: blank(this.f.phone), email: blank(this.f.email), gstin: blank(this.f.gstin),
      address: blank(this.f.address), note: blank(this.f.note), version: this.f.version
    }).subscribe({
      next: saved => {
        this.busy.set(false);
        this.formOpen.set(false);
        this.load();
        this.changed.emit();
        if (this.ledger()?.id === saved.id) this.openLedger(saved.id);
      },
      error: e => { this.busy.set(false); this.formError.set(problem(e)); }
    });
  }

  openLedger(id: string): void {
    this.ledgerError.set('');
    this.service.supplier(id).subscribe({
      next: l => this.ledger.set(l),
      error: e => this.error.set(problem(e))
    });
  }

  giveAdvance(): void {
    const l = this.ledger();
    if (!l || !this.advOk() || this.busy()) return;
    this.busy.set(true);
    this.service.giveAdvance(l.id, {
      amount: parseAmount(this.advAmount())!, method: this.advMethod(), paidOn: this.advOn(),
      transactionRef: this.advRef().trim() || null, note: this.advNote().trim() || null, key: this.advKey
    }).subscribe({
      next: fresh => {
        this.busy.set(false);
        this.ledger.set(fresh);
        this.advKey = newKey();
        this.advAmount.set('');
        this.advRef.set('');
        this.advNote.set('');
        this.load();
        this.changed.emit();
      },
      error: e => { this.busy.set(false); this.ledgerError.set(problem(e)); }
    });
  }

  archive(id: string): void {
    this.busy.set(true);
    this.service.archiveSupplier(id).subscribe({
      next: () => { this.busy.set(false); this.ledger.set(null); this.load(); this.changed.emit(); },
      error: e => { this.busy.set(false); this.ledgerError.set(problem(e)); }
    });
  }

  restore(id: string): void {
    this.busy.set(true);
    this.service.restoreSupplier(id).subscribe({
      next: () => { this.busy.set(false); this.openLedger(id); this.load(); this.changed.emit(); },
      error: e => { this.busy.set(false); this.ledgerError.set(problem(e)); }
    });
  }
}
