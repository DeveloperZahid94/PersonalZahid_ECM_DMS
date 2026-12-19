import { Component, ElementRef, computed, inject, input, output, signal, viewChild } from '@angular/core';
import { DomSanitizer, SafeHtml } from '@angular/platform-browser';
import { OrderBill } from '../../core/models/counter-sale.model';
import { LabelFormat, labelHtml, labelPayment } from './label-html';

const FORMAT_KEY = 'label_format';

/**
 * Courier labels for one or more orders, as they will print: on a 4×6 inch label printer, or four to
 * an A4 page. Printing happens from a frame holding only the labels, so the admin screen never prints.
 */
@Component({
  selector: 'app-label-preview',
  styles: [`
    .bar { display: flex; flex-wrap: wrap; align-items: center; gap: 8px 14px; }
    .seg { display: inline-flex; flex-wrap: wrap; padding: 4px; border-radius: 12px; background: var(--adm-surface-3);
      button { border: 0; background: transparent; padding: 6px 12px; border-radius: 9px; font-weight: 700; color: var(--adm-muted);
        &.on { background: var(--adm-surface); color: var(--adm-accent); box-shadow: 0 2px 6px rgb(50 20 36 / 0.12); } } }
    .facts { display: flex; flex-wrap: wrap; gap: 6px; font-size: 0.85rem; }
    .chip { padding: 3px 10px; border-radius: 99px; background: var(--adm-surface-3); font-weight: 600; }
    .chip.cod { background: #1d1218; color: #fff; }
    .warn { margin: 0; padding: 8px 12px; border-radius: 10px; background: #fff6e0; color: #6d4300; font-size: 0.86rem; }
    .paper { display: flex; justify-content: center; border-radius: 14px; background: var(--adm-surface-3); overflow: hidden; }
    iframe { border: 0; width: 100%; height: 64vh; background: #e9e6ea; }
  `],
  template: `
    <div class="modal d-block" tabindex="-1" role="dialog" aria-modal="true" aria-label="Courier labels" style="background: rgb(36 10 22 / 0.55)">
      <div class="modal-dialog modal-dialog-centered adm-dialog" style="--w: 960px">
        <div class="modal-content">
          <div class="modal-header">
            <h5 class="modal-title"><i class="bi bi-tag me-2"></i>{{ bills().length === 1 ? 'Courier label · ' + bills()[0].orderNumber : bills().length + ' courier labels' }}</h5>
            <button type="button" class="btn-close" aria-label="Close" (click)="closed.emit()"></button>
          </div>
          <div class="modal-body d-grid gap-3">
            <div class="bar">
              <div class="seg" role="radiogroup" aria-label="Paper">
                <button type="button" role="radio" [class.on]="format() === 'sticker'" [attr.aria-checked]="format() === 'sticker'" (click)="setFormat('sticker')"><i class="bi bi-sticky me-1"></i>Label printer (4×6 in)</button>
                <button type="button" role="radio" [class.on]="format() === 'a4'" [attr.aria-checked]="format() === 'a4'" (click)="setFormat('a4')"><i class="bi bi-grid me-1"></i>A4 page (4 per sheet)</button>
              </div>
              <div class="facts">
                @if (cod()) { <span class="chip cod">{{ cod() }} cash on delivery</span> }
                @if (prepaid()) { <span class="chip">{{ prepaid() }} prepaid</span> }
                @if (format() === 'a4') { <span class="chip">{{ sheets() }} sheet{{ sheets() === 1 ? '' : 's' }}</span> }
              </div>
            </div>
            @if (noPin().length) {
              <p class="warn"><i class="bi bi-exclamation-triangle me-1"></i>No PIN code on {{ noPin().join(', ') }}. Write it on the label by hand, or fix the address first.</p>
            }
            @if (pending().length) {
              <p class="warn"><i class="bi bi-hourglass-split me-1"></i>Not paid yet and not cash on delivery: {{ pending().join(', ') }}.</p>
            }
            <div class="paper">
              <iframe #frame [srcdoc]="html()" title="Label preview"></iframe>
            </div>
          </div>
          <div class="modal-footer">
            <span class="me-auto small text-muted">{{ format() === 'sticker' ? 'In the print window, choose your label printer and 100 × 150 mm paper.' : 'In the print window, choose A4 and no margins. Cut along the dotted lines.' }}</span>
            <button type="button" class="btn btn-outline-secondary" (click)="openTab()" title="Opens the labels on their own, to print from the browser"><i class="bi bi-box-arrow-up-right me-1"></i>Open</button>
            <button type="button" class="btn btn-secondary" (click)="closed.emit()">Close</button>
            <button type="button" class="btn btn-primary" (click)="print()"><i class="bi bi-printer me-1"></i>Print</button>
          </div>
        </div>
      </div>
    </div>
  `
})
export class LabelPreviewComponent {
  private readonly sanitizer = inject(DomSanitizer);

  readonly bills = input.required<OrderBill[]>();
  readonly closed = output<void>();

  readonly frame = viewChild.required<ElementRef<HTMLIFrameElement>>('frame');
  readonly format = signal<LabelFormat>((localStorage.getItem(FORMAT_KEY) as LabelFormat) === 'a4' ? 'a4' : 'sticker');
  /** Built from escaped text only, so it is safe to show as it is. */
  readonly html = computed<SafeHtml>(() => this.sanitizer.bypassSecurityTrustHtml(labelHtml(this.bills(), this.format())));
  readonly sheets = computed(() => Math.ceil(this.bills().length / 4));
  readonly cod = computed(() => this.bills().filter(b => labelPayment(b).kind === 'cod').length);
  readonly prepaid = computed(() => this.bills().filter(b => labelPayment(b).kind === 'prepaid').length);
  readonly pending = computed(() => this.bills().filter(b => labelPayment(b).kind === 'pending').map(b => b.orderNumber));
  readonly noPin = computed(() => this.bills().filter(b => !b.shipPostalCode).map(b => b.orderNumber));

  setFormat(format: LabelFormat): void {
    this.format.set(format);
    localStorage.setItem(FORMAT_KEY, format);
  }

  print(): void {
    const win = this.frame().nativeElement.contentWindow;
    if (!win) return this.openTab();
    win.focus();
    win.print();
  }

  openTab(): void {
    const url = URL.createObjectURL(new Blob([labelHtml(this.bills(), this.format())], { type: 'text/html' }));
    window.open(url, '_blank', 'noopener');
    setTimeout(() => URL.revokeObjectURL(url), 60_000);
  }
}
