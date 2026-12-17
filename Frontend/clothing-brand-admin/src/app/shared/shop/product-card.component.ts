import { ChangeDetectionStrategy, Component, computed, inject, input, linkedSignal, signal } from '@angular/core';
import { RouterLink } from '@angular/router';
import { ProductDto } from '../../core/models';
import { CartService } from '../../core/services';
import { StorefrontService } from '../../core/services/storefront.service';
import { firstPack, packsOf } from './pack';
import { RupeePipe } from './rupee.pipe';
import { tintOf } from './tint';

/** A product that can be bought from the grid: every pack with its price, one tap to add. */
@Component({
  selector: 'app-product-card',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [RouterLink, RupeePipe],
  host: { '[class]': 'tint()', '[style.--tint]': 'color()' },
  template: `
    <a class="shot" [routerLink]="['/shop/product', product().slug]" (click)="carryPhoto(photo)" tabindex="-1" aria-hidden="true">
      <span #photo class="photo">
        @if (product().images[0]; as image) { <img [src]="image.imageUrl" alt="" [attr.loading]="eager() ? 'eager' : 'lazy'" decoding="async"> }
        @else { <i class="bi bi-image" aria-hidden="true"></i> }
      </span>
      @if (soldOut()) { <span class="flag">Sold out</span> } @else if (pack().percentOff; as off) { <span class="flag">{{ off }}% off</span> }
    </a>
    <div class="body">
      <h3><a [routerLink]="['/shop/product', product().slug]" (click)="carryPhoto(photo)">{{ product().name }}</a></h3>
      <div class="list" role="group" [attr.aria-label]="'Pack size for ' + product().name">
        @for (p of packs(); track p.name) {
          <button type="button" [attr.aria-pressed]="p.name === pack().name" [disabled]="p.stock === 0" (click)="chosen.set(p.name)"><span>{{ p.name || 'Each' }}</span><b>{{ p.price | rupee }}</b></button>
        }
      </div>
      @if (soldOut()) {
        <a class="add add--out" [routerLink]="['/shop/product', product().slug]" [attr.aria-label]="'Tell me when ' + product().name + ' is back'"><i class="bi bi-bell" aria-hidden="true"></i> Tell me</a>
      } @else {
        <button type="button" class="add" [disabled]="state() === 'adding' || pack().stock === 0" (click)="add()"
                [attr.aria-label]="'Add ' + product().name + (pack().name ? ', ' + pack().name : '') + ' to your bag'">
          @switch (state()) { @case ('adding') { <span class="sh-spin"></span> } @case ('added') { <i class="bi bi-check-lg" aria-hidden="true"></i> In your bag } @default { <i class="bi bi-plus-lg" aria-hidden="true"></i> Add } }
        </button>
      }
    </div>
  `,
  styles: `
    :host { display: flex; flex-direction: column; min-width: 0; overflow: hidden; border-radius: var(--sh-r); background: var(--sh-surface); transition: background-color 0.35s ease; }
    .shot { position: relative; display: block; overflow: hidden; background: var(--tint); }
    .photo { position: relative; display: grid; place-items: center; aspect-ratio: 1; overflow: hidden; font-size: 2rem; }
    img { position: absolute; inset: 0; width: 100%; height: 100%; object-fit: cover; transition: transform 0.8s var(--sh-ease); }
    .flag { position: absolute; left: 0.6rem; top: 0.6rem; padding: 0.2rem 0.7rem; border-radius: 99px; background: #fff; color: #1c0d15; font-size: 0.8rem; font-weight: 700; }
    .body { flex: 1; display: flex; flex-direction: column; gap: 0.75rem; padding: 0.85rem; }
    h3 { font-size: clamp(1.9rem, 1.2rem + 2.3vw, 2.9rem); font-weight: 900; line-height: 0.84; text-transform: uppercase; overflow-wrap: anywhere; }
    .list { display: grid; margin-top: auto; }
    .list button { display: flex; align-items: center; justify-content: space-between; gap: 0.5rem; min-height: 40px; padding: 0 0.6rem; border: 0; border-radius: 10px; background: none; cursor: pointer; transition: background-color 0.15s ease; }
    .list span { color: var(--sh-ink-2); font-size: 0.95rem; font-weight: 550; }
    .list b { font-family: var(--sh-display); font-size: 1.45rem; font-weight: 850; line-height: 1; font-variant-numeric: tabular-nums; }
    .list button:hover:not(:disabled) { background: var(--sh-raise); }
    .list button[aria-pressed='true'] { background: var(--tint); }
    .list button[aria-pressed='true'] span { color: #fff; }
    .list button:disabled { opacity: 0.45; text-decoration: line-through; cursor: not-allowed; }
    .add { display: flex; align-items: center; justify-content: center; gap: 0.5rem; min-height: 48px; border: 0; border-radius: 99px; background: #fff; color: #1c0d15; font-weight: 700; cursor: pointer; transition: background-color 0.2s ease, transform 0.15s var(--sh-ease); }
    .add:hover:not(:disabled) { background: #ffe3c7; }
    .add:active:not(:disabled) { transform: scale(0.97); }
    .add--out { background: var(--sh-raise); color: var(--sh-ink); }
    .add--out:hover { color: #1c0d15; }
    @media (hover: hover) { .shot:hover img { transform: scale(1.07); } }
    @media (min-width: 720px) { .body { padding: 1.15rem; gap: 1rem; } }
  `,
})
export class ProductCardComponent {
  readonly product = input.required<ProductDto>();
  /** Set for cards that are on screen when the page opens. */
  readonly eager = input(false);

  private readonly cart = inject(CartService);
  private readonly storefront = inject(StorefrontService);

  protected readonly tint = computed(() => tintOf(this.product().name, this.product().categoryName));
  protected readonly color = computed(() => this.storefront.color(this.product()));
  protected readonly packs = computed(() => packsOf(this.product()));
  protected readonly chosen = linkedSignal(() => firstPack(this.packs()).name);
  protected readonly pack = computed(() => this.packs().find((p) => p.name === this.chosen()) ?? this.packs()[0]);
  protected readonly soldOut = computed(() => this.packs().every((p) => p.stock <= 0));
  protected readonly state = signal<'idle' | 'adding' | 'added'>('idle');

  protected add(): void {
    this.state.set('adding');
    this.cart.addToCart(this.product().id, 1, this.pack().name, this.product().colors[0]?.name).subscribe((ok) => {
      this.state.set(ok ? 'added' : 'idle');
      if (ok) setTimeout(() => this.state.set('idle'), 1600);
    });
  }

  /** Lets the browser grow this photo into the one on the product page. */
  protected carryPhoto(photo: HTMLElement): void {
    photo.style.viewTransitionName = 'product-photo';
  }
}
