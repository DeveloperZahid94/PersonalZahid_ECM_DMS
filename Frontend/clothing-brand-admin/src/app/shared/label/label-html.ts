import { OrderBill } from '../../core/models/counter-sale.model';
import { code128Modules, code128Svg } from './code128';

/** 'sticker': a 4×6 inch (100×150 mm) label printer. 'a4': plain A4 paper or A4 sticker sheets, four labels a page. */
export type LabelFormat = 'sticker' | 'a4';

const money = new Intl.NumberFormat('en-IN', { style: 'currency', currency: 'INR', minimumFractionDigits: 2 });

function esc(value: unknown): string {
  return String(value ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]!));
}

function day(iso: string): string {
  const d = new Date(/[zZ]|[+-]\d\d:?\d\d$/.test(iso) ? iso : iso + 'Z');
  return d.toLocaleDateString('en-IN', { day: 'numeric', month: 'short', year: 'numeric', timeZone: 'Asia/Kolkata' });
}

/** What the courier must do about money: collect it (cash on delivery), nothing (prepaid), or check first. */
export function labelPayment(b: OrderBill): { kind: 'cod' | 'prepaid' | 'pending'; text: string } {
  const cod = /^(cod|cashondelivery)$/i.test((b.paymentMethod ?? '').replace(/\s/g, ''));
  if (b.paymentStatus === 'Paid' || /refund/i.test(b.paymentStatus)) return { kind: 'prepaid', text: 'PREPAID · do not collect money' };
  if (cod) return { kind: 'cod', text: `COD · COLLECT ${money.format(b.total)}` };
  return { kind: 'pending', text: 'PAYMENT PENDING · check before sending' };
}

function one(b: OrderBill): string {
  const s = b.seller;
  const pay = labelPayment(b);
  const name = b.shipName || b.customerName || 'Customer';
  const phone = b.shipPhone || b.customerPhone;
  const street = [b.shipLine1, b.shipLine2].filter(Boolean).map(esc).join(', ');
  const place = [b.shipCity, b.shipState].filter(Boolean).map(esc).join(', ');
  const units = b.items.reduce((n, i) => n + i.quantity, 0);
  const shown = b.items.slice(0, 5).map(i => `<li><span>${esc(i.productName)}${i.size ? ` · ${esc(i.size)}` : ''}</span><b>×${i.quantity}</b></li>`).join('');
  const more = b.items.length > 5 ? `<li class="more">+ ${b.items.length - 5} more item line${b.items.length - 5 === 1 ? '' : 's'}</li>` : '';
  const from = [s.address, s.phone && `Ph ${s.phone}`, s.gstin && `GSTIN ${s.gstin}`].filter(Boolean).map(esc).join(' · ');
  return `
    <section class="label">
      <header><div class="brand">${s.logoUrl ? `<img src="${esc(s.logoUrl)}" alt="">` : ''}<strong>${esc(s.name)}</strong></div>
        <div class="when">${esc(day(b.orderDate))}</div></header>
      <div class="to">
        <p class="cap">Ship to</p>
        <p class="name">${esc(name)}</p>
        ${street ? `<p>${street}</p>` : ''}${place ? `<p>${place}</p>` : ''}
        ${!street && !place && b.address ? `<p>${esc(b.address)}</p>` : ''}
        <div class="pinrow">${b.shipPostalCode ? `<span class="pin">PIN ${esc(b.shipPostalCode)}</span>` : '<span class="pin none">PIN ______</span>'}
          ${phone ? `<span class="phone">Ph ${esc(phone)}</span>` : ''}</div>
      </div>
      <div class="pay ${pay.kind}">${esc(pay.text)}</div>
      <div class="code" style="--bar: ${Math.min(code128Modules(b.orderNumber) * 0.3, 90).toFixed(1)}mm">${code128Svg(b.orderNumber)}<p>${esc(b.orderNumber)}</p></div>
      <div class="fill"><span>AWB / tracking no.</span><span class="line"></span><span>Weight</span><span class="line short"></span><span>kg</span></div>
      <div class="items"><p class="cap">Contents · ${units} item${units === 1 ? '' : 's'}</p><ul>${shown}${more}</ul></div>
      <footer><p class="cap">If not delivered, return to</p><p><b>${esc(s.name)}</b>${from ? ` · ${from}` : ''}</p></footer>
    </section>`;
}

/** A complete page of courier labels, ready to show in a frame and print. */
export function labelHtml(bills: OrderBill[], format: LabelFormat): string {
  const labels = bills.map(one);
  const body = format === 'sticker'
    ? labels.join('')
    : Array.from({ length: Math.ceil(labels.length / 4) }, (_, p) =>
        `<div class="sheet">${labels.slice(p * 4, p * 4 + 4).join('')}</div>`).join('');

  const css = `
    * { box-sizing: border-box; }
    body { margin: 0; font: 9.5pt/1.3 Arial, Helvetica, sans-serif; color: #000; background: #fff; }
    p { margin: 0; }
    .label { width: 100mm; height: 150mm; padding: 4mm; display: flex; flex-direction: column; gap: 2.2mm; overflow: hidden; }
    header { display: flex; justify-content: space-between; align-items: center; gap: 3mm; border-bottom: 0.6mm solid #000; padding-bottom: 2mm; }
    .brand { display: flex; align-items: center; gap: 2mm; min-width: 0; }
    .brand img { max-height: 10mm; max-width: 24mm; object-fit: contain; }
    .brand strong { font-size: 12pt; letter-spacing: 0.02em; white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }
    .when { font-size: 8.5pt; white-space: nowrap; }
    .cap { font-size: 7pt; font-weight: 700; letter-spacing: 0.08em; text-transform: uppercase; color: #333; }
    .to { display: grid; gap: 0.6mm; }
    .to .name { font-size: 14pt; font-weight: 700; line-height: 1.15; }
    .to p:not(.cap):not(.name) { font-size: 10.5pt; }
    .pinrow { display: flex; justify-content: space-between; align-items: center; gap: 3mm; margin-top: 1mm; }
    .pin { font-size: 17pt; font-weight: 800; letter-spacing: 0.04em; border: 0.5mm solid #000; padding: 0.5mm 2mm; }
    .pin.none { font-weight: 400; border-style: dashed; }
    .phone { font-size: 11pt; font-weight: 700; white-space: nowrap; }
    .pay { text-align: center; font-weight: 800; font-size: 12pt; padding: 2mm; border: 0.6mm solid #000; }
    .pay.cod { background: #000; color: #fff; font-size: 14pt; -webkit-print-color-adjust: exact; print-color-adjust: exact; }
    .pay.pending { border-style: dashed; font-size: 10pt; }
    .code { text-align: center; }
    /* Each bar a whole 0.3 mm (a usual size for courier scanners); a very long order number shrinks to fit. */
    .code svg { display: block; width: var(--bar, 100%); max-width: 100%; height: 15mm; margin: 0 auto; }
    .code p { font: 700 10pt/1.3 'Courier New', monospace; letter-spacing: 0.05em; }
    .fill { display: flex; align-items: flex-end; gap: 1.5mm; font-size: 8pt; white-space: nowrap; }
    .fill .line { flex: 1; border-bottom: 0.3mm solid #000; height: 4mm; }
    .fill .line.short { flex: 0 0 12mm; }
    .items { flex: 1; min-height: 0; overflow: hidden; border-top: 0.3mm dashed #000; padding-top: 1.5mm; }
    .items ul { list-style: none; margin: 1mm 0 0; padding: 0; }
    .items li { display: flex; justify-content: space-between; gap: 2mm; font-size: 8.5pt; padding: 0.4mm 0; }
    .items li span { overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
    .items li.more { color: #333; font-style: italic; }
    footer { border-top: 0.6mm solid #000; padding-top: 1.5mm; font-size: 7.5pt; line-height: 1.25; }
    ${format === 'sticker' ? `
    @page { size: 100mm 150mm; margin: 0; }
    .label { page-break-after: always; break-after: page; }
    .label:last-child { page-break-after: auto; break-after: auto; }
    @media screen { body { background: #e9e6ea; padding: 6mm 0; } .label { background: #fff; margin: 0 auto 6mm; box-shadow: 0 2px 10px rgb(0 0 0 / 0.2); } }
    /* Small screens (phones): the preview shrinks to fit. Printing is always full size. */
    @media screen and (max-width: 420px) { .label { zoom: 0.8; } }
    @media screen and (max-width: 340px) { .label { zoom: 0.72; } }` : `
    @page { size: A4; margin: 0; }
    .sheet { width: 210mm; height: 297mm; display: grid; grid-template-columns: 105mm 105mm; grid-template-rows: 148.5mm 148.5mm; page-break-after: always; break-after: page; }
    .sheet:last-child { page-break-after: auto; break-after: auto; }
    .sheet .label { width: 105mm; height: 148.5mm; padding: 5mm; outline: 0.2mm dashed #999; outline-offset: -0.1mm; }
    @media screen { body { background: #e9e6ea; padding: 6mm 0; } .sheet { background: #fff; margin: 0 auto 6mm; box-shadow: 0 2px 10px rgb(0 0 0 / 0.2); } }
    @media screen and (max-width: 820px) { .sheet { zoom: 0.85; } }
    @media screen and (max-width: 680px) { .sheet { zoom: 0.7; } }
    @media screen and (max-width: 560px) { .sheet { zoom: 0.55; } }
    @media screen and (max-width: 440px) { .sheet { zoom: 0.45; } }
    @media screen and (max-width: 360px) { .sheet { zoom: 0.38; } }`}`;

  const title = bills.length === 1 ? `Label ${bills[0].orderNumber}` : `${bills.length} courier labels`;
  return `<!DOCTYPE html><html lang="en"><head><meta charset="utf-8"><title>${esc(title)}</title><style>${css}</style></head><body>${body}</body></html>`;
}
