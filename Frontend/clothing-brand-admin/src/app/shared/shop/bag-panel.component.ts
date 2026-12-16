import { A11yModule } from '@angular/cdk/a11y';
import { ChangeDetectionStrategy, Component, computed, inject } from '@angular/core';
import { Router, RouterLink } from '@angular/router';
import { CartItemDto } from '../../core/models';
import { AuthService, CartService } from '../../core/services';
import { ThemeService } from '../../core/services/theme.service';
import { RupeePipe } from './rupee.pipe';
import { tintOf } from './tint';

/** The bag, over any page: a side panel on wide screens, a bottom sheet on phones. */
@Component({
  selector: 'app-bag-panel',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [A11yModule, RouterLink, RupeePipe],
  host: { '(document:keydown.escape)': 'close()' },
  template: `
    @if (cart.bagOpen()) {
      <div class="scrim" (click)="close()"></div>
      <aside class="panel" role="dialog" aria-modal="true" aria-labelledby="bag-title" cdkTrapFocus cdkTrapFocusAutoCapture>
        <header>
          <h2 id="bag-title" class="sh-h3">Your bag @if (cart.totalItems()) { <span class="sh-muted">({{ cart.totalItems() }})</span> }</h2>
          <button type="button" class="sh-icon" (click)="close()" aria-label="Close bag"><i class="bi bi-x-lg" aria-hidden="true"></i></button>
        </header>

        @if (cart.isEmpty()) {
          <div class="sh-empty">
            <i class="bi bi-bag" aria-hidden="true"></i>
            <h3 class="sh-h3">Nothing in here yet</h3>
            <p>Pick a pack size on any product and tap the plus to add it.</p>
            <a class="sh-btn" routerLink="/shop/products" (click)="close()">Browse the shop</a>
          </div>
        } @else {
          @if (freeFrom() > 0) {
            <div class="sh-goal" [class.done]="toFree() === 0">
              <span>@if (toFree() > 0) { Add <strong>{{ toFree() | rupee }}</strong> more for free delivery } @else { <i class="bi bi-check-circle-fill" aria-hidden="true"></i> Your delivery is free }</span>
              <div><span [style.width.%]="progress()"></span></div>
            </div>
          }
          <div class="lines">
            @for (item of cart.cartItems(); track item.id) {
              <div class="sh-line" [class]="tint(item)">
                @if (item.productImage) { <img [src]="item.productImage" alt=""> } @else { <span class="sh-noimg"><i class="bi bi-image" aria-hidden="true"></i></span> }
                <div>
                  <p class="name">{{ item.productName }}</p>
                  @if (item.size || item.color) { <p class="meta">{{ item.size }}{{ item.size && item.color ? ', ' : '' }}{{ item.color }}</p> }
                  <div class="tools">
                    <span class="sh-qty">
                      <button type="button" (click)="step(item, -1)" [attr.aria-label]="item.quantity > 1 ? 'One less' : 'Remove'"><i class="bi" [class]="item.quantity > 1 ? 'bi-dash' : 'bi-trash3'" aria-hidden="true"></i></button>
                      <output>{{ item.quantity }}</output>
                      <button type="button" (click)="step(item, 1)" [disabled]="item.quantity >= item.stockAvailable" aria-label="One more"><i class="bi bi-plus" aria-hidden="true"></i></button>
                    </span>
                  </div>
                </div>
                <p class="price">{{ item.subtotal | rupee }}</p>
              </div>
            }
          </div>
          <footer>
            <p class="sub"><span>Subtotal</span><strong>{{ cart.totalAmount() | rupee }}</strong></p>
            <button type="button" class="sh-btn sh-btn--block sh-btn--lg" (click)="checkout()">Check out</button>
            <a class="sh-btn sh-btn--line sh-btn--block" routerLink="/shop/cart" (click)="close()">View bag</a>
          </footer>
        }
      </aside>
    }
  `,
  styles: `
    .scrim { position: fixed; inset: 0; z-index: 1190; background: rgb(6 2 4 / 0.72); animation: sh-fade 0.2s ease both; }
    .panel {
      position: fixed; z-index: 1191; inset: auto 0 0; display: flex; flex-direction: column; max-height: 88dvh;
      padding: 1.1rem 1.1rem calc(1.1rem + env(safe-area-inset-bottom)); border-radius: 28px 28px 0 0; background: var(--sh-surface);
      animation: up 0.4s var(--sh-ease) both;
    }
    header { display: flex; align-items: center; justify-content: space-between; margin-bottom: 0.75rem; }
    .sh-goal { margin-bottom: 0.5rem; }
    .lines { flex: 1; min-height: 0; overflow-y: auto; overscroll-behavior: contain; margin-inline: -1.1rem; padding-inline: 1.1rem; }
    .tools { margin-top: 0.5rem; }
    .sh-qty button { width: 40px; height: 40px; font-size: 1rem; }
    footer { display: grid; gap: 0.6rem; padding-top: 0.9rem; border-top: 1px solid var(--sh-line); }
    .sub { display: flex; justify-content: space-between; align-items: baseline; }
    .sub strong { font-family: var(--sh-display); font-size: 1.4rem; letter-spacing: -0.005em; }
    .sh-empty { margin: auto 0; background: none; }
    @keyframes up { from { transform: translateY(100%); } }
    @keyframes in { from { transform: translateX(100%); } }
    @media (min-width: 640px) {
      .panel { inset: 0 0 0 auto; width: 430px; max-height: none; padding: 1.5rem; border-radius: 28px 0 0 28px; animation-name: in; }
      .lines { margin-inline: -1.5rem; padding-inline: 1.5rem; }
    }
  `,
})
export class BagPanelComponent {
  protected readonly cart = inject(CartService);
  private readonly auth = inject(AuthService);
  private readonly theme = inject(ThemeService).theme;
  private readonly router = inject(Router);

  protected readonly freeFrom = computed(() => this.theme()?.freeShippingThreshold ?? 0);
  protected readonly toFree = computed(() => Math.max(0, this.freeFrom() - this.cart.totalAmount()));
  protected readonly progress = computed(() => Math.min(100, (this.cart.totalAmount() / this.freeFrom()) * 100));

  protected tint = (item: CartItemDto) => tintOf(item.productName);

  protected step(item: CartItemDto, by: number): void {
    const next = item.quantity + by;
    (next < 1 ? this.cart.removeItem(item.id) : this.cart.updateQuantity(item.id, next)).subscribe();
  }

  protected close(): void {
    this.cart.bagOpen.set(false);
  }

  protected checkout(): void {
    this.close();
    void this.router.navigate([this.auth.isAuthenticated() ? '/shop/checkout' : '/shop/checkout-options']);
  }
}
