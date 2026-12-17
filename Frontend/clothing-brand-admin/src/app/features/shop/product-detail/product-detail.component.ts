import { A11yModule } from '@angular/cdk/a11y';
import { DatePipe, DecimalPipe } from '@angular/common';
import { ChangeDetectionStrategy, Component, OnInit, computed, effect, inject, linkedSignal, signal, untracked } from '@angular/core';
import { toSignal } from '@angular/core/rxjs-interop';
import { FormsModule } from '@angular/forms';
import { MatSnackBar } from '@angular/material/snack-bar';
import { ActivatedRoute, Router, RouterLink } from '@angular/router';
import { ReviewDto } from '../../../core/models';
import { PromoCode } from '../../../core/models/promo-code.model';
import { SizeChart } from '../../../core/models/size-chart.model';
import { AuthService, CartService } from '../../../core/services';
import { PromoCodeService } from '../../../core/services/promo-code.service';
import { ReviewService } from '../../../core/services/review.service';
import { ShopCatalogService } from '../../../core/services/shop-catalog.service';
import { ShopTitleStrategy } from '../../../core/services/shop-title.strategy';
import { SizeChartService } from '../../../core/services/size-chart.service';
import { StockNotificationService } from '../../../core/services/stock-notification.service';
import { StorefrontService } from '../../../core/services/storefront.service';
import { ThemeService } from '../../../core/services/theme.service';
import { firstPack, packsOf } from '../../../shared/shop/pack';
import { ProductCardComponent } from '../../../shared/shop/product-card.component';
import { RupeePipe, rupee } from '../../../shared/shop/rupee.pipe';
import { initials } from '../../../shared/shop/shop-copy';
import { tintOf } from '../../../shared/shop/tint';

interface AttributeDef { name: string; dataType?: string; showOnStorefront?: boolean }

@Component({
  selector: 'app-product-detail',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [A11yModule, DatePipe, DecimalPipe, FormsModule, RouterLink, ProductCardComponent, RupeePipe],
  templateUrl: './product-detail.component.html',
  styleUrl: './product-detail.component.scss',
})
export class ProductDetailComponent implements OnInit {
  protected readonly catalog = inject(ShopCatalogService);
  protected readonly theme = inject(ThemeService).theme;
  protected readonly storefront = inject(StorefrontService);
  private readonly cart = inject(CartService);
  private readonly auth = inject(AuthService);
  private readonly reviewApi = inject(ReviewService);
  private readonly promoApi = inject(PromoCodeService);
  private readonly sizeChartApi = inject(SizeChartService);
  private readonly notifyApi = inject(StockNotificationService);
  private readonly router = inject(Router);
  private readonly toast = inject(MatSnackBar);
  private readonly title = inject(ShopTitleStrategy);

  private readonly params = toSignal(inject(ActivatedRoute).paramMap, { requireSync: true });
  protected readonly product = computed(() => this.catalog.products().find((p) => p.slug === this.params().get('slug')) ?? null);
  private readonly productId = computed(() => this.product()?.id);

  // ---- What is being bought. Choices start again when the product changes. ----
  protected readonly photo = linkedSignal({ source: this.productId, computation: () => 0 });
  protected readonly packs = computed(() => {
    const p = this.product();
    return p ? packsOf(p) : [];
  });
  protected readonly packName = linkedSignal({
    source: this.productId,
    computation: () => {
      const list = untracked(this.packs);
      return list.length ? firstPack(list).name : undefined;
    },
  });
  protected readonly pack = computed(() => this.packs().find((p) => p.name === this.packName()) ?? this.packs()[0]);
  protected readonly color = linkedSignal({ source: this.productId, computation: () => untracked(this.product)?.colors[0]?.name });
  protected readonly quantity = linkedSignal({ source: () => `${this.productId()}/${this.packName()}`, computation: () => 1 });
  protected readonly soldOut = computed(() => this.packs().every((p) => p.stock <= 0));
  protected readonly low = computed(() => this.pack().stock > 0 && this.pack().stock <= (this.product()?.lowStockThreshold ?? 0));
  protected readonly busy = signal<'bag' | 'buy' | null>(null);

  // ---- About it ----
  protected readonly tint = computed(() => tintOf(this.product()?.name, this.product()?.categoryName));
  /** Letters in the longest word of the name, so the heading can shrink to keep it on one line. */
  protected readonly longestWord = computed(() => Math.max(1, ...(this.product()?.name ?? '').split(/\s+/).map((w) => w.length)));
  protected readonly category = computed(() => this.catalog.category(this.product()?.categoryId ?? ''));
  protected readonly specs = computed(() => {
    const p = this.product();
    if (!p) return [];
    let defs: AttributeDef[] = [];
    let values: Record<string, unknown> = {};
    try {
      defs = JSON.parse(p.categoryAttributes || '[]');
      values = JSON.parse(p.attributeValues || '{}');
    } catch {
      // Unreadable attributes: the page still works without them.
    }
    const text = (d: AttributeDef) => {
      const v = values[d.name];
      if (v === undefined || v === null) return '';
      return d.dataType === 'bool' ? (v ? 'Yes' : 'No') : String(v);
    };
    return [
      ...defs.filter((d) => d.showOnStorefront !== false).map((d) => ({ name: d.name, value: text(d) })),
      { name: 'Category', value: p.categoryName ?? '' },
      { name: 'Product code', value: p.sku },
    ].filter((s) => s.value);
  });
  protected readonly related = computed(() => {
    const p = this.product();
    if (!p) return [];
    const others = this.catalog.products().filter((x) => x.id !== p.id);
    return [
      ...others.filter((x) => x.categoryId === p.categoryId),
      ...others.filter((x) => x.categoryId !== p.categoryId && x.isFeatured),
    ].slice(0, 4);
  });
  protected readonly promo = signal<PromoCode | null>(null);
  protected readonly sizeChart = signal<SizeChart | null>(null);
  protected readonly sizeGuideOpen = signal(false);
  protected readonly zoomed = signal(false);

  // ---- Reviews ----
  protected readonly reviews = signal<ReviewDto[]>([]);
  protected readonly average = computed(() => {
    const r = this.reviews();
    return r.length ? r.reduce((sum, x) => sum + x.rating, 0) / r.length : 0;
  });
  protected readonly breakdown = computed(() => {
    const r = this.reviews();
    return [5, 4, 3, 2, 1].map((star) => {
      const n = r.filter((x) => Math.round(x.rating) === star).length;
      return { star, n, share: r.length ? (n / r.length) * 100 : 0 };
    });
  });
  protected readonly writing = signal(false);
  protected readonly rating = signal(0);
  protected reviewText = '';
  protected readonly sendingReview = signal(false);
  protected readonly initials = (name?: string) => initials(name || 'Customer');

  // ---- Back in stock ----
  protected readonly notifyOpen = signal(false);
  protected notifyEmail = '';
  protected readonly notifying = signal(false);
  protected readonly notified = linkedSignal({ source: this.productId, computation: () => false });

  constructor() {
    effect(() => {
      const p = this.product();
      if (p) this.title.use(p.name);
    });
    effect(() => {
      const id = this.productId();
      this.promo.set(null);
      this.sizeChart.set(null);
      this.reviews.set([]);
      this.writing.set(false);
      if (!id) return;
      // Answers for a product the shopper has already left are dropped.
      const still = () => untracked(this.productId) === id;
      const ignore = () => {};
      this.reviewApi.getProductReviews(id).subscribe({ next: (r) => still() && this.reviews.set(r ?? []), error: ignore });
      this.promoApi.getActiveForProduct(id).subscribe({ next: (r) => still() && this.promo.set((r?.success && r.data?.[0]) || null), error: ignore });
      this.sizeChartApi.getForProduct(id).subscribe({ next: (c) => still() && this.sizeChart.set(c), error: ignore });
    });
  }

  ngOnInit(): void {
    this.catalog.load();
  }

  protected setQuantity(value: number): void {
    this.quantity.set(Math.min(Math.max(1, Math.floor(value) || 1), Math.max(1, this.pack().stock)));
  }

  protected add(then: 'bag' | 'buy'): void {
    const p = this.product();
    if (!p || this.pack().stock <= 0) return;
    this.busy.set(then);
    this.cart.addToCart(p.id, this.quantity(), this.pack().name, this.color(), then === 'bag').subscribe((ok) => {
      this.busy.set(null);
      if (!ok) return;
      this.quantity.set(1);
      if (then === 'buy') void this.router.navigate([this.auth.isAuthenticated() ? '/shop/checkout' : '/shop/checkout-options']);
    });
  }

  protected promoText(p: PromoCode): string {
    return p.discountType === 'percent' ? `${p.discountValue}% off` : `${rupee(p.discountValue)} off`;
  }

  protected measure(value: number | null | undefined): string {
    return value === null || value === undefined ? '–' : String(Number(value));
  }

  protected openNotify(): void {
    this.notifyEmail = this.auth.user()?.email ?? '';
    this.notifyOpen.set(true);
  }

  protected sendNotify(): void {
    const id = this.productId();
    const email = this.notifyEmail.trim();
    if (!id || !email) return;
    this.notifying.set(true);
    this.notifyApi.register(id, email).subscribe({
      next: (r) => {
        this.notifying.set(false);
        this.notifyOpen.set(false);
        if (r.status === 'Registered' || r.status === 'AlreadyRegistered') this.notified.set(true);
        this.say(r.message || 'We will email you when it is back.');
      },
      error: (e) => {
        this.notifying.set(false);
        this.say(e?.error?.message ?? 'That did not work. Please try again.');
      },
    });
  }

  protected writeReview(): void {
    if (!this.auth.isAuthenticated()) {
      void this.router.navigate(['/auth/login'], { queryParams: { returnUrl: this.router.url } });
      return;
    }
    this.writing.update((v) => !v);
  }

  protected sendReview(): void {
    const productId = this.productId();
    if (!productId) return;
    if (!this.rating()) return this.say('Choose how many stars to give.');
    if (!this.reviewText.trim()) return this.say('Write a few words about it.');
    this.sendingReview.set(true);
    this.reviewApi.createReview({ productId, rating: this.rating(), reviewText: this.reviewText.trim() }).subscribe({
      next: () => {
        this.sendingReview.set(false);
        this.writing.set(false);
        this.rating.set(0);
        this.reviewText = '';
        this.say('Thank you. Your review will appear once it is approved.');
      },
      error: (e) => {
        this.sendingReview.set(false);
        this.say(e?.error?.message || 'Your review was not sent. Please try again.');
      },
    });
  }

  private say(message: string): void {
    this.toast.open(message, 'Close', { duration: 4500 });
  }
}
