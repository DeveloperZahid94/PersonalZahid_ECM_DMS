import { A11yModule } from '@angular/cdk/a11y';
import { ChangeDetectionStrategy, Component, OnInit, computed, effect, inject, linkedSignal, signal } from '@angular/core';
import { toSignal } from '@angular/core/rxjs-interop';
import { ActivatedRoute, Router, RouterLink, RouterLinkActive } from '@angular/router';
import { ProductDto } from '../../../core/models';
import { ShopCatalogService } from '../../../core/services/shop-catalog.service';
import { ShopTitleStrategy } from '../../../core/services/shop-title.strategy';
import { StorefrontService } from '../../../core/services/storefront.service';
import { firstPack, packsOf } from '../../../shared/shop/pack';
import { ProductCardComponent } from '../../../shared/shop/product-card.component';
import { tintOf } from '../../../shared/shop/tint';

type Sort = 'featured' | 'newest' | 'price-low' | 'price-high' | 'name';
interface AttributeDef { name: string; filterable?: boolean }

const PAGE = 12;

/** Every product list: the whole shop, one category, our picks, and search results. */
@Component({
  selector: 'app-product-catalog',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [A11yModule, RouterLink, RouterLinkActive, ProductCardComponent],
  template: `
    <div class="sh-wrap sh-page">
      <header class="intro">
        <h1 class="sh-h1">{{ heading() }}</h1>
        @if (blurb(); as text) { <p class="sh-lead">{{ text }}</p> }
      </header>

      <div class="tools">
        <nav class="kinds" aria-label="Categories">
          <a routerLink="/shop/products" routerLinkActive="on" [routerLinkActiveOptions]="{ exact: true }" ariaCurrentWhenActive="page">All</a>
          @for (c of catalog.categories(); track c.id) {
            <a [routerLink]="['/shop/category', c.slug]" routerLinkActive="on" ariaCurrentWhenActive="page" [class]="tint(c.name)">{{ c.name }}</a>
          }
        </nav>
        <div class="right">
          <button type="button" class="sh-btn sh-btn--line sh-btn--sm" (click)="filtering.set(true)"><i class="bi bi-sliders" aria-hidden="true"></i> Filter @if (filterCount()) { <b>{{ filterCount() }}</b> }</button>
          <label class="sort"><span class="visually-hidden">Sort by</span>
            <select class="sh-input" #by [value]="sort()" (change)="sort.set($any(by.value))">
              <option value="featured">Our picks first</option>
              <option value="newest">Newest</option>
              <option value="price-low">Price, low to high</option>
              <option value="price-high">Price, high to low</option>
              <option value="name">A to Z</option>
            </select>
          </label>
        </div>
      </div>

      @if (search() || filterCount()) {
        <div class="active">
          @if (search(); as s) { <button type="button" (click)="clearSearch()">“{{ s }}” <i class="bi bi-x-lg" aria-hidden="true"></i><span class="visually-hidden">Clear search</span></button> }
          @if (inStock()) { <button type="button" (click)="inStock.set(false)">In stock <i class="bi bi-x-lg" aria-hidden="true"></i><span class="visually-hidden">Remove filter</span></button> }
          @for (f of chosenFacets(); track f.name + f.value) {
            <button type="button" (click)="toggle(f.name, f.value)">{{ f.name }}: {{ f.value }} <i class="bi bi-x-lg" aria-hidden="true"></i><span class="visually-hidden">Remove filter</span></button>
          }
          <button type="button" class="sh-link" (click)="clear()">Clear all</button>
        </div>
      }

      @if (catalog.ready()) {
        <p class="found sh-muted" role="status">{{ found().length }} {{ found().length === 1 ? 'product' : 'products' }}</p>
        @if (found().length) {
          <div class="sh-grid">@for (p of visible(); track p.id; let i = $index) { <app-product-card [product]="p" [eager]="i < 4" /> }</div>
          @if (visible().length < found().length) {
            <div class="more">
              <p class="sh-muted">Showing {{ visible().length }} of {{ found().length }}</p>
              <button type="button" class="sh-btn sh-btn--line" (click)="shown.set(shown() + pageSize)">Show more</button>
            </div>
          }
        } @else {
          <div class="sh-empty">
            <img src="nuts/golden-raisins.webp" alt="">
            <h2 class="sh-h2">{{ search() ? 'Nothing matches “' + search() + '”' : 'Nothing here right now' }}</h2>
            <p>{{ search() ? 'Try a shorter word, or look through the whole shop.' : 'Try removing a filter, or look through the whole shop.' }}</p>
            <a class="sh-btn" routerLink="/shop/products" (click)="clear()">See everything</a>
          </div>
        }
      } @else if (catalog.failed()) {
        <div class="sh-empty">
          <i class="bi bi-wifi-off" aria-hidden="true"></i>
          <h2 class="sh-h3">The products did not load</h2>
          <p>Check your connection and try again.</p>
          <button type="button" class="sh-btn" (click)="catalog.load(true)">Try again</button>
        </div>
      } @else {
        <div class="sh-grid wait">@for (n of [1, 2, 3, 4, 5, 6, 7, 8]; track n) { <div class="sh-skel"></div> }</div>
      }
    </div>

    @if (filtering()) {
      <div class="sh-scrim" (click)="filtering.set(false)" (keydown.escape)="filtering.set(false)">
        <div class="sh-sheet" role="dialog" aria-modal="true" aria-labelledby="filter-title" cdkTrapFocus cdkTrapFocusAutoCapture (click)="$event.stopPropagation()">
          <header><h2 id="filter-title" class="sh-h3">Filter</h2><button type="button" class="sh-icon" (click)="filtering.set(false)" aria-label="Close"><i class="bi bi-x-lg" aria-hidden="true"></i></button></header>
          <label class="sh-check"><input type="checkbox" [checked]="inStock()" (change)="inStock.set(!inStock())"> In stock only</label>
          @for (facet of facets(); track facet.name) {
            <fieldset>
              <legend>{{ facet.name }}</legend>
              @for (v of facet.values; track v.value) {
                <label class="sh-check"><input type="checkbox" [checked]="has(facet.name, v.value)" (change)="toggle(facet.name, v.value)"> {{ v.value }} <span class="count">{{ v.count }}</span></label>
              }
            </fieldset>
          }
          <div class="done">
            <button type="button" class="sh-btn sh-btn--line" (click)="clear()">Clear</button>
            <button type="button" class="sh-btn" (click)="filtering.set(false)">Show {{ found().length }}</button>
          </div>
        </div>
      </div>
    }
  `,
  styleUrl: './product-catalog.component.scss',
})
export class ProductCatalogComponent implements OnInit {
  protected readonly catalog = inject(ShopCatalogService);
  private readonly storefront = inject(StorefrontService);
  private readonly route = inject(ActivatedRoute);
  private readonly router = inject(Router);
  private readonly title = inject(ShopTitleStrategy);

  private readonly params = toSignal(this.route.paramMap, { requireSync: true });
  private readonly query = toSignal(this.route.queryParamMap, { requireSync: true });
  private readonly picksOnly = this.route.snapshot.data['picks'] === true;

  protected readonly pageSize = PAGE;
  protected readonly tint = (name: string) => tintOf(name);
  protected readonly search = computed(() => this.query().get('search')?.trim() ?? '');
  protected readonly category = computed(() => {
    const slug = this.params().get('slug');
    return slug ? (this.catalog.categories().find((c) => c.slug === slug) ?? null) : null;
  });
  private readonly unknownCategory = computed(() => !!this.params().get('slug') && !this.category());

  protected readonly sort = signal<Sort>('featured');
  protected readonly inStock = signal(false);
  protected readonly filtering = signal(false);
  /** Chosen attribute values. They belong to a category, so they reset when it changes. */
  private readonly picked = linkedSignal<string | undefined, Record<string, string[]>>({
    source: () => this.category()?.id,
    computation: () => ({}),
  });

  protected readonly heading = computed(() => {
    if (this.search()) return 'Search results';
    if (this.picksOnly) return 'Our picks';
    return this.category()?.name ?? (this.unknownCategory() ? 'Category' : 'Shop all');
  });
  protected readonly blurb = computed(() => {
    if (this.search()) return null;
    return this.picksOnly ? (this.storefront.ready() ? this.storefront.content().picks.intro : '\u00a0') : this.category()?.description || null;
  });

  /** Products before the filters: what the page is about. */
  private readonly scope = computed(() => {
    if (this.unknownCategory()) return [];
    const id = this.category()?.id;
    const words = this.search().toLowerCase().split(/\s+/).filter(Boolean);
    return this.catalog.products().filter((p) => {
      if (id && p.categoryId !== id) return false;
      if (this.picksOnly && !p.isFeatured) return false;
      const text = `${p.name} ${p.categoryName ?? ''} ${p.shortDescription ?? ''} ${p.description ?? ''}`.toLowerCase();
      return words.every((w) => text.includes(w));
    });
  });

  protected readonly facets = computed(() => {
    const raw = this.category()?.attributes;
    let defs: AttributeDef[] = [];
    try {
      defs = JSON.parse(raw || '[]');
    } catch {
      return [];
    }
    return defs
      .filter((d) => d.filterable)
      .map((d) => {
        const counts = new Map<string, number>();
        for (const p of this.scope()) {
          const v = this.attribute(p, d.name);
          if (v) counts.set(v, (counts.get(v) ?? 0) + 1);
        }
        const values = [...counts].map(([value, count]) => ({ value, count }));
        return { name: d.name, values: values.sort((a, b) => a.value.localeCompare(b.value, undefined, { numeric: true })) };
      })
      .filter((f) => f.values.length);
  });
  protected readonly chosenFacets = computed(() =>
    Object.entries(this.picked()).flatMap(([name, values]) => values.map((value) => ({ name, value }))),
  );
  protected readonly filterCount = computed(() => this.chosenFacets().length + (this.inStock() ? 1 : 0));

  protected readonly found = computed(() => {
    const picked = Object.entries(this.picked()).filter(([, v]) => v.length);
    const price = (p: ProductDto) => firstPack(packsOf(p)).price;
    const list = this.scope().filter(
      (p) =>
        (!this.inStock() || packsOf(p).some((x) => x.stock > 0)) &&
        picked.every(([name, values]) => values.includes(this.attribute(p, name))),
    );
    return list.sort((a, b) => {
      switch (this.sort()) {
        case 'newest': return +new Date(b.createdAt || 0) - +new Date(a.createdAt || 0);
        case 'price-low': return price(a) - price(b);
        case 'price-high': return price(b) - price(a);
        case 'name': return a.name.localeCompare(b.name);
        default: return Number(b.isFeatured) - Number(a.isFeatured);
      }
    });
  });
  protected readonly shown = linkedSignal({
    source: () => [this.category()?.id, this.search(), this.filterCount(), this.sort()].join(),
    computation: () => PAGE,
  });
  protected readonly visible = computed(() => this.found().slice(0, this.shown()));

  constructor() {
    effect(() => this.title.use(this.heading()));
  }

  ngOnInit(): void {
    this.catalog.load();
  }

  private attribute(p: ProductDto, name: string): string {
    try {
      const value = JSON.parse(p.attributeValues || '{}')[name];
      if (typeof value === 'boolean') return value ? 'Yes' : 'No';
      return value === undefined || value === null ? '' : String(value);
    } catch {
      return '';
    }
  }

  protected has(name: string, value: string): boolean {
    return this.picked()[name]?.includes(value) ?? false;
  }

  protected toggle(name: string, value: string): void {
    this.picked.update((all) => {
      const now = all[name] ?? [];
      return { ...all, [name]: now.includes(value) ? now.filter((v) => v !== value) : [...now, value] };
    });
  }

  protected clear(): void {
    this.picked.set({});
    this.inStock.set(false);
    if (this.search()) this.clearSearch();
  }

  protected clearSearch(): void {
    void this.router.navigate([], { relativeTo: this.route, queryParams: {} });
  }
}
