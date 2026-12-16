import { ChangeDetectionStrategy, Component, OnInit, computed, inject, signal } from '@angular/core';
import { RouterLink } from '@angular/router';
import { BannerDto, BannerSettingsDto, ProductDto } from '../../../core/models';
import { BannerService } from '../../../core/services';
import { ShopCatalogService } from '../../../core/services/shop-catalog.service';
import { StorefrontService } from '../../../core/services/storefront.service';
import { ThemeService } from '../../../core/services/theme.service';
import { ProductCardComponent } from '../../../shared/shop/product-card.component';
import { ProductPosterComponent } from '../../../shared/shop/product-poster.component';
import { rupee } from '../../../shared/shop/rupee.pipe';
import { tintOf } from '../../../shared/shop/tint';
import { OffersComponent } from './offers.component';
import { StageComponent } from './stage/stage.component';

@Component({
  selector: 'app-homepage',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [RouterLink, OffersComponent, ProductCardComponent, ProductPosterComponent, StageComponent],
  template: `
    <h1 class="visually-hidden">{{ theme.getBrandName() }}</h1>
    @if (!storefront.ready() || !(catalog.ready() || catalog.failed())) { <div class="hold" aria-busy="true"></div> }
    @else if (show().opening.show) { <app-stage [products]="onStage()" /> }

    @if (catalog.failed() && !catalog.ready()) {
      <div class="sh-wrap sh-section">
        <div class="sh-empty">
          <i class="bi bi-wifi-off" aria-hidden="true"></i>
          <h2 class="sh-h3">The shop did not load</h2>
          <p>Check your connection and try again.</p>
          <button type="button" class="sh-btn" (click)="catalog.load(true)">Try again</button>
        </div>
      </div>
    }

    @if (show().shelf.show && posters().length) {
      <section class="menu" aria-labelledby="menu-title">
        <div class="sh-wrap sh-head">
          <h2 id="menu-title" class="huge">{{ show().shelf.title }}</h2>
          <a class="sh-more" routerLink="/shop/products">Shop all {{ catalog.products().length }} <i class="bi bi-arrow-right" aria-hidden="true"></i></a>
        </div>
        <div class="posters" [class.few]="posters().length < 3">@for (p of posters(); track p.id) { <app-product-poster [product]="p" /> }</div>
      </section>
    }

    @if (show().film.show) {
    <section class="film" aria-labelledby="film-title">
      <div class="frame"><img [src]="film()" alt="" loading="lazy" decoding="async"></div>
      <div class="over">
        <h2 id="film-title" class="huge">{{ show().film.title }}</h2>
        @if (show().film.text) { <p>{{ show().film.text }}</p> }
        @if (show().film.buttonText) { <a class="sh-btn sh-btn--light sh-btn--lg" [routerLink]="show().film.buttonLink || '/shop/about'">{{ show().film.buttonText }}</a> }
      </div>
    </section>
    }

    @if (show().categories.show && categories().length > 2) {
      <section class="sh-wrap sh-section" aria-labelledby="kinds-title">
        <h2 id="kinds-title" class="visually-hidden">Categories</h2>
        <ul class="kinds">
          @for (c of categories(); track c.id) {
            <li><a [routerLink]="['/shop/category', c.slug]" [class]="c.tint"><span>{{ c.name }}</span>@if (c.image) { <img [src]="c.image" alt="" loading="lazy" decoding="async"> }<i class="bi bi-arrow-up-right" aria-hidden="true"></i></a></li>
          }
        </ul>
      </section>
    }

    @if (banners().length) { <app-offers class="sh-wrap sh-section" [banners]="banners()" [settings]="bannerSettings()" /> }

    @if (show().more.show && rest().length) {
      <section class="sh-wrap sh-section" aria-labelledby="rest-title">
        <div class="sh-head"><h2 id="rest-title" class="huge">{{ show().more.title }}</h2><a class="sh-more" routerLink="/shop/products">Shop all <i class="bi bi-arrow-right" aria-hidden="true"></i></a></div>
        <div class="sh-grid">@for (p of rest(); track p.id) { <app-product-card [product]="p" /> }</div>
      </section>
    }

    @if (show().facts.show && facts().length) {
      <section class="sh-wrap sh-section" aria-label="How we sell">
        <ul class="facts">@for (f of facts(); track $index) { <li><h3>{{ f.title }}</h3><p>{{ f.text }}</p></li> }</ul>
      </section>
    }
  `,
  styleUrl: './homepage.component.scss',
})
export class HomepageComponent implements OnInit {
  private readonly bannerApi = inject(BannerService);
  protected readonly catalog = inject(ShopCatalogService);
  protected readonly theme = inject(ThemeService);
  protected readonly storefront = inject(StorefrontService);
  protected readonly show = this.storefront.content;

  protected readonly banners = signal<BannerDto[]>([]);
  protected readonly bannerSettings = signal<BannerSettingsDto | null>(null);

  /** Featured first, then the newest. */
  private readonly ranked = computed(() =>
    [...this.catalog.products()].sort(
      (a, b) => Number(b.isFeatured) - Number(a.isFeatured) || +new Date(b.createdAt || 0) - +new Date(a.createdAt || 0),
    ),
  );
  /** One per category before seconds, so the line-up is as varied as the shop. */
  protected readonly onStage = computed(() => {
    const seen = new Set<string>();
    const inStock = this.storefront.forOpening(this.ranked()).filter((p) => (p.sizes.length ? p.sizes.some((s) => s.stock > 0) : p.stockQuantity > 0));
    // Once the admin has set an order, that order stands.
    if (this.show().opening.products.length) return inStock;
    const first = inStock.filter((p) => !seen.has(p.categoryId) && seen.add(p.categoryId));
    return [...first, ...inStock.filter((p) => !first.includes(p))];
  });
  protected readonly posters = computed<ProductDto[]>(() => {
    const list = this.onStage().length ? this.onStage() : this.ranked();
    return list.slice(0, list.length === 4 ? 4 : 3);
  });
  protected readonly rest = computed(() => {
    const shown = new Set(this.posters().map((p) => p.id));
    return this.ranked().filter((p) => !shown.has(p.id)).slice(0, 4);
  });
  /** The wide picture: a second photo of one of the shop's own products when there is one. */
  protected readonly film = computed(
    () => this.show().film.image || this.catalog.products().find((p) => p.images.length > 1)?.images[1].imageUrl || 'nuts/kashmiri-walnuts.webp',
  );
  protected readonly categories = computed(() =>
    this.catalog.categories().map((c) => ({
      id: c.id, slug: c.slug, name: c.name, tint: tintOf(c.name),
      image: c.imageUrl || this.catalog.products().find((p) => p.categoryId === c.id && p.images.length)?.images[0].imageUrl,
    })),
  );

  /** The admin's own lines, then what the store settings promise (delivery, returns, cash). */
  protected readonly facts = computed(() => {
    const t = this.theme.theme();
    const { items, auto } = this.show().facts;
    const list = items.filter((i) => i.title.trim());
    if (!auto) return list;
    if (t?.freeShippingThreshold) list.push({ title: `Free over ${rupee(t.freeShippingThreshold)}`, text: `Smaller orders ship anywhere in India for ${rupee(t.shippingCharge)}.` });
    if (t?.enableReturns) list.push({ title: `${t.returnWindowDays}-day returns`, text: 'Not right? Ask for a return from your order page.' });
    if (t?.allowCod !== false) list.push({ title: 'Cash at the door', text: 'Cash on delivery is available at checkout.' });
    return list;
  });

  ngOnInit(): void {
    this.catalog.load();
    this.storefront.load();
    this.bannerApi.getPageData().subscribe({
      next: (r) => {
        this.bannerSettings.set(r.data?.settings ?? null);
        this.banners.set((r.data?.banners ?? []).filter((b) => b.isActive).sort((a, b) => a.displayOrder - b.displayOrder));
      },
      error: () => {},
    });
  }
}
