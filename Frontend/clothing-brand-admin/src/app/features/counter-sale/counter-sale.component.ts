import { Component, ElementRef, HostListener, OnInit, computed, effect, inject, signal, untracked, viewChild } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { RouterLink } from '@angular/router';
import { Subject, debounceTime, switchMap, of, catchError } from 'rxjs';
import { RupeePipe, rupee } from '../../shared/shop/rupee.pipe';
import { CounterSaleService } from '../../core/services/counter-sale.service';
import { CounterPayMethod, CounterProduct, CounterQuote, OrderBill } from '../../core/models/counter-sale.model';
import { BillPreviewComponent } from '../../shared/bill/bill-preview.component';
import { billText, payLabel } from '../../shared/bill/bill-html';
import { newKey, problem } from '../expenses/expense-shared';

interface Line { productId: string; size: string | null; quantity: number }

/** What the confirmation shows once a sale is saved. */
interface Completed {
  orderId: string; orderNumber: string; total: number; duplicate: boolean;
  method: CounterPayMethod; received: number; change: number; customer: string; phone: string;
}

const DRAFT_KEY = 'counter_sale_draft';

/** Billing a customer at the store: pick products, take payment, print the bill. Fits one screen on a laptop. */
@Component({
  selector: 'app-counter-sale',
  imports: [FormsModule, RouterLink, RupeePipe, BillPreviewComponent],
  styles: [`
    :host { display: block; }
    .head { display: flex; flex-wrap: wrap; align-items: center; gap: 10px 16px; margin-bottom: 14px; > div { flex: 1 1 auto; } }
    .pos { display: grid; gap: 16px; grid-template-columns: minmax(0, 1fr);
      @media (min-width: 1100px) { grid-template-columns: minmax(0, 1.5fr) minmax(400px, 1fr); height: calc(100dvh - 190px); min-height: 560px; } }
    .pane { display: flex; flex-direction: column; min-height: 0; border-radius: var(--adm-r); background: var(--adm-surface); border: 1px solid var(--adm-line); box-shadow: var(--adm-lift); overflow: hidden; }

    /* Products */
    .tools { display: flex; flex-wrap: wrap; gap: 10px; padding: 12px; border-bottom: 1px solid var(--adm-line); }
    .search { position: relative; flex: 1 1 260px;
      i { position: absolute; left: 13px; top: 50%; translate: 0 -50%; color: var(--adm-muted); }
      input { padding-left: 38px; border-radius: 12px; height: 42px; } }
    .tools select { flex: 0 1 200px; border-radius: 12px; height: 42px; }
    .rows { flex: 1; min-height: 0; overflow: auto; }
    .row-h, .prow { display: grid; grid-template-columns: minmax(0, 1.25fr) minmax(0, 1.6fr) 84px; gap: 12px; align-items: center; padding: 0 14px; }
    .row-h { height: 34px; font-size: 0.74rem; font-weight: 800; letter-spacing: 0.04em; text-transform: uppercase; color: var(--adm-muted); background: var(--adm-surface-2); border-bottom: 1px solid var(--adm-line); }
    .prow { min-height: 58px; padding-block: 7px; border-bottom: 1px solid var(--adm-line); &:hover { background: var(--adm-surface-2); } &.out { opacity: 0.55; } }
    .who { display: flex; align-items: center; gap: 10px; min-width: 0;
      img, .ph { flex: none; width: 40px; height: 40px; border-radius: 10px; object-fit: cover; background: var(--adm-surface-3); display: grid; place-items: center; color: var(--adm-muted); }
      div { min-width: 0; } strong { display: block; font-size: 0.92rem; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
      small { color: var(--adm-muted); font-size: 0.76rem; } }
    .packs { display: flex; flex-wrap: wrap; gap: 6px; }
    .pk { display: inline-flex; align-items: center; gap: 6px; padding: 5px 10px; border-radius: 10px; border: 1px solid var(--adm-line-strong); background: var(--adm-surface);
      font-size: 0.82rem; font-weight: 700; line-height: 1.2; white-space: nowrap;
      b { color: var(--adm-accent); } .n { min-width: 18px; padding: 0 5px; border-radius: 99px; background: var(--adm-accent); color: #fff; font-size: 0.72rem; }
      &:hover:not(:disabled) { border-color: var(--adm-accent); background: rgba(var(--adm-accent-rgb), 0.06); }
      &:active:not(:disabled) { transform: scale(0.97); }
      &:disabled { opacity: 0.45; cursor: not-allowed; text-decoration: line-through; } }
    .stock { text-align: right; font-size: 0.82rem; font-weight: 700; color: var(--adm-muted); &.low { color: #a4461d; } &.none { color: #b3261e; } }
    @media (max-width: 700px) {
      .row-h { display: none; }
      .prow { grid-template-columns: minmax(0, 1fr) auto; grid-template-areas: 'who stock' 'packs packs'; row-gap: 8px; padding-block: 10px;
        .who { grid-area: who; } .packs { grid-area: packs; } .stock { grid-area: stock; } }
      .done-actions small { display: none; }
    }
    .pager { display: flex; align-items: center; justify-content: space-between; gap: 10px; padding: 8px 12px; border-top: 1px solid var(--adm-line); font-size: 0.85rem; color: var(--adm-muted);
      .pg { display: flex; gap: 4px; } button { min-width: 34px; height: 32px; border-radius: 9px; border: 1px solid var(--adm-line-strong); background: var(--adm-surface); font-weight: 700;
        &.on { background: var(--adm-accent); border-color: var(--adm-accent); color: #fff; } &:disabled { opacity: 0.4; } } }
    .none-found { padding: 40px 16px; text-align: center; color: var(--adm-muted); }

    /* Bill */
    .bill-h { display: flex; align-items: center; gap: 8px; padding: 12px 14px; border-bottom: 1px solid var(--adm-line);
      h2 { margin: 0; font-size: 1.02rem; font-weight: 800; } }
    .lines { flex: 1; min-height: 90px; overflow: auto; padding: 0 14px; }
    .line { display: grid; grid-template-columns: minmax(0, 1fr) auto 78px 22px; gap: 8px; align-items: center; padding: 8px 0; border-bottom: 1px dashed var(--adm-line);
      strong { display: block; font-size: 0.88rem; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; } small { color: var(--adm-muted); font-size: 0.76rem; }
      .err { grid-column: 1 / -1; color: #b3261e; font-size: 0.78rem; font-weight: 600; } }
    .qty { display: inline-flex; align-items: center; border: 1px solid var(--adm-line-strong); border-radius: 9px; overflow: hidden;
      button { width: 26px; height: 28px; border: 0; background: var(--adm-surface-2); font-weight: 800; }
      input { width: 34px; height: 28px; border: 0; text-align: center; font-weight: 700; outline: 0; font-size: 0.88rem; } }
    .amt { text-align: right; font-weight: 700; font-size: 0.9rem; font-variant-numeric: tabular-nums; }
    .x { border: 0; background: transparent; color: var(--adm-muted); padding: 0; &:hover { color: #b3261e; } }
    .empty { flex: 1; display: grid; place-content: center; text-align: center; padding: 20px; color: var(--adm-muted); i { font-size: 2rem; color: var(--adm-accent); opacity: 0.55; } p { margin: 6px 0 0; } }
    .foot { display: grid; gap: 9px; padding: 12px 14px; border-top: 1px solid var(--adm-line); background: var(--adm-surface-2); }
    .two { display: grid; grid-template-columns: 1fr 1fr; gap: 8px; }
    .foot .form-control { height: 36px; font-size: 0.88rem; border-radius: 10px; }
    .disc { display: flex; gap: 6px; .unit { display: inline-flex; border: 1px solid var(--adm-line-strong); border-radius: 10px; overflow: hidden; flex: none;
      button { border: 0; width: 32px; background: var(--adm-surface); font-weight: 800; &.on { background: var(--adm-accent); color: #fff; } } } }
    .sum { display: grid; grid-template-columns: 1fr auto; gap: 1px 12px; font-size: 0.84rem; color: var(--adm-muted); font-variant-numeric: tabular-nums;
      span:nth-child(even) { text-align: right; font-weight: 600; color: var(--adm-ink); }
      .total { font-size: 1.3rem; font-weight: 800; color: var(--adm-ink) !important; margin-top: 2px; } }
    .pays { display: grid; grid-template-columns: repeat(5, minmax(0, 1fr)); gap: 5px;
      button { display: flex; flex-direction: column; align-items: center; gap: 1px; padding: 6px 2px; border-radius: 10px; border: 1px solid var(--adm-line-strong); background: var(--adm-surface);
        font-weight: 700; font-size: 0.74rem; i { font-size: 1rem; } &.on { border-color: var(--adm-accent); background: var(--adm-accent); color: #fff; } } }
    .cash { display: flex; flex-wrap: wrap; gap: 6px; align-items: center;
      .form-control { flex: 1 1 120px; } .q { padding: 0 9px; height: 30px; border-radius: 99px; border: 1px solid var(--adm-line-strong); background: var(--adm-surface); font-weight: 700; font-size: 0.78rem; } }
    .change { display: flex; justify-content: space-between; font-weight: 700; font-size: 0.88rem; color: #1f6b33; &.short { color: #b3261e; } }
    .hint { margin: 0; font-size: 0.8rem; color: var(--adm-muted); }
    .issue { margin: 0; color: #b3261e; font-weight: 600; font-size: 0.82rem; }
    .go { height: 48px; font-size: 1.02rem; font-weight: 800; border-radius: 12px; }

    .off { padding: 48px 20px; text-align: center; i { font-size: 2.6rem; color: var(--adm-accent); } h2 { margin: 10px 0 6px; font-weight: 800; font-size: 1.25rem; } p { color: var(--adm-muted); margin: 0; } }
    .mobile-bar { position: sticky; bottom: 10px; z-index: 5; display: flex; justify-content: space-between; align-items: center; gap: 10px; margin-top: 12px; padding: 10px 14px;
      border-radius: 16px; background: var(--adm-accent); color: #fff; font-weight: 700; box-shadow: 0 10px 24px rgb(0 0 0 / 0.25);
      button { border: 0; border-radius: 10px; padding: 8px 14px; background: #fff; color: var(--adm-accent); font-weight: 800; }
      @media (min-width: 1100px) { display: none; } }

    /* Sale complete */
    .done-box { text-align: center; padding: 8px 6px 2px; }
    .tick { width: 76px; height: 76px; margin: 0 auto 10px; border-radius: 50%; display: grid; place-items: center; color: #fff; font-size: 2.3rem;
      background: radial-gradient(circle at 35% 30%, #57c06f, #258a3d); box-shadow: 0 10px 26px rgb(37 138 61 / 0.35); animation: pop 0.5s cubic-bezier(0.2, 1.4, 0.4, 1) both; }
    @keyframes pop { from { transform: scale(0.3); opacity: 0; } }
    .done-box h3 { margin: 0; font-weight: 800; font-size: 1.45rem; }
    .done-box .inv { color: var(--adm-muted); font-weight: 600; margin: 2px 0 14px; }
    .facts { display: grid; grid-template-columns: repeat(auto-fit, minmax(120px, 1fr)); gap: 10px; text-align: left; margin-bottom: 14px;
      div { padding: 10px 12px; border-radius: 12px; background: var(--adm-surface-2); border: 1px solid var(--adm-line); }
      span { display: block; font-size: 0.74rem; font-weight: 800; text-transform: uppercase; letter-spacing: 0.04em; color: var(--adm-muted); }
      strong { font-size: 1.15rem; font-variant-numeric: tabular-nums; } }
    .give { display: flex; justify-content: space-between; align-items: center; padding: 14px 16px; border-radius: 14px; margin-bottom: 14px; text-align: left;
      background: #eef7ee; border: 1px solid #cfe7d2; font-weight: 700; strong { font-size: 1.7rem; color: #1f6b33; }
      &.later { background: #fff4de; border-color: #f2d49a; strong { font-size: 1.1rem; color: #8a5300; } } }
    .mail { display: flex; gap: 8px; .form-control { height: 46px; border-radius: 12px; } .btn { height: 46px; min-width: 80px; border-radius: 12px; font-weight: 800; } }
    .mail-note { margin: 0; font-size: 0.86rem; font-weight: 600; color: #1f6b33; &.bad { color: #b3261e; } }
    .done-actions { display: grid; grid-template-columns: 1fr 1fr; gap: 8px; .btn { height: 46px; font-weight: 800; border-radius: 12px; } .wide { grid-column: 1 / -1; } }
    @media (prefers-reduced-motion: reduce) { .tick { animation: none; } }
  `],
  template: `
    <div class="container-fluid">
      <div class="head">
        <div>
          <h1>Counter sale</h1>
          <p>Bill a customer at the store. Saved as a Store order, kept apart from online orders.</p>
        </div>
        <a class="btn btn-outline-secondary" routerLink="/orders" [queryParams]="{ source: 'Store' }"><i class="bi bi-clock-history me-1"></i>Store sales</a>
      </div>

      @if (status(); as st) {
        @if (!st.allowed) {
          <div class="pane off">
            <i class="bi bi-shop-window"></i>
            <h2>You don't have access to Counter Sale</h2>
            <p>Ask the Super Admin to give it to you under Menu Access.</p>
          </div>
        } @else {
          <div class="pos">
            <!-- Products -->
            <section class="pane" aria-label="Products">
              <div class="tools">
                <div class="search"><i class="bi bi-upc-scan"></i>
                  <input #search class="form-control" type="search" placeholder="Search a product, or scan its code and press Enter" aria-label="Search products"
                         [ngModel]="q()" (ngModelChange)="q.set($event); page.set(1)" (keydown.enter)="addFirst()" autocomplete="off">
                </div>
                @if (categories().length > 1) {
                  <select class="form-select" aria-label="Category" [ngModel]="category()" (ngModelChange)="category.set($event); page.set(1)">
                    <option value="">All categories</option>
                    @for (c of categories(); track c) { <option [value]="c">{{ c }}</option> }
                  </select>
                }
              </div>
              <div class="row-h" aria-hidden="true"><span>Product</span><span>Tap a pack to add it</span><span class="text-end">Stock</span></div>
              <div class="rows">
                @for (p of pageItems(); track p.id) {
                  <div class="prow" [class.out]="left(p) <= 0">
                    <div class="who">
                      @if (p.imageUrl) { <img [src]="p.imageUrl" alt="" loading="lazy"> } @else { <span class="ph"><i class="bi bi-box-seam"></i></span> }
                      <div><strong [title]="p.name">{{ p.name }}</strong><small>{{ p.sku }}{{ p.category ? ' · ' + p.category : '' }}{{ p.taxRate ? ' · GST ' + p.taxRate + '%' : '' }}</small></div>
                    </div>
                    <div class="packs">
                      @if (p.packs.length) {
                        @for (k of p.packs; track k.name) {
                          <button type="button" class="pk" (click)="add(p, k.name)" [disabled]="packLeft(p, k.name) <= 0" [attr.aria-label]="'Add ' + p.name + ' ' + k.name">
                            {{ k.name }} <b>{{ k.price | rupee }}</b>@if (onBill(p.id, k.name); as n) { <span class="n">{{ n }}</span> }</button>
                        }
                      } @else {
                        <button type="button" class="pk" (click)="add(p, null)" [disabled]="left(p) <= 0" [attr.aria-label]="'Add ' + p.name">
                          <i class="bi bi-plus-lg"></i> Add <b>{{ p.price | rupee }}</b>@if (onBill(p.id, null); as n) { <span class="n">{{ n }}</span> }</button>
                      }
                    </div>
                    <span class="stock" [class.low]="left(p) > 0 && left(p) <= 3" [class.none]="left(p) <= 0">{{ left(p) <= 0 ? 'Out' : left(p) + ' left' }}</span>
                  </div>
                } @empty {
                  <p class="none-found">{{ loading() ? 'Loading products…' : loadError() || 'No product matches.' }}</p>
                }
              </div>
              <div class="pager">
                <span>{{ shown().length ? (from() + '–' + to() + ' of ' + shown().length) : '0 products' }}</span>
                @if (pages() > 1) {
                  <div class="pg" role="navigation" aria-label="Product pages">
                    <button type="button" (click)="page.set(page() - 1)" [disabled]="page() <= 1" aria-label="Previous page"><i class="bi bi-chevron-left"></i></button>
                    @for (n of pageNumbers(); track n) { <button type="button" [class.on]="n === page()" [attr.aria-current]="n === page() ? 'page' : null" (click)="page.set(n)">{{ n }}</button> }
                    <button type="button" (click)="page.set(page() + 1)" [disabled]="page() >= pages()" aria-label="Next page"><i class="bi bi-chevron-right"></i></button>
                  </div>
                }
              </div>
            </section>

            <!-- Bill -->
            <section class="pane" #billPane aria-label="Bill">
              <div class="bill-h">
                <i class="bi bi-receipt"></i><h2>Bill</h2>
                @if (lines().length) {
                  <span class="muted">· {{ itemCount() }} item{{ itemCount() === 1 ? '' : 's' }}</span>
                  <button type="button" class="btn btn-sm btn-link text-danger ms-auto p-0" (click)="clear()">Clear</button>
                }
              </div>

              @if (!lines().length) {
                <div class="empty"><i class="bi bi-cart-plus"></i><p>Tap a pack, or scan a product code,<br>to start the bill.</p></div>
              } @else {
                <div class="lines">
                  @for (l of lines(); track l.productId + (l.size ?? ''); let i = $index) {
                    <div class="line">
                      <div><strong>{{ product(l.productId)?.name }}</strong>
                        <small>{{ l.size ? l.size + ' · ' : '' }}{{ unitPrice(l) | rupee }}@if (quoteLine(i)?.taxRate) { + {{ quoteLine(i)!.taxRate }}% GST }</small></div>
                      <span class="qty">
                        <button type="button" (click)="setQty(i, l.quantity - 1)" aria-label="One less">−</button>
                        <input type="text" inputmode="numeric" [ngModel]="l.quantity" (ngModelChange)="setQty(i, +$event || 0)" [attr.aria-label]="'Quantity of ' + product(l.productId)?.name">
                        <button type="button" (click)="setQty(i, l.quantity + 1)" aria-label="One more">+</button>
                      </span>
                      <span class="amt">{{ (quoteLine(i)?.lineTotal ?? unitPrice(l) * l.quantity) | rupee }}</span>
                      <button type="button" class="x" (click)="remove(i)" aria-label="Remove"><i class="bi bi-x-lg"></i></button>
                      @if (quoteLine(i)?.problem; as pr) { <span class="err">{{ pr }}</span> }
                    </div>
                  }
                </div>

                <div class="foot">
                  <div class="two">
                    <input class="form-control" inputmode="tel" maxlength="16" placeholder="Customer phone" aria-label="Customer phone" [ngModel]="customerPhone()" (ngModelChange)="customerPhone.set($event); save()">
                    <input class="form-control" maxlength="200" placeholder="Customer name" aria-label="Customer name" [ngModel]="customerName()" (ngModelChange)="customerName.set($event); save()">
                  </div>
                  <div class="two">
                    <div class="disc">
                      <span class="unit" role="radiogroup" aria-label="Discount in">
                        <button type="button" role="radio" [class.on]="discountIn() === 'rs'" [attr.aria-checked]="discountIn() === 'rs'" (click)="discountIn.set('rs'); requote()">₹</button>
                        <button type="button" role="radio" [class.on]="discountIn() === 'pct'" [attr.aria-checked]="discountIn() === 'pct'" (click)="discountIn.set('pct'); requote()">%</button>
                      </span>
                      <input class="form-control" inputmode="decimal" placeholder="Discount" aria-label="Discount" [ngModel]="discount()" (ngModelChange)="discount.set($event); requote()">
                    </div>
                    <input class="form-control" maxlength="500" placeholder="Note (optional)" aria-label="Note" [ngModel]="notes()" (ngModelChange)="notes.set($event); save()">
                  </div>

                  <div class="sum" [style.opacity]="quoting() ? 0.6 : 1" aria-live="polite">
                    @if (quote(); as qt) {
                      <span>Items</span><span>{{ qt.subTotal | rupee }}</span>
                      @if (qt.cgst) { <span>CGST + SGST</span><span>{{ qt.cgst + qt.sgst | rupee }}</span> }
                      @if (qt.igst) { <span>IGST</span><span>{{ qt.igst | rupee }}</span> }
                      @if (qt.discount) { <span>Discount</span><span>− {{ qt.discount | rupee }}</span> }
                      <span class="total">Total</span><span class="total">{{ qt.total | rupee }}</span>
                    } @else { <span class="total">Total</span><span class="total">…</span> }
                  </div>

                  <div class="pays" role="radiogroup" aria-label="Paid by">
                    @for (m of methods; track m.code) {
                      <button type="button" role="radio" [class.on]="method() === m.code" [attr.aria-checked]="method() === m.code" (click)="method.set(m.code); save()">
                        <i class="bi bi-{{ m.icon }}"></i>{{ m.label }}</button>
                    }
                  </div>
                  @if (method() === 'Cash') {
                    <div class="cash">
                      <input class="form-control" inputmode="decimal" placeholder="Cash received" aria-label="Cash received" [ngModel]="received()" (ngModelChange)="received.set($event)">
                      @for (a of quickAmounts(); track a) { <button type="button" class="q" (click)="received.set('' + a)">{{ a === quote()?.total ? 'Exact' : (a | rupee) }}</button> }
                    </div>
                    @if (receivedNum() > 0 && quote(); as qt) {
                      <div class="change" [class.short]="receivedNum() < qt.total"><span>{{ receivedNum() < qt.total ? 'Short by' : 'Change to give' }}</span>
                        <span>{{ (receivedNum() < qt.total ? qt.total - receivedNum() : receivedNum() - qt.total) | rupee }}</span></div>
                    }
                  } @else if (method() !== 'PayLater') {
                    <input class="form-control" maxlength="100" [placeholder]="refLabel() + ' (optional)'" [attr.aria-label]="refLabel()" [ngModel]="reference()" (ngModelChange)="reference.set($event)">
                  } @else {
                    <p class="hint"><i class="bi bi-info-circle me-1"></i>Saved as not paid. Needs the customer's name and phone; mark it paid from the order later.</p>
                  }

                  @if (issue()) { <p class="issue" role="status"><i class="bi bi-info-circle me-1"></i>{{ issue() }}</p> }
                  @if (error()) { <p class="issue" role="alert"><i class="bi bi-exclamation-triangle me-1"></i>{{ error() }}</p> }
                  <button type="button" class="btn btn-primary go" (click)="complete()" [disabled]="!!issue() || saving() || quoting() || !quote()">
                    <i class="bi bi-check2-circle me-1"></i>{{ saving() ? 'Saving…' : 'Complete sale' + (quote() ? ' · ' + money(quote()!.total) : '') }}</button>
                </div>
              }
            </section>
          </div>

          @if (lines().length) {
            <div class="mobile-bar">
              <span>{{ itemCount() }} item{{ itemCount() === 1 ? '' : 's' }} · {{ (quote()?.total ?? 0) | rupee }}</span>
              <button type="button" (click)="toBill()">View bill</button>
            </div>
          }
        }
      } @else {
        <div class="pane off"><span class="spinner-border text-secondary m-auto"></span></div>
      }
    </div>

    <!-- Sale complete -->
    @if (done(); as d) {
      <div class="modal d-block" tabindex="-1" role="dialog" aria-modal="true" aria-labelledby="sale-done" style="background: rgb(36 10 22 / 0.55)">
        <div class="modal-dialog modal-dialog-centered adm-dialog" style="--w: 520px">
          <div class="modal-content">
            <div class="modal-body done-box">
              <div class="tick" aria-hidden="true"><i class="bi bi-check-lg"></i></div>
              <h3 id="sale-done">{{ d.duplicate ? 'Already saved' : 'Sale complete' }}</h3>
              <p class="inv">INV-{{ d.orderNumber }}</p>
              <div class="facts">
                <div><span>Total</span><strong>{{ d.total | rupee }}</strong></div>
                <div><span>Paid by</span><strong>{{ payName(d.method) }}</strong></div>
                @if (d.customer || d.phone) { <div><span>Customer</span><strong style="font-size: 0.98rem">{{ d.customer || d.phone }}</strong></div> }
              </div>
              @if (d.change > 0) {
                <div class="give"><span>Give change<br><small class="fw-normal muted">from {{ d.received | rupee }}</small></span><strong>{{ d.change | rupee }}</strong></div>
              } @else if (d.method === 'PayLater') {
                <div class="give later"><span>Not paid yet</span><strong>Collect {{ d.total | rupee }} later</strong></div>
              }
              @if (error()) { <p class="issue mb-2">{{ error() }}</p> }
              <div class="done-actions">
                <button type="button" class="btn btn-primary" (click)="showBill(d.orderId)" [disabled]="billBusy()"><i class="bi bi-printer me-1"></i>{{ billBusy() ? 'Opening…' : 'Print bill' }}</button>
                @if (d.phone) {
                  <button type="button" class="btn btn-outline-success" (click)="whatsApp(d)" [disabled]="billBusy()"><i class="bi bi-whatsapp me-1"></i>WhatsApp bill</button>
                } @else {
                  <a class="btn btn-outline-secondary" [routerLink]="['/orders', d.orderId]"><i class="bi bi-box-arrow-up-right me-1"></i>Open order</a>
                }
                <button type="button" class="btn btn-outline-secondary wide" (click)="toggleMail()" [attr.aria-expanded]="mailOpen()"><i class="bi bi-envelope me-1"></i>Email bill</button>
                @if (mailOpen()) {
                  <form class="mail wide" (ngSubmit)="sendMail(d.orderId)">
                    <input #mailBox class="form-control" type="email" name="to" maxlength="150" placeholder="customer@example.com" aria-label="Customer's email"
                           [ngModel]="mailTo()" (ngModelChange)="mailTo.set($event)" autocomplete="off">
                    <button type="submit" class="btn btn-primary" [disabled]="mailBusy() || !mailTo().trim()">
                      @if (mailBusy()) { <span class="spinner-border spinner-border-sm"></span> } @else { Send }</button>
                  </form>
                  @if (mailNote(); as n) { <p class="mail-note wide" [class.bad]="!n.ok" role="status">{{ n.text }}</p> }
                }
                <button #newSaleBtn type="button" class="btn btn-outline-primary wide" (click)="newSale()"><i class="bi bi-plus-lg me-1"></i>New sale <small class="fw-normal">(Enter)</small></button>
              </div>
            </div>
          </div>
        </div>
      </div>
    }

    @if (bill(); as b) { <app-bill-preview [bill]="b" (closed)="bill.set(null)" /> }
  `
})
export class CounterSaleComponent implements OnInit {
  private readonly service = inject(CounterSaleService);

  readonly methods: { code: CounterPayMethod; label: string; icon: string }[] = [
    { code: 'Cash', label: 'Cash', icon: 'cash-stack' }, { code: 'UPI', label: 'UPI', icon: 'phone' }, { code: 'Card', label: 'Card', icon: 'credit-card' },
    { code: 'Bank', label: 'Bank', icon: 'bank' }, { code: 'PayLater', label: 'Pay later', icon: 'hourglass-split' },
  ];

  readonly search = viewChild<ElementRef<HTMLInputElement>>('search');
  readonly billPane = viewChild<ElementRef<HTMLElement>>('billPane');
  readonly newSaleBtn = viewChild<ElementRef<HTMLButtonElement>>('newSaleBtn');

  readonly status = this.service.status;
  readonly products = signal<CounterProduct[]>([]);
  readonly loading = signal(false);
  readonly loadError = signal('');
  readonly q = signal('');
  readonly category = signal('');
  readonly page = signal(1);
  readonly pageSize = signal(8);

  readonly lines = signal<Line[]>([]);
  readonly customerName = signal('');
  readonly customerPhone = signal('');
  readonly discountIn = signal<'rs' | 'pct'>('rs');
  readonly discount = signal('');
  readonly method = signal<CounterPayMethod>('Cash');
  readonly received = signal('');
  readonly reference = signal('');
  readonly notes = signal('');
  private key = newKey();

  readonly quote = signal<CounterQuote | null>(null);
  readonly quoting = signal(false);
  readonly saving = signal(false);
  readonly error = signal('');
  readonly done = signal<Completed | null>(null);
  readonly bill = signal<OrderBill | null>(null);
  readonly billBusy = signal(false);
  private readonly quotes = new Subject<void>();

  readonly categories = computed(() => [...new Set(this.products().map(p => p.category).filter((c): c is string => !!c))].sort());
  readonly shown = computed(() => {
    const q = this.q().trim().toLowerCase();
    return this.products().filter(p => (!this.category() || p.category === this.category())
      && (!q || p.name.toLowerCase().includes(q) || p.sku.toLowerCase().includes(q)));
  });
  readonly pages = computed(() => Math.max(1, Math.ceil(this.shown().length / this.pageSize())));
  readonly pageItems = computed(() => {
    const page = Math.min(this.page(), this.pages());
    return this.shown().slice((page - 1) * this.pageSize(), page * this.pageSize());
  });
  readonly from = computed(() => (Math.min(this.page(), this.pages()) - 1) * this.pageSize() + 1);
  readonly to = computed(() => Math.min(this.from() + this.pageSize() - 1, this.shown().length));
  /** Up to five page numbers around the current page. */
  readonly pageNumbers = computed(() => {
    const total = this.pages(), now = Math.min(this.page(), total);
    const start = Math.max(1, Math.min(now - 2, total - 4));
    return Array.from({ length: Math.min(5, total) }, (_, i) => start + i);
  });
  readonly itemCount = computed(() => this.lines().reduce((t, l) => t + l.quantity, 0));
  readonly receivedNum = computed(() => Number(String(this.received()).replace(/[,\s₹]/g, '')) || 0);
  readonly refLabel = computed(() => ({ UPI: 'UPI reference', Card: 'Card slip no.', Bank: 'Bank reference / UTR' } as Record<string, string>)[this.method()] ?? 'Reference');
  readonly quickAmounts = computed(() => {
    const total = this.quote()?.total ?? 0;
    if (!total) return [];
    const up = (step: number) => Math.ceil(total / step) * step;
    return [...new Set([total, up(100), up(500), up(2000)])].filter(a => a >= total).slice(0, 4);
  });
  /** What still stops the sale, in words. */
  readonly issue = computed(() => {
    const q = this.quote();
    if (q?.problems.length) return q.problems[0];
    if (this.discount() && isNaN(Number(this.discount()))) return 'Enter the discount as a number.';
    const phone = this.customerPhone().replace(/\D/g, '');
    if (phone && !(phone.length === 10 || (phone.length === 12 && phone.startsWith('91')))) return 'Enter a 10-digit phone number, or leave it empty.';
    if (this.method() === 'PayLater' && (!this.customerName().trim() || !phone)) return 'For pay later, enter the customer\'s name and phone.';
    if (this.method() === 'Cash' && q && this.receivedNum() > 0 && this.receivedNum() < q.total) return 'The cash received is less than the total.';
    return '';
  });

  money = rupee;
  payName = payLabel;

  constructor() {
    this.quotes.pipe(
      debounceTime(250),
      switchMap(() => {
        if (!this.lines().length) { this.quote.set(null); return of(null); }
        this.quoting.set(true);
        return this.service.quote(this.request()).pipe(catchError(e => { this.error.set(problem(e)); return of(null); }));
      })
    ).subscribe(q => { this.quoting.set(false); if (q) { this.quote.set(q); this.error.set(''); } });

    // Keep the bill in progress through a reload.
    effect(() => {
      this.lines();
      untracked(() => this.save());
    });
    this.fitRows();
  }

  ngOnInit(): void {
    this.restore();
    this.service.loadStatus().subscribe({
      next: s => { if (s.allowed) this.loadProducts(); },
      error: e => { this.status.set({ allowed: false }); this.loadError.set(problem(e)); }
    });
  }

  /** As many product rows as fit, so the list never needs scrolling on a laptop. */
  @HostListener('window:resize')
  fitRows(): void {
    const rows = window.innerWidth >= 1100 ? Math.floor((window.innerHeight - 190 - 160) / 59) : 8;
    this.pageSize.set(Math.max(4, Math.min(rows, 15)));
  }

  /** Enter starts the next sale while the confirmation is showing. */
  @HostListener('document:keydown.enter', ['$event'])
  onEnter(event: Event): void {
    const on = event.target as HTMLElement | null;
    if (on?.closest('button, a') && on !== this.newSaleBtn()?.nativeElement) return; // Enter presses the focused button itself
    if (on?.closest('input, textarea, select, form')) return; // Enter in the email box sends the email
    if (this.done() && !this.bill()) {
      event.preventDefault();
      this.newSale();
    }
  }

  private loadProducts(): void {
    this.loading.set(true);
    this.service.products().subscribe({
      next: list => { this.products.set(list); this.loading.set(false); this.requote(); this.focusSearch(); },
      error: e => { this.loading.set(false); this.loadError.set(problem(e)); }
    });
  }

  product(id: string): CounterProduct | undefined {
    return this.products().find(p => p.id === id);
  }

  onBill(productId: string, size: string | null): number {
    return this.lines().find(l => l.productId === productId && l.size === size)?.quantity ?? 0;
  }

  /** Units of the product still free to sell, after what is on the bill. */
  left(p: CounterProduct): number {
    return p.stock - this.lines().filter(l => l.productId === p.id).reduce((t, l) => t + l.quantity, 0);
  }

  packLeft(p: CounterProduct, pack: string): number {
    const k = p.packs.find(x => x.name === pack);
    return Math.min((k?.stock ?? 0) - this.onBill(p.id, pack), this.left(p));
  }

  unitPrice(l: Line): number {
    const p = this.product(l.productId);
    if (!p) return 0;
    return l.size ? (p.packs.find(k => k.name === l.size)?.price ?? p.price) : p.price;
  }

  quoteLine(i: number) {
    const q = this.quote();
    const l = this.lines()[i];
    return q?.lines[i] && q.lines[i].productId === l?.productId ? q.lines[i] : null;
  }

  /** Enter in the search box: a scanned code that matches one product adds it straight away. */
  addFirst(): void {
    const q = this.q().trim().toLowerCase();
    if (!q) return;
    const exact = this.products().find(p => p.sku.toLowerCase() === q);
    const target = exact ?? (this.shown().length === 1 ? this.shown()[0] : null);
    if (!target) return;
    const packs = target.packs.filter(k => this.packLeft(target, k.name) > 0);
    if (target.packs.length && packs.length !== 1) { this.q.set(target.sku); return; } // several packs: the row shows them to pick from
    this.add(target, target.packs.length ? packs[0].name : null);
    this.q.set('');
  }

  add(p: CounterProduct, size: string | null): void {
    this.lines.update(list => {
      const i = list.findIndex(l => l.productId === p.id && l.size === size);
      if (i >= 0) return list.map((l, j) => j === i ? { ...l, quantity: l.quantity + 1 } : l);
      return [...list, { productId: p.id, size, quantity: 1 }];
    });
    this.requote();
    this.focusSearch();
  }

  setQty(i: number, quantity: number): void {
    if (quantity <= 0) return this.remove(i);
    this.lines.update(list => list.map((l, j) => j === i ? { ...l, quantity: Math.min(Math.floor(quantity), 1000) } : l));
    this.requote();
  }

  remove(i: number): void {
    this.lines.update(list => list.filter((_, j) => j !== i));
    this.requote();
  }

  clear(): void {
    this.lines.set([]);
    this.resetForm();
    this.requote();
  }

  requote(): void {
    this.save();
    this.quotes.next();
  }

  private request() {
    const d = Number(this.discount()) || 0;
    return {
      items: this.lines().map(l => ({ productId: l.productId, size: l.size, quantity: l.quantity })),
      customerName: this.customerName().trim() || null, customerPhone: this.customerPhone().trim() || null,
      discountAmount: this.discountIn() === 'rs' ? Math.round(d * 100) / 100 : 0,
      discountPercent: this.discountIn() === 'pct' && d ? d : null,
      paymentMethod: this.method(),
      paymentReference: this.reference().trim() || null,
      amountReceived: this.method() === 'Cash' && this.receivedNum() > 0 ? this.receivedNum() : null,
      notes: this.notes().trim() || null,
      key: this.key
    };
  }

  complete(): void {
    if (this.issue() || this.saving()) return;
    this.saving.set(true);
    this.error.set('');
    const total = this.quote()?.total ?? 0;
    const method = this.method();
    const received = method === 'Cash' ? this.receivedNum() : 0;
    const customer = this.customerName().trim();
    const phone = this.customerPhone().replace(/\D/g, '');
    this.service.create(this.request()).subscribe({
      next: r => {
        this.saving.set(false);
        this.done.set({ ...r, method, received, change: received > total ? received - total : 0, customer, phone });
        this.lines.set([]);
        this.resetForm();
        this.quote.set(null);
        sessionStorage.removeItem(DRAFT_KEY);
        this.loadProducts();
        setTimeout(() => this.newSaleBtn()?.nativeElement.focus());
      },
      error: e => { this.saving.set(false); this.error.set(problem(e)); this.requote(); }
    });
  }

  showBill(orderId: string): void {
    this.loadBill(orderId, b => this.bill.set(b));
  }

  /** The bill as a WhatsApp message to the customer's phone. */
  whatsApp(d: Completed): void {
    const win = window.open('', '_blank');
    this.loadBill(d.orderId, b => {
      const to = d.phone.length === 10 ? '91' + d.phone : d.phone;
      const url = `https://wa.me/${to}?text=${encodeURIComponent(billText(b))}`;
      if (win) win.location.href = url; else window.open(url, '_blank');
    }, () => win?.close());
  }

  private loadBill(orderId: string, then: (b: OrderBill) => void, failed?: () => void): void {
    this.billBusy.set(true);
    this.service.bill(orderId).subscribe({
      next: b => { this.billBusy.set(false); then(b); },
      error: e => { this.billBusy.set(false); this.error.set(problem(e)); failed?.(); }
    });
  }

  // ---- Emailing the bill: only when asked, never on its own
  readonly mailOpen = signal(false);
  readonly mailTo = signal('');
  readonly mailBusy = signal(false);
  readonly mailNote = signal<{ ok: boolean; text: string } | null>(null);
  readonly mailBox = viewChild<ElementRef<HTMLInputElement>>('mailBox');

  toggleMail(): void {
    this.mailOpen.set(!this.mailOpen());
    this.mailNote.set(null);
    if (this.mailOpen()) setTimeout(() => this.mailBox()?.nativeElement.focus());
  }

  sendMail(orderId: string): void {
    const to = this.mailTo().trim();
    if (!to || this.mailBusy()) return;
    this.mailBusy.set(true);
    this.mailNote.set(null);
    this.service.emailBill(orderId, to).subscribe({
      next: text => { this.mailBusy.set(false); this.mailNote.set({ ok: true, text }); },
      error: e => { this.mailBusy.set(false); this.mailNote.set({ ok: false, text: problem(e) }); }
    });
  }

  newSale(): void {
    this.mailOpen.set(false); this.mailTo.set(''); this.mailNote.set(null);
    this.done.set(null);
    this.error.set('');
    this.focusSearch();
  }

  toBill(): void {
    this.billPane()?.nativeElement.scrollIntoView({ behavior: 'smooth', block: 'start' });
  }

  private focusSearch(): void {
    // Not on phones: the keyboard would cover the list after every tap.
    if (window.innerWidth >= 1100) setTimeout(() => this.search()?.nativeElement.focus());
  }

  private resetForm(): void {
    this.customerName.set(''); this.customerPhone.set('');
    this.discount.set(''); this.discountIn.set('rs'); this.method.set('Cash'); this.received.set(''); this.reference.set(''); this.notes.set('');
    this.key = newKey();
  }

  save(): void {
    if (!this.lines().length) { sessionStorage.removeItem(DRAFT_KEY); return; }
    sessionStorage.setItem(DRAFT_KEY, JSON.stringify({
      lines: this.lines(), name: this.customerName(), phone: this.customerPhone(),
      discountIn: this.discountIn(), discount: this.discount(), method: this.method(), notes: this.notes(), key: this.key
    }));
  }

  private restore(): void {
    try {
      const d = JSON.parse(sessionStorage.getItem(DRAFT_KEY) ?? 'null');
      if (!d?.lines?.length) return;
      this.lines.set(d.lines);
      this.customerName.set(d.name ?? ''); this.customerPhone.set(d.phone ?? '');
      this.discountIn.set(d.discountIn ?? 'rs'); this.discount.set(d.discount ?? ''); this.method.set(d.method ?? 'Cash'); this.notes.set(d.notes ?? '');
      if (d.key) this.key = d.key;
    } catch { sessionStorage.removeItem(DRAFT_KEY); }
  }
}
