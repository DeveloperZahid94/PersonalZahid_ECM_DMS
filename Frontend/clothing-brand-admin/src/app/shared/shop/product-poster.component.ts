import { ChangeDetectionStrategy, Component } from '@angular/core';
import { RouterLink } from '@angular/router';
import { ProductCardComponent } from './product-card.component';
import { RupeePipe } from './rupee.pipe';

/** A product at full volume: its photo, its name as large as it goes, and every pack with its price. */
@Component({
  selector: 'app-product-poster',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [RouterLink, RupeePipe],
  host: { '[class]': 'tint()', '[style.--tint]': 'color()' },
  template: `
    <a class="pic" [routerLink]="['/shop/product', product().slug]" (click)="carryPhoto(photo)" tabindex="-1" aria-hidden="true">
      <span #photo>@if (product().images[0]; as image) { <img [src]="image.imageUrl" alt="" loading="lazy" decoding="async"> }</span>
    </a>
    <div class="words">
      <h3><a [routerLink]="['/shop/product', product().slug]" (click)="carryPhoto(photo)">{{ product().name }}</a></h3>
      @if (product().shortDescription) { <p>{{ product().shortDescription }}</p> }
      <div class="list" role="group" [attr.aria-label]="'Pack size for ' + product().name">
        @for (p of packs(); track p.name) {
          <button type="button" [attr.aria-pressed]="p.name === pack().name" [disabled]="p.stock === 0" (click)="chosen.set(p.name)"><span>{{ p.name || 'One pack' }}</span><i></i><b>{{ p.stock ? (p.price | rupee) : 'Sold out' }}</b></button>
        }
      </div>
      @if (soldOut()) { <a class="sh-btn sh-btn--clear sh-btn--lg" [routerLink]="['/shop/product', product().slug]">Tell me when it is back</a> }
      @else {
        <button type="button" class="sh-btn sh-btn--light sh-btn--lg" [disabled]="state() === 'adding' || pack().stock === 0" (click)="add()">
          @switch (state()) { @case ('adding') { <span class="sh-spin"></span> Adding } @case ('added') { <i class="bi bi-check-lg" aria-hidden="true"></i> In your bag } @default { Add {{ pack().name }} to bag } }
        </button>
      }
    </div>
  `,
  styles: `
    :host { position: relative; display: grid; align-items: end; min-height: clamp(600px, 92svh, 900px); overflow: hidden; border-radius: clamp(20px, 2.4vw, 32px); background: var(--tint); color: #fff; isolation: isolate; }
    .pic { position: absolute; inset: 0; z-index: -1; }
    .pic span { position: absolute; inset: 0 0 26%; overflow: hidden; }
    .pic::after { content: ''; position: absolute; inset: 0; background: linear-gradient(to top, var(--tint) 36%, color-mix(in oklab, var(--tint), transparent 22%) 52%, transparent 76%); }
    img { width: 100%; height: 100%; object-fit: cover; transition: transform 1.1s var(--sh-ease); }
    .words { display: grid; gap: 1rem; padding: clamp(1.1rem, 2.6vw, 2.25rem); }
    h3 { font-size: clamp(4rem, 2.4rem + 5.4vw, 8rem); font-weight: 900; line-height: 0.78; text-transform: uppercase; letter-spacing: -0.015em; overflow-wrap: anywhere; }
    p { font-size: 1.05rem; max-width: 44ch; }
    .list button { display: flex; align-items: baseline; gap: 0.75rem; width: 100%; min-height: 50px; padding: 0.25rem 0.75rem; margin-inline: -0.75rem; width: calc(100% + 1.5rem); border: 0; border-radius: 12px; background: none; color: #fff; cursor: pointer; text-align: left; transition: background-color 0.2s ease; }
    .list i { flex: 1; border-bottom: 2px dotted rgb(255 255 255 / 0.5); }
    .list span { font-size: 1.1rem; font-weight: 600; }
    .list b { font-family: var(--sh-display); font-size: 2.1rem; font-weight: 900; line-height: 1; font-variant-numeric: tabular-nums; }
    .list button:hover:not(:disabled) { background: rgb(0 0 0 / 0.16); }
    .list button[aria-pressed='true'] { background: rgb(0 0 0 / 0.3); }
    .list button:disabled { opacity: 0.6; cursor: not-allowed; }
    @media (hover: hover) { :host(:hover) img { transform: scale(1.06); } }
  `,
})
export class ProductPosterComponent extends ProductCardComponent {}
