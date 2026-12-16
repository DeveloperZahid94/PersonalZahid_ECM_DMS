import { Injectable, computed, inject, signal } from '@angular/core';
import { CategoryDto, ProductDto } from '../models';
import { CategoryService } from './category.service';
import { ProductService } from './product.service';

const FRESH_FOR = 60_000;

/**
 * Products and categories shared by every shop page. Pages show what is already
 * here at once, and `load` refreshes it in the background when it is over a minute old.
 */
@Injectable({ providedIn: 'root' })
export class ShopCatalogService {
  private readonly productApi = inject(ProductService);
  private readonly categoryApi = inject(CategoryService);

  private readonly allProducts = signal<ProductDto[] | null>(null);
  private readonly allCategories = signal<CategoryDto[]>([]);
  private loadedAt = 0;
  private busy = false;

  readonly failed = signal(false);
  readonly ready = computed(() => this.allProducts() !== null);
  readonly products = computed(() => this.allProducts() ?? []);
  /** Categories that have something to show, in the order set by the admin. */
  readonly categories = computed(() => {
    const used = new Set(this.products().map((p) => p.categoryId));
    return this.allCategories().filter((c) => used.has(c.id));
  });

  load(force = false): void {
    if (this.busy || (!force && Date.now() - this.loadedAt < FRESH_FOR)) return;
    this.busy = true;
    this.failed.set(false);
    this.productApi.getAll().subscribe({
      next: (r) => {
        this.busy = false;
        this.loadedAt = Date.now();
        this.allProducts.set((r.data?.products ?? []).filter((p) => p.isActive));
      },
      error: () => {
        this.busy = false;
        this.failed.set(true);
      },
    });
    this.categoryApi.getAll().subscribe({
      next: (r) => {
        const list = (r.data ?? []).filter((c) => c.isActive);
        this.allCategories.set(list.sort((a, b) => a.displayOrder - b.displayOrder));
      },
      // The shop works without categories; only the product call decides `failed`.
      error: () => {},
    });
  }

  category(id: string): CategoryDto | undefined {
    return this.allCategories().find((c) => c.id === id);
  }
}
