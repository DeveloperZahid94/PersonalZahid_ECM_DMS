import { A11yModule } from '@angular/cdk/a11y';
import { ChangeDetectionStrategy, Component, OnInit, computed, inject, output, signal } from '@angular/core';
import { Router, RouterLink } from '@angular/router';
import { ShopCatalogService } from '../../core/services/shop-catalog.service';
import { firstPack, packsOf } from './pack';
import { RupeePipe } from './rupee.pipe';
import { tintOf } from './tint';

/** Search over the top of the page, with results as you type. */
@Component({
  selector: 'app-search-panel',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [A11yModule, RouterLink, RupeePipe],
  host: { '(document:keydown.escape)': 'closed.emit()' },
  template: `
    <div class="scrim" (click)="closed.emit()"></div>
    <section role="dialog" aria-modal="true" aria-label="Search the shop" cdkTrapFocus>
      <form role="search" (submit)="$event.preventDefault(); all()">
        <i class="bi bi-search" aria-hidden="true"></i>
        <input #box cdkFocusInitial type="search" enterkeyhint="search" autocomplete="off" placeholder="Almonds, dates, gift boxes" aria-label="Search products"
               [value]="term()" (input)="term.set(box.value)">
        <button type="button" class="sh-icon" (click)="closed.emit()" aria-label="Close search"><i class="bi bi-x-lg" aria-hidden="true"></i></button>
      </form>

      @if (term().trim()) {
        @if (results().length) {
          <ul>
            @for (p of results(); track p.id) {
              <li [class]="p.tint">
                <a [routerLink]="['/shop/product', p.slug]" (click)="closed.emit()">
                  @if (p.image) { <img [src]="p.image" alt=""> } @else { <span class="sh-noimg"><i class="bi bi-image" aria-hidden="true"></i></span> }
                  <span><strong>{{ p.name }}</strong><small>{{ p.category }}</small></span>
                  <b>{{ p.price | rupee }}@if (p.pack) { <small>{{ p.pack }}</small> }</b>
                </a>
              </li>
            }
          </ul>
          @if (found().length > results().length) {
            <button type="button" class="sh-more" (click)="all()">See all {{ found().length }} results <i class="bi bi-arrow-right" aria-hidden="true"></i></button>
          }
        } @else if (catalog.ready()) {
          <p class="none">Nothing matches “{{ term().trim() }}”. Try a shorter word, or pick a category below.</p>
        }
      }
      @if (catalog.categories().length && results().length === 0) {
        <nav aria-label="Categories">
          @for (c of catalog.categories(); track c.id) {
            <a [routerLink]="['/shop/category', c.slug]" [class]="tint(c.name)" (click)="closed.emit()">{{ c.name }}</a>
          }
        </nav>
      }
    </section>
  `,
  styles: `
    .scrim { position: fixed; inset: 0; z-index: 1190; background: rgb(6 2 4 / 0.72); animation: sh-fade 0.2s ease both; }
    section {
      position: fixed; z-index: 1191; inset: 0 0 auto; max-height: 100dvh; overflow-y: auto; overscroll-behavior: contain;
      padding: calc(0.75rem + env(safe-area-inset-top)) clamp(1rem, 4vw, 2.5rem) 1.5rem; background: var(--sh-surface); border-radius: 0 0 28px 28px;
      animation: down 0.35s var(--sh-ease) both;
    }
    section > * { max-width: 760px; margin-inline: auto; }
    form { display: flex; align-items: center; gap: 0.75rem; border-bottom: 2px solid var(--sh-ink); font-size: 1.25rem; }
    input { flex: 1; min-width: 0; min-height: 60px; border: 0; background: none; outline: 0; font-family: var(--sh-display); font-size: clamp(1.2rem, 4.5vw, 1.6rem); font-weight: 600; letter-spacing: -0.005em; }
    input::placeholder { color: #8b727c; }
    input::-webkit-search-cancel-button { display: none; }
    li + li { border-top: 1px solid var(--sh-line); }
    li a { display: grid; grid-template-columns: 60px 1fr auto; align-items: center; gap: 1rem; padding-block: 0.7rem; }
    li a:hover strong { color: var(--sh-accent-text); }
    img, .sh-noimg { width: 60px; height: 60px; object-fit: cover; border-radius: 12px; background: var(--tint); }
    li strong { display: block; font-weight: 650; line-height: 1.3; }
    li small { display: block; color: var(--sh-muted); font-size: 0.85rem; font-weight: 450; }
    li b { font-weight: 700; text-align: right; line-height: 1.3; }
    .sh-more { border: 0; background: none; padding: 0; cursor: pointer; }
    .none { padding-block: 1.25rem; color: var(--sh-ink-2); }
    nav { display: flex; flex-wrap: wrap; gap: 0.5rem; margin-top: 1.25rem; }
    nav a { display: inline-flex; align-items: center; min-height: 44px; padding: 0.4rem 1.1rem; border-radius: 99px; background: var(--tint); color: var(--tint-ink); font-weight: 650; }
    @keyframes down { from { transform: translateY(-100%); } }
  `,
})
export class SearchPanelComponent implements OnInit {
  readonly closed = output<void>();
  protected readonly catalog = inject(ShopCatalogService);
  private readonly router = inject(Router);

  protected readonly term = signal('');
  protected readonly tint = (name: string) => tintOf(name);

  protected readonly found = computed(() => {
    const words = this.term().toLowerCase().split(/\s+/).filter(Boolean);
    if (!words.length) return [];
    return this.catalog.products().filter((p) => {
      const text = `${p.name} ${p.categoryName ?? ''} ${p.shortDescription ?? ''}`.toLowerCase();
      return words.every((w) => text.includes(w));
    });
  });
  protected readonly results = computed(() =>
    this.found().slice(0, 6).map((p) => {
      const pack = firstPack(packsOf(p));
      return { id: p.id, slug: p.slug, name: p.name, category: p.categoryName, image: p.images[0]?.imageUrl, price: pack.price, pack: pack.name, tint: tintOf(p.name, p.categoryName) };
    }),
  );

  ngOnInit(): void {
    this.catalog.load();
  }

  protected all(): void {
    const search = this.term().trim();
    if (!search) return;
    this.closed.emit();
    void this.router.navigate(['/shop/products'], { queryParams: { search } });
  }
}
