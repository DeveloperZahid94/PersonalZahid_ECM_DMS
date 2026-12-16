import { ChangeDetectionStrategy, Component, OnInit, computed, inject } from '@angular/core';
import { Router, RouterLink } from '@angular/router';
import { CartItemDto } from '../../../core/models';
import { AuthService } from '../../../core/services/auth.service';
import { CartService } from '../../../core/services/cart.service';
import { ShopCatalogService } from '../../../core/services/shop-catalog.service';
import { ThemeService } from '../../../core/services/theme.service';
import { PromoBoxComponent } from '../../../shared/shop/promo-box.component';
import { RupeePipe } from '../../../shared/shop/rupee.pipe';
import { tintOf } from '../../../shared/shop/tint';
import { TotalsComponent } from '../../../shared/shop/totals.component';

@Component({
  selector: 'app-cart',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [RouterLink, PromoBoxComponent, RupeePipe, TotalsComponent],
  template: `
    <div class="sh-wrap sh-page">
      <div class="sh-head">
        <h1 class="sh-h1">Your bag</h1>
        @if (!cart.isEmpty()) { <button type="button" class="sh-link empty" (click)="clear()">Empty the bag</button> }
      </div>

      @if (cart.isEmpty()) {
        <div class="sh-empty">
          <img src="nuts/whole-cashews.webp" alt="">
          <h2 class="sh-h2">Nothing in here yet</h2>
          <p>Pick a pack size on any product and tap the plus to add it.</p>
          <a class="sh-btn sh-btn--lg" routerLink="/shop/products">Browse the shop</a>
        </div>
      } @else {
        <div class="sh-split">
          <section aria-label="Items">
            @for (item of cart.cartItems(); track item.id) {
              <div class="sh-line" [class]="tint(item)">
                @if (item.productImage) { <img [src]="item.productImage" alt=""> } @else { <span class="sh-noimg"><i class="bi bi-image" aria-hidden="true"></i></span> }
                <div>
                  <p class="name">@if (slug(item); as s) { <a [routerLink]="['/shop/product', s]">{{ item.productName }}</a> } @else { {{ item.productName }} }</p>
                  <p class="meta">{{ item.size }}{{ item.size && item.color ? ', ' : '' }}{{ item.color }}@if (item.size || item.color) {, }{{ item.productPrice | rupee }} each</p>
                  <div class="tools">
                    <span class="sh-qty">
                      <button type="button" (click)="setQuantity(item, item.quantity - 1)" [disabled]="item.quantity <= 1" [attr.aria-label]="'One less ' + item.productName"><i class="bi bi-dash" aria-hidden="true"></i></button>
                      <output>{{ item.quantity }}</output>
                      <button type="button" (click)="setQuantity(item, item.quantity + 1)" [disabled]="item.quantity >= item.stockAvailable" [attr.aria-label]="'One more ' + item.productName"><i class="bi bi-plus" aria-hidden="true"></i></button>
                    </span>
                    <button type="button" class="sh-link" (click)="remove(item)">Remove</button>
                  </div>
                </div>
                <p class="price">{{ item.subtotal | rupee }}</p>
              </div>
            }
          </section>

          <aside class="sh-panel sh-panel--wash sh-stack sh-stick" aria-label="Summary">
            @if (freeFrom() > 0) {
              <div class="sh-goal" [class.done]="toFree() === 0">
                <span>@if (toFree() > 0) { Add <strong>{{ toFree() | rupee }}</strong> more for free delivery } @else { <i class="bi bi-check-circle-fill" aria-hidden="true"></i> Your delivery is free }</span>
                <div><span [style.width.%]="progress()"></span></div>
              </div>
            }
            <app-totals [subtotal]="cart.totalAmount()" [delivery]="delivery()" [taxes]="[{ label: 'Estimated GST', amount: tax() }]" [discount]="cart.appliedPromo()?.discountAmount ?? 0" [code]="cart.appliedPromo()?.code" [total]="total()" />
            @if (cart.hasActivePromo()) { <app-promo-box /> }
            <button type="button" class="sh-btn sh-btn--lg sh-btn--block" (click)="checkout()">Check out</button>
            <a class="sh-more" routerLink="/shop/products">Keep shopping <i class="bi bi-arrow-right" aria-hidden="true"></i></a>
          </aside>
        </div>
      }
    </div>
  `,
  styles: `
    :host { display: block; }
    .sh-line { padding-block: 1.25rem; }
    .sh-line:first-child { padding-top: 0; }
    .tools { display: flex; flex-wrap: wrap; align-items: center; gap: 0.25rem 0.85rem; margin-top: 0.75rem; }
    .tools .sh-link { min-height: 44px; color: var(--sh-muted); font-weight: 550; }
    .tools .sh-link:hover { color: var(--sh-bad); }
    .sh-more { justify-self: center; }
    .empty { min-height: 44px; }
    @media (min-width: 640px) {
      .sh-line { grid-template-columns: 112px minmax(0, 1fr) auto; gap: 0.25rem 1.5rem; }
      .sh-line > img, .sh-line > .sh-noimg { width: 112px; height: 112px; border-radius: 20px; }
      .name { font-size: 1.1rem; }
      .price { font-size: 1.1rem; }
    }
  `,
})
export class CartComponent implements OnInit {
  protected readonly cart = inject(CartService);
  private readonly auth = inject(AuthService);
  private readonly catalog = inject(ShopCatalogService);
  private readonly theme = inject(ThemeService).theme;
  private readonly router = inject(Router);

  protected readonly freeFrom = computed(() => this.theme()?.freeShippingThreshold ?? 500);
  protected readonly toFree = computed(() => Math.max(0, this.freeFrom() - this.cart.totalAmount()));
  protected readonly progress = computed(() => Math.min(100, (this.cart.totalAmount() / this.freeFrom()) * 100));
  protected readonly delivery = computed(() => (this.freeFrom() > 0 && this.toFree() === 0 ? 0 : (this.theme()?.shippingCharge ?? 50)));
  /** The CGST/SGST or IGST split needs an address, so here it is one estimate. */
  protected readonly tax = computed(() => {
    const sum = this.cart.cartItems().reduce((t, i) => {
      const rate = i.isTaxable === false ? 0 : Math.max(0, Number(i.taxRatePercent ?? 0));
      return t + (i.productPrice * i.quantity * rate) / 100;
    }, 0);
    return Math.round(sum * 100) / 100;
  });
  protected readonly total = computed(() =>
    Math.max(0, this.cart.totalAmount() + this.delivery() + this.tax() - (this.cart.appliedPromo()?.discountAmount ?? 0)),
  );

  protected readonly tint = (item: CartItemDto) => tintOf(item.productName);
  protected readonly slug = (item: CartItemDto) => this.catalog.products().find((p) => p.id === item.productId)?.slug;

  ngOnInit(): void {
    this.cart.loadCart().subscribe(() => this.cart.refreshActivePromo());
  }

  protected setQuantity(item: CartItemDto, quantity: number): void {
    this.cart.updateQuantity(item.id, quantity).subscribe(() => this.cart.refreshActivePromo());
  }

  protected remove(item: CartItemDto): void {
    this.cart.removeItem(item.id).subscribe(() => this.cart.refreshActivePromo());
  }

  protected clear(): void {
    if (confirm('Remove everything from your bag?')) this.cart.clearCart().subscribe();
  }

  protected checkout(): void {
    void this.router.navigate([this.auth.isAuthenticated() ? '/shop/checkout' : '/shop/checkout-options']);
  }
}
