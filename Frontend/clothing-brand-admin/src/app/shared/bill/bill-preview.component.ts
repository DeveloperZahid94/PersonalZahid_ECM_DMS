import { Component, ElementRef, computed, inject, input, output, signal, viewChild } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { CounterSaleService } from '../../core/services/counter-sale.service';
import { DomSanitizer, SafeHtml } from '@angular/platform-browser';
import { OrderBill } from '../../core/models/counter-sale.model';
import { BillFormat, billHtml, billText } from './bill-html';

const FORMAT_KEY = 'bill_format';

/**
 * The bill of an order, as it will print: A4 or an 80 mm receipt printer. Printing happens from a
 * frame holding only the bill, so the admin screen around it never ends up on paper.
 */
@Component({
  selector: 'app-bill-preview',
  imports: [FormsModule],
  styles: [`
    .bar { display: flex; flex-wrap: wrap; align-items: center; gap: 8px; }
    .seg { display: inline-flex; padding: 4px; border-radius: 12px; background: var(--adm-surface-3);
      button { border: 0; background: transparent; padding: 6px 12px; border-radius: 9px; font-weight: 700; color: var(--adm-muted);
        &.on { background: var(--adm-surface); color: var(--adm-accent); box-shadow: 0 2px 6px rgb(50 20 36 / 0.12); } } }
    .paper { display: flex; justify-content: center; padding: 16px; border-radius: 14px; background: var(--adm-surface-3); overflow: auto; }
    iframe { border: 0; background: #fff; box-shadow: 0 8px 28px rgb(0 0 0 / 0.18); border-radius: 4px; }
    .a4 { width: min(100%, 800px); height: 62vh; }
    .receipt { width: 330px; height: 62vh; }
    .mail { display: flex; flex-wrap: wrap; align-items: center; gap: 8px; padding: 10px 12px; border-radius: 12px; background: var(--adm-surface-2); border: 1px solid var(--adm-line);
      input { flex: 1 1 240px; } }
    .mail-note { flex: 1 0 100%; margin: 0; font-size: 0.86rem; font-weight: 600; color: #1f6b33; &.bad { color: #b3261e; } }
  `],
  template: `
    <div class="modal d-block" tabindex="-1" role="dialog" aria-modal="true" aria-label="Bill" style="background: rgb(36 10 22 / 0.55)">
      <div class="modal-dialog modal-dialog-centered adm-dialog" style="--w: 960px">
        <div class="modal-content">
          <div class="modal-header">
            <h5 class="modal-title"><i class="bi bi-receipt-cutoff me-2"></i>Bill INV-{{ bill().orderNumber }}</h5>
            <button type="button" class="btn-close" aria-label="Close" (click)="closed.emit()"></button>
          </div>
          <div class="modal-body d-grid gap-3">
            <div class="bar">
              <div class="seg" role="radiogroup" aria-label="Paper">
                <button type="button" role="radio" [class.on]="format() === 'a4'" [attr.aria-checked]="format() === 'a4'" (click)="setFormat('a4')"><i class="bi bi-file-earmark-text me-1"></i>A4 page</button>
                <button type="button" role="radio" [class.on]="format() === 'receipt'" [attr.aria-checked]="format() === 'receipt'" (click)="setFormat('receipt')"><i class="bi bi-receipt me-1"></i>Receipt printer (80 mm)</button>
              </div>
            </div>
            @if (mailOpen()) {
              <form class="mail" (ngSubmit)="sendMail()">
                <i class="bi bi-envelope" aria-hidden="true"></i>
                <input class="form-control" type="email" name="to" maxlength="150" placeholder="customer@example.com" aria-label="Email address"
                       [ngModel]="mailTo()" (ngModelChange)="mailTo.set($event)" autocomplete="off">
                <button type="submit" class="btn btn-primary" [disabled]="mailBusy() || !mailTo().trim()">
                  @if (mailBusy()) { <span class="spinner-border spinner-border-sm me-1"></span> } Send bill</button>
                @if (mailNote(); as n) { <p class="mail-note" [class.bad]="!n.ok" role="status">{{ n.text }}</p> }
              </form>
            }
            <div class="paper">
              <iframe #frame [class]="format()" [srcdoc]="html()" title="Bill preview"></iframe>
            </div>
          </div>
          <div class="modal-footer">
            @if (whatsAppLink(); as link) {
              <a class="btn btn-outline-success me-auto" [href]="link" target="_blank" rel="noopener"><i class="bi bi-whatsapp me-1"></i>Send on WhatsApp</a>
            }
            <button type="button" class="btn btn-outline-secondary" (click)="toggleMail()" [attr.aria-expanded]="mailOpen()"><i class="bi bi-envelope me-1"></i>Email</button>
            <button type="button" class="btn btn-outline-secondary" (click)="openTab()" title="Opens the bill on its own, to print or share from the browser"><i class="bi bi-box-arrow-up-right me-1"></i>Open</button>
            <button type="button" class="btn btn-secondary" (click)="closed.emit()">Close</button>
            <button type="button" class="btn btn-primary" (click)="print()"><i class="bi bi-printer me-1"></i>Print</button>
          </div>
        </div>
      </div>
    </div>
  `
})
export class BillPreviewComponent {
  private readonly sanitizer = inject(DomSanitizer);

  readonly bill = input.required<OrderBill>();
  readonly closed = output<void>();

  readonly frame = viewChild.required<ElementRef<HTMLIFrameElement>>('frame');
  readonly format = signal<BillFormat>((localStorage.getItem(FORMAT_KEY) as BillFormat) || 'a4');
  /** The bill is built from escaped text only, so it is safe to show as it is. */
  readonly html = computed<SafeHtml>(() => this.sanitizer.bypassSecurityTrustHtml(billHtml(this.bill(), this.format())));
  readonly whatsAppLink = computed(() => {
    const digits = (this.bill().customerPhone ?? '').replace(/\D/g, '');
    if (digits.length < 10) return null;
    return `https://wa.me/${digits.length === 10 ? '91' + digits : digits}?text=${encodeURIComponent(billText(this.bill()))}`;
  });

  // ---- Emailing the bill: only when asked, never on its own
  private readonly sales = inject(CounterSaleService);
  readonly mailOpen = signal(false);
  readonly mailTo = signal('');
  readonly mailBusy = signal(false);
  readonly mailNote = signal<{ ok: boolean; text: string } | null>(null);

  toggleMail(): void {
    if (!this.mailOpen()) { this.mailTo.set(this.mailTo() || this.bill().customerEmail || ''); this.mailNote.set(null); }
    this.mailOpen.set(!this.mailOpen());
  }

  sendMail(): void {
    const to = this.mailTo().trim();
    if (!to || this.mailBusy()) return;
    this.mailBusy.set(true);
    this.mailNote.set(null);
    this.sales.emailBill(this.bill().orderId, to).subscribe({
      next: text => { this.mailBusy.set(false); this.mailNote.set({ ok: true, text }); },
      error: e => { this.mailBusy.set(false); this.mailNote.set({ ok: false, text: e?.error?.message || 'The email could not be sent. Try again.' }); }
    });
  }

  setFormat(format: BillFormat): void {
    this.format.set(format);
    localStorage.setItem(FORMAT_KEY, format);
  }

  print(): void {
    const win = this.frame().nativeElement.contentWindow;
    if (!win) return this.openTab();
    win.focus();
    win.print();
  }

  /** The bill alone in a new tab, where the browser's own print and share work on every phone. */
  openTab(): void {
    const url = URL.createObjectURL(new Blob([billHtml(this.bill(), this.format())], { type: 'text/html' }));
    window.open(url, '_blank', 'noopener');
    setTimeout(() => URL.revokeObjectURL(url), 60_000);
  }
}
