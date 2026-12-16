import { Injectable, computed, inject, signal } from '@angular/core';
import { Observable, map, tap } from 'rxjs';
import type { JarFill } from '../../shared/components/nut-bowl/nut-shapes';
import { TINT_HEX, fillOf, tintName } from '../../shared/shop/tint';
import { ApiResponse, ProductDto } from '../models';
import { DEFAULT_STOREFRONT, StorefrontContent, withDefaults } from '../models/storefront.model';
import { underWhite } from '../utils/color';
import { ApiService } from './api.service';

const FRESH_FOR = 60_000;

/** What the shop shows, as set by the admin under Shop Design. */
@Injectable({ providedIn: 'root' })
export class StorefrontService {
  private readonly api = inject(ApiService);
  private loadedAt = 0;

  readonly content = signal<StorefrontContent>(DEFAULT_STOREFRONT);
  /** True once the answer is in, even if it was "nothing saved" or an error. */
  readonly ready = signal(false);

  private readonly looks = computed(() => new Map(this.content().opening.products.map((p) => [p.id, p])));

  /** Loads for the shop. A failure leaves the built-in text in place: the shop never waits on this. */
  load(): void {
    if (Date.now() - this.loadedAt < FRESH_FOR) return;
    this.loadedAt = Date.now();
    this.fetch().subscribe({ next: (c) => this.content.set(c), error: () => this.ready.set(true), complete: () => this.ready.set(true) });
  }

  fetch(): Observable<StorefrontContent> {
    return this.api.get<ApiResponse<Partial<StorefrontContent> | null>>('storefront').pipe(map((r) => withDefaults(r.data)));
  }

  save(content: StorefrontContent): Observable<ApiResponse<unknown>> {
    // The shop asks again on its next visit, so a save in demo mode never shows up in the real shop.
    return this.api.put<ApiResponse<unknown>>('storefront', content).pipe(tap(() => (this.loadedAt = 0)));
  }

  /** The admin's colour for a product, safe under white text, or null to use the automatic one. */
  color(p: ProductDto): string | null {
    return underWhite(this.looks().get(p.id)?.color);
  }

  colorOrAuto(p: ProductDto): string {
    return this.color(p) ?? TINT_HEX[tintName(p.name, p.categoryName)];
  }

  fill(p: ProductDto): JarFill | null {
    return this.looks().get(p.id)?.fill || fillOf(p.name, p.categoryName);
  }

  /** Products for the 3D opening: the admin's order first, then anything new, minus what is switched off. */
  forOpening(products: ProductDto[]): ProductDto[] {
    const looks = this.looks();
    const order = [...looks.keys()];
    const at = (p: ProductDto) => (looks.has(p.id) ? order.indexOf(p.id) : order.length);
    return products.filter((p) => looks.get(p.id)?.show !== false).sort((a, b) => at(a) - at(b));
  }
}
