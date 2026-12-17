import { Component, HostListener, OnInit, inject, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { RouterLink } from '@angular/router';
import { forkJoin } from 'rxjs';
import { ProductDto } from '../../core/models';
import { DEFAULT_STOREFRONT, OpeningProduct, StorefrontContent } from '../../core/models/storefront.model';
import { ProductService } from '../../core/services';
import { StorefrontService } from '../../core/services/storefront.service';
import { underWhite } from '../../core/utils/color';
import type { JarFill } from '../../shared/components/nut-bowl/nut-shapes';
import { TINT_HEX, fillOf, tintName } from '../../shared/shop/tint';
import { PictureFieldComponent } from './picture-field.component';

interface Row {
  product: ProductDto;
  setting: OpeningProduct;
  auto: JarFill | null;
  autoColor: string;
  soldOut: boolean;
}
type PartId = 'opening' | 'home' | 'facts' | 'about' | 'contact' | 'signin';

const FILLS: { value: JarFill; name: string }[] = [
  { value: 'honey', name: 'Honey' },
  { value: 'saffron', name: 'Saffron' },
  { value: 'shilajit', name: 'Shilajit' },
  { value: 'almond', name: 'Almonds' },
  { value: 'cashew', name: 'Cashews' },
  { value: 'pistachio', name: 'Pistachios' },
  { value: 'walnut', name: 'Walnuts' },
  { value: 'golden-raisin', name: 'Golden raisins' },
  { value: 'raisin', name: 'Black raisins' },
  { value: 'date', name: 'Dates' },
  { value: 'dark-date', name: 'Dark dates' },
  { value: 'mix', name: 'Mixed nuts' },
];

const PARTS: { id: PartId; name: string; icon: string; keys: (keyof StorefrontContent)[] }[] = [
  { id: 'opening', name: '3D opening', icon: 'badge-3d', keys: ['opening'] },
  { id: 'home', name: 'Homepage', icon: 'house', keys: ['announcement', 'shelf', 'film', 'categories', 'more', 'picks'] },
  { id: 'facts', name: 'Promises', icon: 'patch-check', keys: ['facts'] },
  { id: 'about', name: 'About page', icon: 'info-circle', keys: ['about'] },
  { id: 'contact', name: 'Contact page', icon: 'chat-dots', keys: ['contact'] },
  { id: 'signin', name: 'Sign-in pages', icon: 'box-arrow-in-right', keys: ['signIn'] },
];

/** Admin > Shop Design: what the shop shows. Nothing reaches shoppers until Save. */
@Component({
  selector: 'app-shop-design',
  imports: [FormsModule, RouterLink, PictureFieldComponent],
  templateUrl: './shop-design.component.html',
  styleUrl: './shop-design.component.scss',
})
export class ShopDesignComponent implements OnInit {
  private readonly storefront = inject(StorefrontService);
  private readonly productApi = inject(ProductService);

  protected readonly fills = FILLS;
  protected readonly parts = PARTS;
  protected readonly part = signal<PartId>('opening');
  protected readonly loading = signal(true);
  protected readonly failed = signal(false);
  protected readonly saving = signal(false);
  protected readonly message = signal<{ ok: boolean; text: string } | null>(null);

  protected c: StorefrontContent = structuredClone(DEFAULT_STOREFRONT);
  protected rows: Row[] = [];
  private saved = '';
  /** The line-up is only stored once someone changes it; until then new products arrange themselves. */
  private arranged = false;

  ngOnInit(): void {
    this.load();
  }

  protected load(): void {
    this.loading.set(true);
    this.failed.set(false);
    this.message.set(null);
    forkJoin({ content: this.storefront.fetch(), products: this.productApi.getAll() }).subscribe({
      next: ({ content, products }) => {
        this.fill(content, products.data.products.filter((p) => p.isActive));
        this.saved = JSON.stringify(this.document());
        this.loading.set(false);
      },
      error: () => {
        this.loading.set(false);
        this.failed.set(true);
      },
    });
  }

  private fill(content: StorefrontContent, products: ProductDto[]): void {
    this.c = structuredClone(content);
    this.arranged = this.c.opening.products.length > 0;
    const settings = new Map(this.c.opening.products.map((s) => [s.id, s]));
    const order = [...settings.keys()];
    const at = (p: ProductDto) => (settings.has(p.id) ? order.indexOf(p.id) : order.length);
    this.rows = [...products]
      .sort((a, b) => at(a) - at(b) || Number(b.isFeatured) - Number(a.isFeatured) || +new Date(b.createdAt || 0) - +new Date(a.createdAt || 0))
      .map((product) => ({
        product,
        setting: settings.get(product.id) ?? { id: product.id, show: true, fill: '', color: '' },
        auto: fillOf(product.name, product.categoryName),
        autoColor: TINT_HEX[tintName(product.name, product.categoryName)],
        soldOut: product.sizes.length ? product.sizes.every((s) => (s.stock ?? 0) <= 0) : product.stockQuantity <= 0,
      }));
  }

  /** What would be saved right now. */
  private document(): StorefrontContent {
    return { ...this.c, opening: { ...this.c.opening, products: this.arranged ? this.rows.map((r) => r.setting) : [] } };
  }

  protected changed(): boolean {
    return !this.loading() && !this.failed() && JSON.stringify(this.document()) !== this.saved;
  }

  // ---- 3D line-up ----
  protected touch(): void {
    this.arranged = true;
  }

  protected move<T>(list: T[], from: number, by: number): void {
    const to = from + by;
    if (to >= 0 && to < list.length) list.splice(to, 0, ...list.splice(from, 1));
  }

  protected fillName(fill: JarFill | null): string {
    return FILLS.find((f) => f.value === fill)?.name ?? '';
  }

  /** The colour as the shop will show it: darkened where white text would not be readable. */
  protected color(r: Row): string {
    return underWhite(r.setting.color) ?? r.autoColor;
  }

  // ---- Saving ----
  protected save(): void {
    const content = this.document();
    this.saving.set(true);
    this.message.set(null);
    this.storefront.save(content).subscribe({
      next: () => {
        this.saving.set(false);
        this.saved = JSON.stringify(content);
        this.message.set({ ok: true, text: 'Saved. Shoppers see it the next time they open the shop.' });
      },
      error: (e) => {
        this.saving.set(false);
        this.message.set({ ok: false, text: e?.error?.message || e?.message || 'Your changes were not saved. Please try again.' });
      },
    });
  }

  protected discard(): void {
    if (confirm('Throw away the changes you have not saved?')) this.load();
  }

  /** Puts the part being edited back to what the shop came with. Still needs Save. */
  protected resetPart(): void {
    const part = PARTS.find((p) => p.id === this.part())!;
    if (!confirm(`Put “${part.name}” back to how it was at the start?`)) return;
    const start = structuredClone(DEFAULT_STOREFRONT);
    const next = { ...this.document(), ...Object.fromEntries(part.keys.map((k) => [k, start[k]])) } as StorefrontContent;
    this.fill(next, this.rows.map((r) => r.product));
  }

  @HostListener('window:beforeunload', ['$event'])
  protected warn(e: BeforeUnloadEvent): void {
    if (this.changed()) e.preventDefault();
  }
}
