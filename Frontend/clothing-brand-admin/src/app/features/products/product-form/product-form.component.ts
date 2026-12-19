import { Component, ElementRef, Injector, OnInit, afterNextRender, computed, inject, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { MatDialog } from '@angular/material/dialog';
import { MatSnackBar, MatSnackBarModule } from '@angular/material/snack-bar';
import { ActivatedRoute, Router, RouterLink } from '@angular/router';
import { Observable, catchError, forkJoin, map, of } from 'rxjs';
import { CategoryDto, ProductDto, TaxClassDto, parseAttributeDefs, parseOptionTypes } from '../../../core/models';
import { SizeChartSummary } from '../../../core/models/size-chart.model';
import { CategoryService } from '../../../core/services/category.service';
import { ProductService } from '../../../core/services/product.service';
import { SizeChartService } from '../../../core/services/size-chart.service';
import { StorefrontService } from '../../../core/services/storefront.service';
import { TaxClassService } from '../../../core/services/tax-class.service';
import { ProfitService } from '../../../core/services/profit.service';
import { ProductCostRow } from '../../../core/models/profit.model';
import { ConfirmDialogComponent } from '../../../shared/components/confirm-dialog/confirm-dialog.component';
import { measureOf, packsOf } from '../../../shared/shop/pack';
import { ProductCardComponent } from '../../../shared/shop/product-card.component';
import { RupeePipe } from '../../../shared/shop/rupee.pipe';
import { DraftColor, DraftPack, EMPTY_DRAFT, ProductDraft, costsOf, draftOf, inOrder, newPack, nextId, packPrice, ratePrice, saveDto, slugOf } from './product-draft';
import { ProductPhotosComponent } from './product-photos.component';
import { ProductPromosComponent } from './product-promos.component';

/** Something that stops the product from being saved, and the field it belongs to. */
interface Problem { field: string; short: string; text: string }

const FEW_CATEGORIES = 8;

const STEPS = [
  { id: 'photos', name: 'Photos', about: 'What shoppers see first', icon: 'images' },
  { id: 'details', name: 'Details', about: 'Name and category', icon: 'card-text' },
  { id: 'price', name: 'Price', about: 'Sizes and stock', icon: 'tag' },
  { id: 'shop', name: 'Shop', about: 'Tax and where it shows', icon: 'shop' },
];
/** The step a field is on. */
const stepOf = (field: string): number => (field === 'photos' ? 0 : ['name', 'category', 'sku'].includes(field) ? 1 : 2);

@Component({
  selector: 'app-product-form',
  imports: [FormsModule, RouterLink, MatSnackBarModule, ProductCardComponent, ProductPhotosComponent, ProductPromosComponent, RupeePipe],
  host: { '(window:beforeunload)': 'onUnload($event)' },
  templateUrl: './product-form.component.html',
  styleUrl: './product-form.component.scss',
})
export class ProductFormComponent implements OnInit {
  private readonly products = inject(ProductService);
  private readonly categoryApi = inject(CategoryService);
  private readonly taxApi = inject(TaxClassService);
  private readonly chartApi = inject(SizeChartService);
  private readonly storefront = inject(StorefrontService);
  private readonly profit = inject(ProfitService);
  private readonly router = inject(Router);
  private readonly snack = inject(MatSnackBar);
  private readonly dialog = inject(MatDialog);
  private readonly injector = inject(Injector);
  private readonly host = inject<ElementRef<HTMLElement>>(ElementRef).nativeElement;

  protected readonly productId = inject(ActivatedRoute).snapshot.paramMap.get('id');
  protected readonly isEdit = !!this.productId;

  protected readonly loading = signal(true);
  protected readonly failed = signal(false);
  protected readonly saving = signal(false);
  protected readonly saveError = signal('');
  protected readonly uploading = signal(0);
  /** False when an existing product's cost prices could not be read: they are then left as they are on save. */
  private costsKnown = true;
  /** Set by the first attempt to save: from then on every missing field is marked. */
  protected readonly tried = signal(false);
  protected readonly touched = signal(new Set<string>());

  protected readonly steps = STEPS;
  protected readonly step = signal(0);
  /** Steps the person has been to and left again. What is missing there is then marked. */
  private readonly left = signal(new Set<number>());
  /** While something is missing, Next leads the way. Save takes over on the last step or once all is in. */
  protected readonly saveReady = computed(() => this.isEdit || !this.problems().length || this.step() === STEPS.length - 1);

  protected readonly categories = signal<CategoryDto[]>([]);
  protected readonly taxClasses = signal<TaxClassDto[]>([]);
  protected readonly sizeCharts = signal<SizeChartSummary[]>([]);
  private readonly others = signal<ProductDto[]>([]);

  protected readonly d = signal<ProductDraft>(EMPTY_DRAFT);
  private readonly saved = signal(JSON.stringify(EMPTY_DRAFT));
  protected readonly changed = computed(() => JSON.stringify(this.d()) !== this.saved());

  // ---- What the chosen category asks for ---------------------------------
  protected readonly fewCategories = computed(() => this.categories().length <= FEW_CATEGORIES);
  protected readonly category = computed(() => this.categories().find((c) => c.id === this.d().categoryId));
  protected readonly attributes = computed(() => parseAttributeDefs(this.category()?.attributes));
  private readonly dimensions = computed(() => parseOptionTypes(this.category()?.optionTypes));
  private readonly sizeDimension = computed(() => this.dimensions().find((x) => x.inputType !== 'swatch'));
  private readonly hasSwatch = computed(() => this.dimensions().some((x) => x.inputType === 'swatch'));
  /** kg, litre… when this category is sold by measure, otherwise null. */
  protected readonly unit = computed(() => (this.category()?.pricingMode === 'per_measure' ? this.category()!.unitLabel || 'kg' : null));
  protected readonly sizeName = computed(() => this.sizeDimension()?.name || 'Size');
  // Rows stay on screen even if a new category does not use them: what is shown is what is saved.
  protected readonly showPacks = computed(() => !!this.sizeDimension() || this.d().packs.length > 0);
  protected readonly strayPacks = computed(() => !!this.category() && !this.sizeDimension() && this.d().packs.length > 0);
  protected readonly packsPriced = computed(() => { const s = this.sizeDimension(); return !s || !!this.unit() || s.affectsPrice; });
  protected readonly showColors = computed(() => this.hasSwatch() || this.d().colors.length > 0);
  protected readonly showSizeChart = this.hasSwatch;
  protected readonly showPrice = computed(() => !this.d().packs.length || !this.packsPriced());
  protected readonly showStock = computed(() => !this.d().packs.length);
  protected readonly morePresets = computed(() => {
    const have = new Set(this.d().packs.map((p) => p.name.trim().toLowerCase()));
    return (this.sizeDimension()?.presets ?? []).filter((x) => !have.has(x.trim().toLowerCase()));
  });
  protected readonly totalStock = computed(() => this.d().packs.reduce((n, p) => n + (p.stock ?? 0), 0));
  protected readonly taxClass = computed(() => this.taxClasses().find((t) => t.id === this.d().taxClassId));
  private readonly largest = computed(() => Math.max(...this.d().packs.map((p) => this.weight(p)), 0));

  // ---- Checks --------------------------------------------------------------
  protected readonly problems = computed<Problem[]>(() => {
    const d = this.d();
    const out: Problem[] = [];
    const need = (field: string, short: string, text: string) => out.push({ field, short, text });
    if (this.uploading()) need('photos', 'photos are uploading', 'Wait until the photos are uploaded.');
    else if (!d.photos.length) need('photos', 'a photo', 'Add at least one photo.');
    if (!d.name.trim()) need('name', 'the name', 'Enter the product name.');
    if (!this.category()) need('category', 'the category', 'Choose a category.');
    const sku = d.sku.trim();
    const twin = sku && this.others().find((p) => p.sku.toLowerCase() === sku.toLowerCase());
    if (!sku) need('sku', 'the SKU', 'Enter a SKU.');
    else if (twin) need('sku', 'a different SKU', `${twin.name} already uses this SKU.`);
    const seen = new Set<string>();
    for (const p of d.packs) {
      const name = p.name.trim().toLowerCase();
      if (!name) need(`pack-name-${p.id}`, 'a size name', 'Enter the size.');
      else if (seen.has(name)) need(`pack-name-${p.id}`, 'a repeated size', 'This size is listed twice.');
      seen.add(name);
      if (this.packsPriced() && !((this.priceOf(p) ?? 0) > 0)) need(`pack-price-${p.id}`, `the ${p.name || 'size'} price`, 'Enter a price.');
      if ((p.stock ?? 0) < 0 || !Number.isInteger(p.stock ?? 0)) need(`pack-stock-${p.id}`, `the ${p.name || 'size'} stock`, 'Use a whole number.');
    }
    if (this.category() && this.showPrice() && !((d.price ?? 0) > 0)) need('price', 'the price', 'Enter a price.');
    if (this.showStock() && ((d.stock ?? 0) < 0 || !Number.isInteger(d.stock ?? 0))) need('stock', 'the stock', 'Use a whole number.');
    for (const c of d.colors) if (!c.name.trim()) need(`color-${c.id}`, 'a colour name', 'Name this colour.');
    if ((d.compareAtPrice ?? 0) < 0) need('was', 'the old price', 'The old price cannot be negative.');
    if (!d.packs.length && (d.cost ?? 0) < 0) need('cost', 'the cost price', 'The cost price cannot be negative.');
    for (const p of d.packs) if ((p.cost ?? 0) < 0) need(`pack-cost-${p.id}`, `the ${p.name || 'size'} cost`, 'The cost price cannot be negative.');
    if ((d.lowStockThreshold ?? 0) < 0 || !Number.isInteger(d.lowStockThreshold ?? 0)) need('low', 'the stock alert', 'Use a whole number.');
    return out;
  });
  protected readonly missing = computed(() => {
    const names = [...new Set(this.problems().map((p) => p.short))];
    return names.length > 3 ? `${names.slice(0, 2).join(', ')} and ${names.length - 2} more` : names.join(', ').replace(/, ([^,]*)$/, ' and $1');
  });

  // ---- Preview -------------------------------------------------------------
  /** The product as the shop would receive it, drawn with the shop's own card. */
  protected readonly preview = computed<ProductDto>(() => {
    const d = this.d();
    const named = d.packs.filter((p, i, all) => p.name.trim() && all.findIndex((x) => x.name.trim() === p.name.trim()) === i);
    const packs = inOrder(named, this.unit());
    // With no stock at all the card is greyed out and hard to judge, so it is drawn in stock; a note below says otherwise.
    const stocked = this.totalStock() > 0;
    const prices = packs.map((p) => (this.packsPriced() ? this.priceOf(p) : d.price) ?? 0);
    const priced = prices.filter((p) => p > 0);
    return {
      id: this.productId ?? '', slug: d.slug || 'preview', sku: d.sku,
      name: d.name.trim() || 'Product name', categoryId: d.categoryId, categoryName: this.category()?.name,
      categoryPricingMode: this.category()?.pricingMode, categoryUnitLabel: this.category()?.unitLabel,
      price: packs.length ? (priced.length ? Math.min(...priced) : 0) : (d.price ?? 0),
      compareAtPrice: d.compareAtPrice ?? undefined,
      stockQuantity: d.stock || 1, lowStockThreshold: d.lowStockThreshold ?? 10,
      isActive: d.isActive, isFeatured: d.isFeatured, createdAt: '', colors: [],
      images: d.photos.map((p, i) => ({ id: `${i}`, productId: '', imageUrl: p.url, displayOrder: i, isPrimary: i === 0 })),
      sizes: packs.map((p, i) => ({ id: `${p.id}`, productId: '', name: p.name.trim(), displayOrder: i, stock: stocked ? (p.stock ?? 0) : 1, price: prices[i] })),
    };
  });
  protected readonly discounts = computed(() => packsOf(this.preview()).filter((p) => p.percentOff));
  /** Not mistakes, but worth knowing before saving. */
  protected readonly notes = computed(() => {
    const d = this.d();
    const out: string[] = [];
    const none = d.packs.filter((p) => !p.stock && p.name.trim()).map((p) => p.name.trim());
    if (d.packs.length ? this.totalStock() === 0 : !d.stock) out.push('Shows as sold out until you add stock.');
    else if (none.length) out.push(`${none.join(', ')} shows as sold out.`);
    if (d.isTaxable && !d.taxClassId) out.push('No GST is added, because no tax class is chosen.');
    if (!d.shortDescription.trim() && !d.description.trim()) out.push('Has no description yet.');
    return out;
  });

  ngOnInit(): void {
    this.storefront.load();
    this.load();
  }

  protected load(): void {
    this.loading.set(true);
    this.failed.set(false);
    forkJoin({
      categories: this.categoryApi.getAll().pipe(map((r) => r.data ?? [])),
      product: this.productId ? this.products.getById(this.productId).pipe(map((r) => r.data)) : of(null),
      // The page works without these three.
      tax: this.taxApi.getAll(false).pipe(map((r) => r.data ?? []), catchError(() => of([]))),
      charts: this.chartApi.listSummaries(false).pipe(map((c) => c.filter((x) => x.isActive)), catchError(() => of([]))),
      all: this.products.getAll().pipe(map((r) => r.data.products), catchError(() => of([]))),
      costs: this.productId ? this.profit.costs(this.productId).pipe(catchError(() => of(null))) : of([] as ProductCostRow[]),
    }).subscribe({
      next: ({ categories, product, tax, charts, all, costs }) => {
        // A product keeps its category even if that category is now hidden.
        this.categories.set(categories.filter((c) => c.isActive || c.id === product?.categoryId));
        this.taxClasses.set(tax);
        this.sizeCharts.set(charts);
        this.others.set(all.filter((p) => p.id !== this.productId));
        if (product) {
          const cat = categories.find((c) => c.id === product.categoryId);
          const draft = draftOf(product, cat?.pricingMode === 'per_measure' ? cat.unitLabel || 'kg' : null);
          this.costsKnown = costs !== null;
          const costOf = (pack: string) => costs?.find((c) => c.pack === pack)?.cost ?? null;
          this.d.set({ ...draft, cost: costOf(''), packs: draft.packs.map((k) => ({ ...k, cost: costOf(k.name) })) });
        } else if (this.categories().length === 1) {
          this.chooseCategory(this.categories()[0].id);
        }
        this.saved.set(JSON.stringify(this.d()));
        this.loading.set(false);
      },
      error: () => { this.failed.set(true); this.loading.set(false); },
    });
  }

  // ---- Editing ---------------------------------------------------------------
  protected set(part: Partial<ProductDraft>): void { this.d.update((d) => ({ ...d, ...part })); }
  protected setAttribute(name: string, value: unknown): void { this.set({ attributes: { ...this.d().attributes, [name]: value } }); }
  protected touch(field: string): void { this.touched.update((t) => new Set(t).add(field)); }

  /** The message under a field, once the person has been there or has tried to save. */
  protected error(field: string): string {
    if (!this.tried() && !this.touched().has(field) && !this.left().has(stepOf(field))) return '';
    return this.problems().find((p) => p.field === field)?.text ?? '';
  }

  protected chooseCategory(id: string): void {
    const unused = this.d().packs.every((p) => !p.stock && p.price === null);
    this.set({ categoryId: id });
    // The usual sizes appear by themselves. Rows that were already filled in are never replaced.
    if (!this.isEdit && unused) this.set({ packs: (this.sizeDimension()?.presets ?? []).map((x) => newPack(x)) });
  }

  protected suggestSku(): void {
    const words = this.d().name.toUpperCase().match(/[A-Z0-9]+/g) ?? [];
    const start = words.length > 1 ? words.slice(0, 3).map((w) => w[0]).join('') : (words[0] ?? 'SKU').slice(0, 3);
    const used = new Set(this.others().map((p) => p.sku.toUpperCase()));
    let n = 101;
    while (used.has(`${start}${n}`)) n++;
    this.set({ sku: `${start}${n}` });
  }

  protected addPack(name = ''): void {
    const pack = newPack(name);
    const packs = [...this.d().packs, pack];
    this.set({ packs: name ? inOrder(packs, this.unit()) : packs });
    if (!name) this.focus(`pack-name-${pack.id}`);
  }
  protected setPack(id: number, part: Partial<DraftPack>): void { this.set({ packs: this.d().packs.map((p) => (p.id === id ? { ...p, ...part } : p)) }); }
  protected removePack(id: number): void { this.set({ packs: this.d().packs.filter((p) => p.id !== id) }); }
  /** An emptied price box goes back to following the rate. */
  protected leavePrice(p: DraftPack, e: Event): void {
    this.touch(`pack-price-${p.id}`);
    const box = e.target as HTMLInputElement;
    if (box.value) return;
    const byRate = ratePrice(p, this.d().rate, this.unit());
    this.setPack(p.id, { price: null, ownPrice: false });
    // Written here as well: Angular skips it when the price was the same before the box was emptied.
    if (byRate !== null) box.value = `${byRate}`;
  }
  protected priceOf(p: DraftPack): number | null { return packPrice(p, this.d().rate, this.unit()); }
  /** What the rate would make this pack, when the price was typed and differs. */
  protected rateOffer(p: DraftPack): number | null {
    const by = ratePrice(p, this.d().rate, this.unit());
    return p.ownPrice && by !== null && by !== p.price ? by : null;
  }
  private weight(p: DraftPack): number { return measureOf(p.name, this.unit() ?? 'kg'); }

  // ---- Cost price (never shown in the shop) --------------------------------------
  /** A cost per kg fills every pack's cost by its weight. */
  protected setCostRate(rate: number | null): void {
    this.set({ costRate: rate });
    if (rate === null || !(rate >= 0) || !this.unit()) return;
    this.set({ packs: this.d().packs.map((p) => {
      const w = this.weight(p);
      return w > 0 ? { ...p, cost: Math.round(rate * w * 100) / 100 } : p;
    }) });
  }
  protected readonly packsMeasured = computed(() => !!this.unit() && this.d().packs.length > 0 && this.d().packs.some((p) => this.weight(p) > 0));
  /** What the product or pack sells for, before GST. */
  protected sellsFor(p: DraftPack | null): number | null { return p ? (this.packsPriced() ? this.priceOf(p) : this.d().price) : this.d().price; }
  /** Profit on one, and the margin, from a price and a cost. */
  protected profitOf(price: number | null, cost: number | null): { each: number; pct: number; tone: string } | null {
    if (price === null || cost === null || !(price > 0) || cost < 0) return null;
    const pct = Math.round(((price - cost) / price) * 1000) / 10;
    return { each: Math.round((price - cost) * 100) / 100, pct, tone: pct < 0 ? 'bad' : pct < 10 ? 'warn' : 'ok' };
  }
  /** Pouch size next to each row: area follows the weight, so 1 kg looks twice 500 g. */
  protected pouch(p: DraftPack): number {
    const w = this.weight(p);
    return this.unit() && w > 0 && this.largest() > 0 ? Math.max(0.45, Math.sqrt(w / this.largest())) : 0.8;
  }

  protected addColor(): void {
    const c: DraftColor = { id: nextId(), name: '', colorCode: '#8f1d2c' };
    this.set({ colors: [...this.d().colors, c] });
    this.focus(`color-${c.id}`);
  }
  protected setColor(id: number, part: Partial<DraftColor>): void { this.set({ colors: this.d().colors.map((c) => (c.id === id ? { ...c, ...part } : c)) }); }
  protected removeColor(id: number): void { this.set({ colors: this.d().colors.filter((c) => c.id !== id) }); }

  // ---- Steps ---------------------------------------------------------------------
  protected go(to: number, read = false): void {
    if (to === this.step()) return;
    this.left.update((s) => new Set(s).add(this.step()));
    this.step.set(to);
    window.scrollTo({ top: 0 });
    // From Back and Next, reading goes on at the top of the new step.
    if (read) afterNextRender(() => this.host.querySelector<HTMLElement>('.step:not([hidden]) h2')?.focus({ preventScroll: true }), { injector: this.injector });
  }

  protected stateOf(i: number): 'bad' | 'done' | '' {
    const missing = this.problems().some((p) => stepOf(p.field) === i);
    if (missing) return this.tried() || (this.left().has(i) && this.step() !== i) ? 'bad' : '';
    // Prices cannot be judged before there is a category, and the last step has nothing that must be filled in.
    const known = i === 2 ? !!this.category() : i === 3 ? this.left().has(3) : true;
    return this.isEdit || known ? 'done' : '';
  }

  // ---- Saving ------------------------------------------------------------------
  protected save(): void {
    if (this.saving()) return;
    this.saveError.set('');
    if (this.problems().length) return this.showProblems();
    this.saving.set(true);
    const body = saveDto(this.d(), { unit: this.unit(), packsPriced: this.packsPriced(), hasSizeChart: this.showSizeChart(), attributes: this.attributes(), slug: this.freeSlug(), isEdit: this.isEdit });
    const call: Observable<unknown> = this.productId ? this.products.update(this.productId, body) : this.products.create(body);
    call.subscribe({
      next: (r) => {
        const done = (note = '') => {
          this.saved.set(JSON.stringify(this.d()));
          this.snack.open(`${body.name} ${this.isEdit ? 'is updated' : 'is added to your products'}${note}`, 'Close', { duration: note ? 8000 : 3000, horizontalPosition: 'end', verticalPosition: 'top' });
          this.router.navigate(['/products']);
        };
        // Cost prices are kept apart from the product, so the shop never receives them.
        const id = this.productId ?? (r as { data?: { id?: string } })?.data?.id;
        const costs = costsOf(this.d());
        const any = costs.cost !== null || costs.packs.some((p) => p.cost !== null);
        if (!id || !this.costsKnown || (!this.isEdit && !any)) return done();
        this.profit.saveProductCosts(id, costs).subscribe({
          next: () => done(),
          error: (e) => done(`, but its cost prices were not saved: ${e?.error?.message || 'please enter them again'}.`),
        });
      },
      error: (e) => {
        this.saving.set(false);
        this.saveError.set(`Not saved. ${e?.error?.message || e?.message || 'Please try again.'}`);
      },
    });
  }

  /** Marks everything that is missing and goes to the first of it. */
  protected showProblems(): void {
    this.tried.set(true);
    this.focus(this.problems()[0].field);
  }

  /** The web address of a new product. Two products cannot share one, so a second gets a number. */
  private freeSlug(): string {
    const d = this.d();
    if (d.slug.trim()) return d.slug.trim();
    const base = slugOf(d.name) || slugOf(d.sku) || 'product';
    const used = new Set(this.others().map((p) => p.slug));
    let slug = base;
    for (let n = 2; used.has(slug); n++) slug = `${base}-${n}`;
    return slug;
  }

  private focus(field: string): void {
    this.go(stepOf(field));
    afterNextRender(() => {
      const el = this.host.querySelector<HTMLElement>(`#f-${field}`);
      const calm = matchMedia('(prefers-reduced-motion: reduce)').matches;
      (el?.closest('.field, .pack, .card') ?? el)?.scrollIntoView({ block: 'center', behavior: calm ? 'auto' : 'smooth' });
      el?.focus({ preventScroll: true });
    }, { injector: this.injector });
  }

  // ---- Leaving -------------------------------------------------------------------
  protected onUnload(e: BeforeUnloadEvent): void { if (this.changed()) e.preventDefault(); }

  /** Asked by the router before another page opens. */
  canLeave(): boolean | Observable<boolean> {
    if (!this.changed()) return true;
    return this.dialog.open(ConfirmDialogComponent, {
      data: { title: 'Leave without saving?', message: 'What you entered on this page will be lost.', confirmText: 'Leave', cancelText: 'Stay', confirmColor: 'warn' },
    }).afterClosed().pipe(map(Boolean));
  }
}
