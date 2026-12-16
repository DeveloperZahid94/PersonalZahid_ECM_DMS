import { ChangeDetectionStrategy, Component, computed, inject } from '@angular/core';
import { RouterLink } from '@angular/router';
import { StorefrontService } from '../../../core/services/storefront.service';
import { ThemeService } from '../../../core/services/theme.service';
import { paragraphs, taglineOf } from '../../../shared/shop/shop-copy';

@Component({
  selector: 'app-about',
  changeDetection: ChangeDetectionStrategy.OnPush,
  host: { '[style.visibility]': "storefront.ready() ? null : 'hidden'" },
  imports: [RouterLink],
  template: `
    <section class="open tint-pistachio">
      <div class="words"><h1>{{ theme.getBrandName() }}</h1><p>{{ tagline() }}</p></div>
      <img src="nuts/iranian-pistachios.webp" alt="A bowl of pistachios in their shells">
    </section>

    <div class="sh-wrap sh-section story">
      <h2 class="sh-h2">{{ text().storyTitle }}</h2>
      @if (own()) { <div class="text" [innerHTML]="own()"></div> } @else {
        <div class="text">
          <p>We began as a family trade in the valley of Kashmir, and grew into a wholesale and retail source for dry fruits, saffron and shilajit.</p>
          <p>The idea has not changed: people should be able to buy produce that is exactly what it says it is. We choose each harvest from orchards and farmers across the region, and look after it until it reaches you.</p>
        </div>
      }
    </div>

    @if (text().showPoints && text().points.length) {
      <ul class="sh-wrap sh-section ways">
        @for (p of text().points; track $index) { <li>@if (p.image) { <img [src]="p.image" alt="" loading="lazy"> }<h3 class="sh-h3">{{ p.title }}</h3><p>{{ p.text }}</p></li> }
      </ul>
    }

    <div class="sh-wrap sh-section">
      <div class="ask">
        <h2 class="sh-h2">{{ text().closing }}</h2>
        <div class="go"><a class="sh-btn sh-btn--light sh-btn--lg" routerLink="/shop/products">Shop all</a><a class="sh-btn sh-btn--clear sh-btn--lg" routerLink="/shop/contact">Contact us</a></div>
        @if (info(); as i) {
          <address>
            @if (i.storeAddress) { <span><i class="bi bi-geo-alt" aria-hidden="true"></i> {{ i.storeAddress }}</span> }
            @if (i.supportPhone) { <a [href]="'tel:' + i.supportPhone"><i class="bi bi-telephone" aria-hidden="true"></i> {{ i.supportPhone }}</a> }
            @if (i.supportEmail) { <a [href]="'mailto:' + i.supportEmail"><i class="bi bi-envelope" aria-hidden="true"></i> {{ i.supportEmail }}</a> }
          </address>
        }
      </div>
    </div>
  `,
  styles: `
    :host { display: block; }
    .open { display: grid; background: var(--tint); color: var(--tint-ink); overflow: hidden; }
    .open img { width: 100%; height: clamp(240px, 70vw, 420px); object-fit: cover; }
    .words { display: grid; align-content: center; gap: 1rem; padding: 2.5rem clamp(1rem, 4vw, 2.5rem); min-width: 0; }
    h1 { font-size: clamp(5rem, 2rem + 13vw, 14rem); font-weight: 900; line-height: 0.78; letter-spacing: -0.015em; text-transform: uppercase; overflow-wrap: anywhere; }
    .words p { max-width: 34ch; font-size: clamp(1.15rem, 2vw, 1.4rem); line-height: 1.4; }
    .story { display: grid; gap: 1.25rem; }
    .text { max-width: 62ch; font-size: 1.15rem; color: var(--sh-ink-2); }
    .text ::ng-deep p + p { margin-top: 1rem; }
    .ways { display: grid; gap: 2rem; }
    .ways img { width: 100%; aspect-ratio: 1.15; object-fit: cover; border-radius: var(--sh-r); background: var(--tint); }
    .ways h3 { margin-top: 1rem; }
    .ways p { margin-top: 0.35rem; color: var(--sh-ink-2); max-width: 38ch; }
    .ask { display: grid; gap: 1.5rem; padding: clamp(2rem, 6vw, 5rem) clamp(1.35rem, 6vw, 5rem); border-radius: clamp(24px, 4vw, 40px); background: var(--sh-accent); color: #fff; }
    .go { display: flex; flex-wrap: wrap; gap: 0.75rem; }
    address { display: flex; flex-wrap: wrap; gap: 0.5rem 1.75rem; margin: 0; font-style: normal; overflow-wrap: anywhere; }
    address a:hover { text-decoration: underline; }
    @media (min-width: 900px) {
      .open { grid-template-columns: 1.1fr 1fr; min-height: 520px; }
      .open img { height: 100%; border-bottom-left-radius: clamp(90px, 13vw, 220px); }
      .words { padding-left: max(2.5rem, calc((100vw - 1320px) / 2 + 2.5rem)); }
      .story { grid-template-columns: 1fr 1.6fr; gap: 4rem; }
      .ways { grid-template-columns: repeat(3, 1fr); }
    }
  `,
})
export class AboutComponent {
  protected readonly theme = inject(ThemeService);
  protected readonly storefront = inject(StorefrontService);
  protected readonly text = computed(() => this.storefront.content().about);
  protected readonly info = this.theme.storeInfo;
  protected readonly tagline = computed(() => taglineOf(this.theme.theme()));
  protected readonly own = computed(() => paragraphs(this.info()?.aboutContent));
}
