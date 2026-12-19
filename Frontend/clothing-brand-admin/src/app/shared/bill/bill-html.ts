import { OrderBill } from '../../core/models/counter-sale.model';

export type BillFormat = 'a4' | 'receipt';

const money = new Intl.NumberFormat('en-IN', { style: 'currency', currency: 'INR', minimumFractionDigits: 2 });
const rs = (n: number | null | undefined) => money.format(Number(n) || 0);

function esc(value: unknown): string {
  return String(value ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]!));
}

export function payLabel(method: string | null | undefined): string {
  switch ((method ?? '').toLowerCase()) {
    case 'cash': return 'Cash';
    case 'upi': return 'UPI';
    case 'card': return 'Card';
    case 'bank': return 'Bank transfer';
    case 'paylater': return 'Pay later';
    case 'cod': return 'Cash on delivery';
    default: return method || '—';
  }
}

/** "1,475.50" → "One thousand four hundred seventy-five rupees and fifty paise only". */
export function rupeesInWords(amount: number): string {
  const ones = ['', 'one', 'two', 'three', 'four', 'five', 'six', 'seven', 'eight', 'nine', 'ten', 'eleven', 'twelve', 'thirteen',
    'fourteen', 'fifteen', 'sixteen', 'seventeen', 'eighteen', 'nineteen'];
  const tens = ['', '', 'twenty', 'thirty', 'forty', 'fifty', 'sixty', 'seventy', 'eighty', 'ninety'];
  const two = (n: number) => n < 20 ? ones[n] : tens[Math.floor(n / 10)] + (n % 10 ? '-' + ones[n % 10] : '');
  const three = (n: number) => (n >= 100 ? ones[Math.floor(n / 100)] + ' hundred' + (n % 100 ? ' ' : '') : '') + (n % 100 ? two(n % 100) : '');
  const words = (n: number): string => {
    if (n === 0) return 'zero';
    const parts: string[] = [];
    const crore = Math.floor(n / 1_00_00_000); n %= 1_00_00_000;
    const lakh = Math.floor(n / 1_00_000); n %= 1_00_000;
    const thousand = Math.floor(n / 1000); n %= 1000;
    if (crore) parts.push(words(crore) + ' crore');
    if (lakh) parts.push(two(lakh) + ' lakh');
    if (thousand) parts.push(two(thousand) + ' thousand');
    if (n) parts.push(three(n));
    return parts.join(' ');
  };
  const inPaise = Math.round((Number(amount) || 0) * 100);
  const rupees = Math.floor(inPaise / 100);
  const paise = inPaise % 100;
  const text = `${words(rupees)} rupee${rupees === 1 ? '' : 's'}` + (paise ? ` and ${two(paise)} paise` : '') + ' only';
  return text.charAt(0).toUpperCase() + text.slice(1);
}

function when(iso: string): string {
  const d = new Date(/[zZ]|[+-]\d\d:?\d\d$/.test(iso) ? iso : iso + 'Z');
  return d.toLocaleString('en-IN', { day: 'numeric', month: 'short', year: 'numeric', hour: 'numeric', minute: '2-digit', timeZone: 'Asia/Kolkata' });
}

/** A complete HTML page for the bill, ready to show in a frame and print. */
export function billHtml(b: OrderBill, format: BillFormat): string {
  const s = b.seller;
  const taxInvoice = !!s.gstin;
  const change = b.amountReceived != null && b.amountReceived > b.total ? b.amountReceived - b.total : 0;
  const taxable = b.items.reduce((t, i) => t + i.taxableAmount, 0);
  const customer = [b.customerName && b.customerName !== 'Walk-in customer' ? b.customerName : '', b.customerPhone, b.customerEmail].filter(Boolean);
  const rows = b.items.map((i, n) => format === 'receipt'
    ? `<tr><td colspan="3" class="item">${esc(i.productName)}${i.size ? ` (${esc(i.size)})` : ''}</td></tr>
       <tr class="sub"><td>${i.quantity} × ${rs(i.unitPrice)}${i.taxRate ? ` · GST ${i.taxRate}%` : ''}</td><td></td><td class="num">${rs(i.taxableAmount + i.taxAmount)}</td></tr>`
    : `<tr><td>${n + 1}</td><td>${esc(i.productName)}${i.size ? `<small>${esc(i.size)}</small>` : ''}</td><td>${esc(i.hsnCode ?? '')}</td>
       <td class="num">${i.quantity}</td><td class="num">${rs(i.unitPrice)}</td><td class="num">${rs(i.taxableAmount)}</td>
       <td class="num">${i.taxRate ? i.taxRate + '%' : '—'}</td><td class="num">${rs(i.taxAmount)}</td><td class="num">${rs(i.taxableAmount + i.taxAmount)}</td></tr>`).join('');
  const totals = [
    [taxInvoice ? 'Taxable value' : 'Subtotal', rs(taxable)],
    ...(b.cgst ? [['CGST', rs(b.cgst)], ['SGST', rs(b.sgst)]] : []),
    ...(b.igst ? [['IGST', rs(b.igst)]] : []),
    ...(!b.cgst && !b.igst && b.tax ? [['GST', rs(b.tax)]] : []),
    ...(b.shippingCost ? [['Delivery', rs(b.shippingCost)]] : []),
    ...(b.discount ? [['Discount', '− ' + rs(b.discount)]] : []),
  ].map(([k, v]) => `<tr><td>${k}</td><td class="num">${v}</td></tr>`).join('');

  const css = format === 'receipt' ? `
    @page { size: 80mm auto; margin: 3mm; }
    body { width: 72mm; margin: 0 auto; font: 12px/1.35 'Courier New', ui-monospace, monospace; color: #000; }
    .center { text-align: center; } h1 { font-size: 15px; margin: 0; } h2 { font-size: 13px; margin: 6px 0 2px; }
    hr { border: 0; border-top: 1px dashed #000; margin: 6px 0; }
    table { width: 100%; border-collapse: collapse; } td { padding: 1px 0; vertical-align: top; }
    .item { font-weight: bold; padding-top: 4px; } .sub td { font-size: 11px; }
    .num { text-align: right; white-space: nowrap; } .grand td { font-size: 14px; font-weight: bold; border-top: 1px dashed #000; padding-top: 4px; }
    p { margin: 2px 0; } .small { font-size: 10.5px; } img { max-height: 40px; }` : `
    @page { size: A4; margin: 14mm; }
    body { margin: 0; font: 13px/1.45 Arial, Helvetica, sans-serif; color: #1d1d1f; }
    .top { display: flex; justify-content: space-between; gap: 24px; border-bottom: 2px solid #1d1d1f; padding-bottom: 12px; }
    h1 { margin: 0 0 4px; font-size: 22px; } h2 { margin: 0; font-size: 20px; letter-spacing: 0.04em; text-transform: uppercase; text-align: right; }
    img { max-height: 54px; margin-bottom: 6px; } .muted { color: #555; } p { margin: 2px 0; }
    .meta { text-align: right; } .who { display: flex; justify-content: space-between; gap: 24px; margin: 14px 0; }
    .who h3 { margin: 0 0 4px; font-size: 12px; text-transform: uppercase; letter-spacing: 0.05em; color: #555; }
    table.items { width: 100%; border-collapse: collapse; margin-top: 6px; }
    table.items th { text-align: left; font-size: 11.5px; text-transform: uppercase; letter-spacing: 0.03em; border-bottom: 1.5px solid #1d1d1f; padding: 6px 4px; }
    table.items td { border-bottom: 1px solid #ddd; padding: 7px 4px; vertical-align: top; } small { display: block; color: #666; }
    .num { text-align: right; white-space: nowrap; }
    .end { display: flex; justify-content: space-between; gap: 24px; margin-top: 14px; }
    table.totals { min-width: 280px; border-collapse: collapse; } table.totals td { padding: 4px 6px; }
    .grand td { font-size: 16px; font-weight: bold; border-top: 2px solid #1d1d1f; padding-top: 8px; }
    .tag { display: inline-block; padding: 2px 8px; border: 1px solid #1d1d1f; border-radius: 99px; font-size: 11px; font-weight: bold; }
    .foot { margin-top: 28px; padding-top: 10px; border-top: 1px solid #ddd; text-align: center; color: #555; font-size: 12px; }`;

  const sellerLines = [s.address, s.phone && `Phone ${s.phone}`, s.email, s.gstin && `GSTIN ${s.gstin}`, s.state && `State: ${s.state}`,
    s.registrationNumber && `Reg. ${s.registrationNumber}`].filter(Boolean).map(l => `<p>${esc(l)}</p>`).join('');
  const payment = `${esc(payLabel(b.paymentMethod))}${b.paymentReference ? ` · Ref ${esc(b.paymentReference)}` : ''} · ${esc(b.paymentStatus === 'Paid' ? 'Paid' : b.paymentStatus === 'Pending' ? 'Not paid yet' : b.paymentStatus)}`;

  const body = format === 'receipt' ? `
    <div class="center">${s.logoUrl ? `<img src="${esc(s.logoUrl)}" alt="">` : ''}<h1>${esc(s.name)}</h1>${sellerLines}
      <h2>${taxInvoice ? 'TAX INVOICE' : 'INVOICE'}</h2></div>
    <hr><p>Bill: INV-${esc(b.orderNumber)}</p><p>${esc(when(b.orderDate))}</p>
    ${customer.length ? `<p>Customer: ${customer.map(esc).join(', ')}</p>` : ''}
    <hr><table>${rows}</table><hr>
    <table>${totals}<tr class="grand"><td>TOTAL</td><td class="num">${rs(b.total)}</td></tr></table>
    <p class="small">${esc(rupeesInWords(b.total))}</p><hr>
    <p>Paid by: ${payment}</p>
    ${b.amountReceived != null ? `<p>Received: ${rs(b.amountReceived)} · Change: ${rs(change)}</p>` : ''}
    ${b.soldBy ? `<p class="small">Billed by ${esc(b.soldBy)}</p>` : ''}${b.notes ? `<p class="small">Note: ${esc(b.notes)}</p>` : ''}
    <hr><p class="center">Thank you for shopping with us!</p>` : `
    <div class="top">
      <div>${s.logoUrl ? `<img src="${esc(s.logoUrl)}" alt="">` : ''}<h1>${esc(s.name)}</h1><div class="muted">${sellerLines}</div></div>
      <div class="meta"><h2>${taxInvoice ? 'Tax invoice' : 'Invoice'}</h2>
        <p><b>INV-${esc(b.orderNumber)}</b></p><p>${esc(when(b.orderDate))}</p>
        <p><span class="tag">${b.source === 'Store' ? 'Store sale' : 'Online order'}</span></p></div>
    </div>
    <div class="who">
      <div><h3>${b.source === 'Store' ? 'Customer' : 'Billed and delivered to'}</h3>
        <p>${esc(b.customerName || 'Walk-in customer')}</p>${b.customerPhone ? `<p>${esc(b.customerPhone)}</p>` : ''}${b.customerEmail ? `<p>${esc(b.customerEmail)}</p>` : ''}
        ${b.address ? `<p class="muted">${esc(b.address)}</p>` : ''}</div>
      <div class="meta"><h3>Payment</h3><p>${payment}</p>
        ${b.amountReceived != null ? `<p>Received ${rs(b.amountReceived)} · Change ${rs(change)}</p>` : ''}</div>
    </div>
    <table class="items"><thead><tr><th>#</th><th>Item</th><th>HSN</th><th class="num">Qty</th><th class="num">Rate</th><th class="num">Taxable</th><th class="num">GST</th><th class="num">Tax</th><th class="num">Amount</th></tr></thead>
      <tbody>${rows}</tbody></table>
    <div class="end">
      <div><p><b>Amount in words</b></p><p>${esc(rupeesInWords(b.total))}</p>
        ${b.notes ? `<p style="margin-top:10px"><b>Note</b></p><p>${esc(b.notes)}</p>` : ''}
        ${b.soldBy ? `<p class="muted" style="margin-top:10px">Billed by ${esc(b.soldBy)}</p>` : ''}</div>
      <table class="totals">${totals}<tr class="grand"><td>Total</td><td class="num">${rs(b.total)}</td></tr></table>
    </div>
    <p class="foot">Thank you for shopping with us. This is a computer-generated invoice.</p>`;

  return `<!DOCTYPE html><html lang="en"><head><meta charset="utf-8"><title>INV-${esc(b.orderNumber)}</title><style>${css}</style></head><body>${body}</body></html>`;
}

/** A short text of the bill, for sending on WhatsApp. */
export function billText(b: OrderBill): string {
  const lines = b.items.map(i => `• ${i.productName}${i.size ? ` (${i.size})` : ''} × ${i.quantity}: ${rs(i.taxableAmount + i.taxAmount)}`);
  return [`*${b.seller.name}*`, `Bill INV-${b.orderNumber}`, when(b.orderDate), '', ...lines, '',
    ...(b.discount ? [`Discount: − ${rs(b.discount)}`] : []), `*Total: ${rs(b.total)}*`, `Paid by ${payLabel(b.paymentMethod)}`, '', 'Thank you for shopping with us!'].join('\n');
}
