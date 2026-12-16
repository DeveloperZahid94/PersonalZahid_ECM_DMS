import { ChangeDetectionStrategy, Component, inject, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { CartService } from '../../core/services';
import { PromoCodeService } from '../../core/services/promo-code.service';

/** Promo code entry. The applied code lives in CartService, so the bag and checkout agree. */
@Component({
  selector: 'app-promo-box',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [FormsModule],
  template: `
    @if (cart.appliedPromo(); as promo) {
      <p class="sh-note sh-note--ok">
        <i class="bi bi-tag" aria-hidden="true"></i><span><strong>{{ promo.code }}</strong> {{ promo.message }}</span>
        <button type="button" class="sh-link" (click)="remove()">Remove</button>
      </p>
    } @else {
      <form (ngSubmit)="apply()">
        <label for="promo">Promo code</label>
        <div>
          <input id="promo" name="promo" class="sh-input" autocomplete="off" autocapitalize="characters" [(ngModel)]="code" [disabled]="busy()" [class.is-bad]="!!error()" [attr.aria-describedby]="error() ? 'promo-error' : null">
          <button type="submit" class="sh-btn sh-btn--line" [disabled]="busy()">@if (busy()) { <span class="sh-spin"></span> } Apply</button>
        </div>
        @if (error()) { <p id="promo-error" class="sh-error" role="alert">{{ error() }}</p> }
      </form>
    }
  `,
  styles: `
    form { display: grid; gap: 0.4rem; }
    label { font-weight: 600; font-size: 0.925rem; }
    form > div { display: grid; grid-template-columns: minmax(0, 1fr) auto; gap: 0.5rem; }
    .sh-btn { padding-inline: 1.15rem; }
    .sh-input { text-transform: uppercase; }
    .sh-note .sh-link { color: inherit; }
  `,
})
export class PromoBoxComponent {
  protected readonly cart = inject(CartService);
  private readonly api = inject(PromoCodeService);
  protected code = '';
  protected readonly busy = signal(false);
  protected readonly error = signal<string | null>(null);

  protected apply(): void {
    const code = this.code.trim();
    if (!code) return;
    this.busy.set(true);
    this.error.set(null);
    const items = this.cart.cartItems().map((i) => ({ productId: i.productId, quantity: i.quantity, unitPrice: i.productPrice }));
    this.api.apply({ code, items }).subscribe({
      next: (r) => {
        this.busy.set(false);
        const ok = r.success && r.data.valid;
        this.cart.appliedPromo.set(ok ? r.data : null);
        if (ok) this.code = '';
        else this.error.set(r.data?.message || 'That code does not work here.');
      },
      error: () => {
        this.busy.set(false);
        this.error.set('The code could not be checked. Please try again.');
      },
    });
  }

  protected remove(): void {
    this.cart.appliedPromo.set(null);
    this.error.set(null);
  }
}
