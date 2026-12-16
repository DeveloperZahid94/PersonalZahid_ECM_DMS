import { A11yModule } from '@angular/cdk/a11y';
import { Component, OnDestroy, OnInit, computed, inject, signal } from '@angular/core';
import { takeUntilDestroyed, toSignal } from '@angular/core/rxjs-interop';
import { MatMenuModule } from '@angular/material/menu';
import { NavigationEnd, NavigationStart, Router, RouterLink, RouterLinkActive, RouterOutlet } from '@angular/router';
import { AuthService, CartService } from '../../core/services';
import { ShopCatalogService } from '../../core/services/shop-catalog.service';
import { StorefrontService } from '../../core/services/storefront.service';
import { ThemeService } from '../../core/services/theme.service';
import { ChatWidgetComponent } from '../../shared/chat-widget/chat-widget.component';
import { ImpersonationBannerComponent } from '../../shared/impersonation-banner/impersonation-banner.component';
import { BagPanelComponent } from '../../shared/shop/bag-panel.component';
import { rupee } from '../../shared/shop/rupee.pipe';
import { SearchPanelComponent } from '../../shared/shop/search-panel.component';
import { footerOf, initials, taglineOf } from '../../shared/shop/shop-copy';

@Component({
  selector: 'app-customer-layout',
  host: { '(window:scroll)': 'onScroll()' },
  imports: [
    A11yModule, RouterOutlet, RouterLink, RouterLinkActive, MatMenuModule, ChatWidgetComponent, ImpersonationBannerComponent,
    BagPanelComponent, SearchPanelComponent,
  ],
  template: `
    <div class="customer-layout" [class.has-tabs]="showTabs()" [class.has-buybar]="onProduct()">
      <a class="skip" href="#main" (click)="$event.preventDefault(); main.focus()">Skip to the content</a>
      <app-impersonation-banner />

      @if (strip() && !inCheckout() && !onHome()) {
        <p class="strip">{{ strip() }}</p>
      }

      <header class="top" [class.clear]="overStage()">
        <div class="sh-wrap bar">
          <a class="brand" routerLink="/shop" [attr.aria-label]="theme.getBrandName() + ', home'">
            @if (theme.getLogoUrl(); as logo) { <img [src]="logo" alt=""> }
            <span>{{ theme.getBrandName() }}</span>
          </a>

          @if (!inCheckout()) {
            <nav class="links" aria-label="Main">
              <a routerLink="/shop/products" routerLinkActive="on">Shop all</a>
              <a routerLink="/shop/featured" routerLinkActive="on">Our picks</a>
              <a routerLink="/shop/about" routerLinkActive="on">About</a>
              <a routerLink="/shop/contact" routerLinkActive="on">Contact</a>
            </nav>
            <button type="button" class="find" (click)="searching.set(true)"><i class="bi bi-search" aria-hidden="true"></i> Search for almonds, dates…</button>
          }

          <div class="acts">
            @if (inCheckout()) {
              <span class="safe"><i class="bi bi-lock-fill" aria-hidden="true"></i> Checkout</span>
            } @else {
              @if (isAuthenticated()) {
                <button type="button" class="me wide" [matMenuTriggerFor]="account"><span>{{ userInitials() }}</span> {{ user()?.firstName || 'Account' }} <i class="bi bi-chevron-down" aria-hidden="true"></i></button>
                <mat-menu #account="matMenu" xPosition="before">
                  <button mat-menu-item routerLink="/shop/account"><i class="bi bi-person" aria-hidden="true"></i>My account</button>
                  <button mat-menu-item routerLink="/shop/orders"><i class="bi bi-box-seam" aria-hidden="true"></i>My orders</button>
                  <button mat-menu-item (click)="logout()"><i class="bi bi-box-arrow-right" aria-hidden="true"></i>Sign out</button>
                </mat-menu>
              } @else {
                <a class="text wide" routerLink="/shop/track-order">Track order</a>
                <a class="text wide" routerLink="/auth/login">Sign in</a>
              }
              <button type="button" class="sh-icon" [class.wide]="!onProduct()" (click)="openBag()" [attr.aria-label]="bagLabel()">
                <i class="bi bi-bag" aria-hidden="true"></i>@if (bagCount()) { <b class="count">{{ bagCount() }}</b> }
              </button>
              <button type="button" class="sh-icon narrow" (click)="menuOpen.set(true)" aria-label="Menu" [attr.aria-expanded]="menuOpen()"><i class="bi bi-list" aria-hidden="true"></i></button>
            }
          </div>
        </div>
      </header>

      <main #main id="main" tabindex="-1"><router-outlet /></main>

      @if (!inCheckout()) {
        <footer class="foot">
          <div class="sh-wrap">
            <div class="cols">
              <section>
                <p>{{ tagline() }}</p>
                @if (footerText(); as text) { <p>{{ text }}</p> }
                @if (info()?.storeAddress; as address) { <p><i class="bi bi-geo-alt" aria-hidden="true"></i> {{ address }}</p> }
                @if (info()?.supportPhone; as phone) { <p><a [href]="'tel:' + phone"><i class="bi bi-telephone" aria-hidden="true"></i> {{ phone }}</a></p> }
                @if (info()?.supportEmail; as email) { <p><a [href]="'mailto:' + email"><i class="bi bi-envelope" aria-hidden="true"></i> {{ email }}</a></p> }
              </section>
              <nav aria-label="Shop">
                <h2>Shop</h2>
                <a routerLink="/shop/products">All products</a>
                @for (c of footCategories(); track c.id) { <a [routerLink]="['/shop/category', c.slug]">{{ c.name }}</a> }
              </nav>
              <nav aria-label="Help">
                <h2>Help</h2>
                <a routerLink="/shop/track-order">Track an order</a>
                <a routerLink="/shop/shipping-policy">Delivery</a>
                <a routerLink="/shop/return-policy">Returns and refunds</a>
                <a routerLink="/shop/contact">Contact us</a>
              </nav>
              <nav aria-label="Company">
                <h2>{{ theme.getBrandName() }}</h2>
                <a routerLink="/shop/about">About us</a>
                <a routerLink="/shop/privacy-policy">Privacy</a>
                <a routerLink="/shop/terms">Terms</a>
              </nav>
            </div>
            <p class="wordmark" aria-hidden="true" [style.--n]="theme.getBrandName().length">{{ theme.getBrandName() }}</p>
            <div class="base">
              <p>© {{ theme.theme()?.copyrightText || year + ' ' + theme.getBrandName() }}</p>
              @if (socials().length) {
                <p class="social">
                  @for (s of socials(); track s.name) { <a class="sh-icon" [href]="s.url" target="_blank" rel="noopener" [attr.aria-label]="s.name"><i class="bi" [class]="s.icon" aria-hidden="true"></i></a> }
                </p>
              }
            </div>
          </div>
        </footer>
      }

      @if (showTabs()) {
        <nav class="tabs" aria-label="Quick links">
          <a routerLink="/shop" routerLinkActive="on" [routerLinkActiveOptions]="{ exact: true }"><i class="bi bi-house" aria-hidden="true"></i>Home</a>
          <a routerLink="/shop/products" routerLinkActive="on"><i class="bi bi-grid" aria-hidden="true"></i>Shop</a>
          <button type="button" (click)="searching.set(true)"><i class="bi bi-search" aria-hidden="true"></i>Search</button>
          <button type="button" (click)="openBag()" [attr.aria-label]="bagLabel()"><i class="bi bi-bag" aria-hidden="true">@if (bagCount()) { <b class="count">{{ bagCount() }}</b> }</i>Bag</button>
          <a routerLink="/shop/account" routerLinkActive="on"><i class="bi bi-person" aria-hidden="true"></i>Account</a>
        </nav>
      }

      @if (!inCheckout()) {
        @if (whatsappLink(); as link) {
          <a class="whatsapp" [href]="link" target="_blank" rel="noopener" aria-label="Chat with us on WhatsApp"><i class="bi bi-whatsapp" aria-hidden="true"></i></a>
        }
        @if (theme.theme()?.enableLiveChat) { <app-chat-widget [class.above]="!!whatsappLink()" /> }
      }

      @if (menuOpen()) {
        <div class="sh-scrim" (click)="menuOpen.set(false)" (keydown.escape)="menuOpen.set(false)">
          <div class="sh-sheet menu" role="dialog" aria-modal="true" aria-label="Menu" cdkTrapFocus cdkTrapFocusAutoCapture (click)="$event.stopPropagation()">
            <header>
              <h2 class="sh-h3">{{ isAuthenticated() ? 'Hello, ' + (user()?.firstName || 'there') : 'Menu' }}</h2>
              <button type="button" class="sh-icon" (click)="menuOpen.set(false)" aria-label="Close menu"><i class="bi bi-x-lg" aria-hidden="true"></i></button>
            </header>
            <nav (click)="menuOpen.set(false)">
              <a routerLink="/shop/products">Shop all</a>
              <a routerLink="/shop/featured">Our picks</a>
              @if (isAuthenticated()) { <a routerLink="/shop/orders">My orders</a> } @else { <a routerLink="/shop/track-order">Track an order</a> }
              <a routerLink="/shop/about">About us</a>
              <a routerLink="/shop/contact">Contact us</a>
              <a routerLink="/shop/shipping-policy">Delivery</a>
              <a routerLink="/shop/return-policy">Returns and refunds</a>
            </nav>
            @if (isAuthenticated()) {
              <button type="button" class="sh-btn sh-btn--line sh-btn--block" (click)="menuOpen.set(false); logout()">Sign out</button>
            } @else {
              <div class="auth" (click)="menuOpen.set(false)">
                <a class="sh-btn" routerLink="/auth/login">Sign in</a>
                <a class="sh-btn sh-btn--line" routerLink="/auth/register">Create account</a>
              </div>
            }
          </div>
        </div>
      }
      @if (searching()) { <app-search-panel (closed)="searching.set(false)" /> }
      <app-bag-panel />
    </div>
  `,
  styleUrl: './customer-layout.component.scss',
})
export class CustomerLayoutComponent implements OnInit, OnDestroy {
  private readonly auth = inject(AuthService);
  private readonly cart = inject(CartService);
  private readonly catalog = inject(ShopCatalogService);
  private readonly storefront = inject(StorefrontService);
  private readonly router = inject(Router);
  protected readonly theme = inject(ThemeService);

  protected readonly menuOpen = signal(false);
  protected readonly searching = signal(false);
  protected readonly year = new Date().getFullYear();

  private readonly url = signal(this.router.url);
  protected readonly inCheckout = computed(() => /^\/shop\/checkout(\?|$)/.test(this.url()));
  protected readonly onHome = computed(() => /^\/shop\/?([?#]|$)/.test(this.url()));
  private readonly pastStage = signal(false);
  /** Over the 3D opening the header has no ground of its own. */
  protected readonly overStage = computed(() => this.onHome() && !this.pastStage());
  protected readonly onProduct = computed(() => this.url().startsWith('/shop/product/'));
  /** The product page has its own bar at the bottom, and checkout should have no exits. */
  protected readonly showTabs = computed(() => !this.inCheckout() && !this.onProduct());

  protected readonly isAuthenticated = this.auth.isAuthenticated;
  protected readonly user = toSignal(this.auth.currentUser$);
  protected readonly userInitials = computed(() => initials(this.user()?.firstName, this.user()?.lastName));
  protected readonly bagCount = this.cart.totalItems;
  protected readonly bagLabel = computed(() => `Bag, ${this.bagCount()} ${this.bagCount() === 1 ? 'item' : 'items'}`);

  protected readonly info = this.theme.storeInfo;
  protected readonly tagline = computed(() => taglineOf(this.theme.theme()));
  protected readonly footerText = computed(() => footerOf(this.info()));
  /** The admin's own line, or the free delivery limit from the store settings. */
  protected readonly strip = computed(() => {
    if (!this.storefront.ready()) return '\u00a0';
    const { show, text } = this.storefront.content().announcement;
    if (!show) return '';
    const free = this.theme.theme()?.freeShippingThreshold ?? 0;
    return text.trim() || (free > 0 ? `Free delivery on orders over ${rupee(free)}` : '');
  });
  protected readonly footCategories = computed(() => this.catalog.categories().slice(0, 6));
  protected readonly whatsappLink = computed(() => {
    this.info();
    return this.theme.getWhatsappLink(`Hi ${this.theme.getBrandName()}, I have a question.`);
  });
  protected readonly socials = computed(() => {
    const i = this.info();
    return [
      { name: 'Facebook', icon: 'bi-facebook', url: i?.facebookUrl },
      { name: 'Instagram', icon: 'bi-instagram', url: i?.instagramUrl },
      { name: 'X', icon: 'bi-twitter-x', url: i?.twitterUrl },
      { name: 'YouTube', icon: 'bi-youtube', url: i?.youtubeUrl },
      { name: 'LinkedIn', icon: 'bi-linkedin', url: i?.linkedinUrl },
      { name: 'Pinterest', icon: 'bi-pinterest', url: i?.pinterestUrl },
    ].filter((s) => !!s.url);
  });

  constructor() {
    this.router.events.pipe(takeUntilDestroyed()).subscribe((e) => {
      if (e instanceof NavigationStart) this.closeAll();
      if (e instanceof NavigationEnd) {
        this.url.set(e.urlAfterRedirects);
        this.pastStage.set(false);
      }
    });
  }

  protected onScroll(): void {
    const stage = this.onHome() ? document.querySelector('app-stage') : null;
    this.pastStage.set(!!stage && stage.getBoundingClientRect().bottom < 90);
  }

  ngOnInit(): void {
    if (this.isAuthenticated()) this.cart.loadCart().subscribe();
    this.theme.getStoreInfo().subscribe();
    this.catalog.load();
    this.storefront.load();
  }

  ngOnDestroy(): void {
    this.closeAll();
  }

  protected openBag(): void {
    this.cart.bagOpen.set(true);
  }

  protected logout(): void {
    this.auth.logout();
  }

  private closeAll(): void {
    this.menuOpen.set(false);
    this.searching.set(false);
    this.cart.bagOpen.set(false);
  }
}
