import { Component, OnInit, OnDestroy, inject, signal, computed } from '@angular/core';
import { CommonModule } from '@angular/common';
import { RouterModule, Router } from '@angular/router';
import { FormsModule } from '@angular/forms';
import { MatSnackBar, MatSnackBarModule } from '@angular/material/snack-bar';
import { MatDialog, MatDialogModule } from '@angular/material/dialog';
import { ProductService, CategoryService, CartService, AuthService, BannerService } from '../../../core/services';
import { ThemeService } from '../../../core/services/theme.service';
import { ProductDto, CategoryDto, BannerDto, BannerSettingsDto } from '../../../core/models';
import { QuickSignupModalComponent } from '../../../shared/components/quick-signup-modal/quick-signup-modal.component';

@Component({
  selector: 'app-homepage',
  standalone: true,
  imports: [
    CommonModule,
    RouterModule,
    FormsModule,
    MatSnackBarModule,
    MatDialogModule
  ],
  template: `
    <div class="homepage-container">
      <!-- Hero Section with Carousel -->
      <section class="hero-section">
        @if (loadingBanners()) {
          <div class="hero-loading">
            <div class="spinner"></div>
          </div>
        } @else if (activeBanners().length > 0) {
          <!-- Carousel/Single Banner Display -->
          <div class="carousel-container">
            @for (banner of activeBanners(); track banner.id; let i = $index) {
              <div class="carousel-slide"
                   [class.active]="i === currentSlide()"
                   [class.prev]="i === prevSlideIndex()"
                   [class.next]="i === nextSlideIndex()">
                <div class="hero-background" [style.background-image]="'url(' + banner.imageUrl + ')'"></div>
                <div class="hero-overlay"></div>
                <div class="hero-content">
                  @if (banner.subtitle) {
                    <span class="hero-subtitle">{{ banner.subtitle }}</span>
                  }
                  <h1 class="hero-title">{{ banner.title }}</h1>
                  @if (banner.description) {
                    <p class="hero-description">{{ banner.description }}</p>
                  }
                  <div class="hero-buttons">
                    <button class="btn-primary-hero" [routerLink]="banner.buttonLink || '/shop/products'">
                      {{ banner.buttonText || 'Shop Collection' }}
                    </button>
                    <button class="btn-secondary-hero" [routerLink]="banner.secondaryButtonLink || '/shop/featured'">
                      {{ banner.secondaryButtonText || 'Our Reserve' }}
                    </button>
                  </div>
                </div>
              </div>
            }

            <!-- Carousel Controls -->
            @if (useCarousel() && activeBanners().length > 1) {
              <!-- Navigation Arrows -->
              @if (bannerSettings()?.showArrows) {
                <button class="carousel-arrow prev" (click)="prevSlide()">
                  <i class="bi bi-chevron-left"></i>
                </button>
                <button class="carousel-arrow next" (click)="nextSlide()">
                  <i class="bi bi-chevron-right"></i>
                </button>
              }

              <!-- Indicators/Dots -->
              @if (bannerSettings()?.showIndicators) {
                <div class="carousel-indicators">
                  @for (banner of activeBanners(); track banner.id; let i = $index) {
                    <button class="indicator"
                            [class.active]="i === currentSlide()"
                            (click)="goToSlide(i)">
                    </button>
                  }
                </div>
              }
            }
          </div>
        } @else {
          <!-- Fallback Hero -->
          <div class="hero-background" [style.background-image]="defaultHeroBackground"></div>
          <div class="hero-overlay"></div>
          <div class="hero-content">
            <span class="hero-subtitle">Nature's Finest Reserve</span>
            <h1 class="hero-title">The Kashmir Harvest</h1>
            <p class="hero-description">Premium dry fruits, 100% pure saffron and Himalayan Shilajit &mdash; hand-picked and cured in the orchards of the valley.</p>
            <div class="hero-buttons">
              <button class="btn-primary-hero" [routerLink]="['/shop/products']">
                Shop Dry Fruits
              </button>
              <button class="btn-secondary-hero" [routerLink]="['/shop/featured']">
                Our Reserve
              </button>
            </div>
          </div>
        }

        <div class="scroll-indicator">
          <i class="bi bi-chevron-down"></i>
        </div>
      </section>

      <!-- New Arrivals Section -->
      <section class="new-arrivals-section go-reveal">
        <div class="section-header">
          <div class="section-header-left">
            <span class="section-eyebrow">The Curated Reserve</span>
            <h2 class="section-title">New Arrivals</h2>
            <p class="section-subtitle">Our latest essentials, updated weekly.</p>
          </div>
          <a class="view-all-link" [routerLink]="['/shop/products']">View All</a>
        </div>

        <!-- Loading State -->
        @if (loadingProducts()) {
          <div class="products-grid">
            @for (item of [1,2,3,4]; track item) {
              <div class="product-card skeleton-card">
                <div class="skeleton skeleton-img"></div>
                <div class="skeleton-content">
                  <div class="skeleton skeleton-text"></div>
                  <div class="skeleton skeleton-price"></div>
                </div>
              </div>
            }
          </div>
        } @else {
          <div class="products-grid">
            @for (product of newArrivals(); track product.id; let i = $index) {
              <div class="product-card" [style.animation-delay]="(i * 100) + 'ms'">
                <div class="product-image-container" [routerLink]="['/shop/product', product.slug]">
                  @if (product.images && product.images.length > 0) {
                    <div class="product-image" [style.background-image]="'url(' + product.images[0].imageUrl + ')'"></div>
                    @if (product.images.length > 1) {
                      <div class="product-image-hover" [style.background-image]="'url(' + product.images[1].imageUrl + ')'"></div>
                    }
                  } @else {
                    <div class="product-image-placeholder">
                      <i class="bi bi-image"></i>
                    </div>
                  }

                  @if (i === 0) {
                    <div class="product-badge">New</div>
                  }

                  <button class="quick-add-btn" (click)="$event.stopPropagation(); addToCart(product)">
                    @if (addingToCart() === product.id) {
                      <span class="spinner-border spinner-border-sm"></span>
                    } @else {
                      Quick Add
                    }
                  </button>
                </div>
                <div class="product-info">
                  <p class="product-name" [routerLink]="['/shop/product', product.slug]">{{ product.name }}</p>
                  <p class="product-price">₹{{ product.price | number:'1.2-2' }}</p>
                </div>
              </div>
            }
          </div>
        }
      </section>

      <!-- Editorial Section -->
      <section class="editorial-section go-reveal">
        <div class="editorial-container">
          <div class="editorial-content">
            <span class="editorial-label">The Origin Story</span>
            <h2 class="editorial-title">Harvested with<br/>Scientific Integrity</h2>
            <p class="editorial-description">
              From the high-altitude orchards and saffron fields of Kashmir to your table.
              Every batch of nuts, saffron and Shilajit is hand-selected, cured with care,
              and graded for purity, aroma and freshness.
            </p>
            <div class="editorial-features">
              <div class="feature-item">
                <div class="feature-icon">
                  <i class="bi bi-tree"></i>
                </div>
                <div class="feature-text">
                  <h4>Ethically Sourced</h4>
                  <p>Directly partnered with valley farmers, so every harvest is traceable to its orchard.</p>
                </div>
              </div>
              <div class="feature-item">
                <div class="feature-icon">
                  <i class="bi bi-stars"></i>
                </div>
                <div class="feature-text">
                  <h4>Artisan Curation</h4>
                  <p>Hand-picked at peak season and cured naturally to preserve vital oils and nutrients.</p>
                </div>
              </div>
            </div>
            <button class="btn-editorial" [routerLink]="['/shop/featured']">
              View Editorial
            </button>
          </div>
          <div class="editorial-images">
            <div class="image-column column-offset">
              <div class="editorial-image image-tall">
                <div class="image-bg" style="background-image: url('https://lh3.googleusercontent.com/aida-public/AB6AXuA3M84JRpraS7VMfxwnumuVbYTLGltJqQ2U349HchjJ-3acwOL9Qo83SKsPuaTpi1cy7Sn0jugGUwr42Qqf9f2nwr5Wts8AvlsXgPLVCnoPDmaWTWYzFTyiDvVIaLp5PtYLoYr7gA1QkgOXPUdFaBwBY8Gw9c5ixzMiicCxjZ8ZhHSjADloJwMpp9wKclXB8tQtgebJ9_86ruRgUSO_5WwYHOTxCpKs5pRRLzdLrSVqfs15zwfWVTXs')"></div>
              </div>
              <div class="editorial-image image-square">
                <div class="image-bg" style="background-image: url('https://lh3.googleusercontent.com/aida-public/AB6AXuACUs9zTIJzTmKjWpZdQSXK2irWy07A1k2eDlxvGlY-pJFnkKoGCjwnFRvJCm6fgZ9yilYjPi9N9b0Pv0mtX2_-l2uYMdjBJC-YOi-Wxu0UbZ7i13R4CbL23QVoy672ErKnR_ozb-BY7EVpZoHQZF3qAekChWlPJ1ENOsTJBSif2fE4JwJLy-EaKiUThlgM1rQvekBX89p3JSDFZjIu-HQoQTuvAPL-HNHa32c5K0QplTqtVoRoXTw1')"></div>
              </div>
            </div>
            <div class="image-column">
              <div class="editorial-image image-square">
                <div class="image-bg" style="background-image: url('https://lh3.googleusercontent.com/aida-public/AB6AXuAwpl3e8V8sEUP_w3yEYsC_ooGIJF4H6ERDKeQ_Wnw64WOj7C2V_GENHtyt2pZgCM6COGEakNiwET-02OUz0U967zCKghJaycXAiQkHqL9bmS12rnW8tc7TBnORrWVOhqnHQA1Qt3uU__0jS00hXdODrnRqHdJBWnY_mBFgLLz3uN1pD_Hzh6uT4TVTGfPSRHleLJ3dIb1gSBb3t_yNMDtD3af4gZlZ7YDuQainefUxiNI1l39UFriG')"></div>
              </div>
              <div class="editorial-image image-tall">
                <div class="image-bg" style="background-image: url('https://lh3.googleusercontent.com/aida-public/AB6AXuBQNsznAuokZYzo3qtUrMHuqmGkhRqeca-gOA2u0r0mLx3TFhLXtLy4O52gYDx08y_m_DSw2NA7Esx9YYg2bMlvuLE46RpoyJlbMFY5SfAQUdczwf4aNqZmoNLrFL1lzLD5XBAXnXmUrMX3FX2pXxUhvS03MFvE2_5c3GWn3PjVGYCzDMiCKkiAxLzkzrbbzJG3mlW07_ArA8rH85_2ZrYFIfQV1n82X15UG7hlgGdygNSifKKfn0M8')"></div>
              </div>
            </div>
          </div>
        </div>
      </section>

      <!-- Newsletter Section -->
      <section class="newsletter-section go-reveal">
        <div class="newsletter-content">
          <div class="newsletter-icon">
            <i class="bi bi-envelope"></i>
          </div>
          <span class="newsletter-eyebrow">Private Correspondence</span>
          <h2 class="newsletter-title">Join the Reserve</h2>
          <p class="newsletter-subtitle">Subscribe for early access to fresh harvests, saffron drops and exclusive offers.</p>
          <div class="newsletter-form">
            <input type="email"
                   [(ngModel)]="newsletterEmail"
                   placeholder="Email Address"
                   class="newsletter-input">
            <button class="newsletter-btn" (click)="subscribeNewsletter()">Join</button>
          </div>
        </div>
      </section>
    </div>
  `,
  styles: [`
    /* ==========================================
       LUXURY MODERN HOMEPAGE STYLES
       ========================================== */

    :host {
      /* Gilded Orchard — dark + gold tokens (cascade from .customer-layout) */
      --luxury-gold: var(--go-gold, #f2ca50);
      --luxury-gold-light: var(--go-gold-dim, #e9c349);
      --luxury-dark: var(--go-on-primary, #3c2f00);
      --luxury-charcoal: var(--go-surface-container, #1a1918);
      --luxury-cream: var(--go-surface-lowest, #080807);
      --luxury-warm-white: var(--go-bg, #0f0f0e);
      --text-primary: var(--go-on-surface, #e5e2e1);
      --text-secondary: var(--go-on-surface-variant, #d0c5af);
      --text-muted: var(--go-on-surface-faint, rgba(208, 197, 175, 0.6));
      --border-subtle: var(--go-hairline, rgba(242, 202, 80, 0.12));
      --shadow-soft: 0 8px 30px rgba(0, 0, 0, 0.4);
      --shadow-medium: 0 14px 44px rgba(0, 0, 0, 0.5);
      --shadow-luxury: 0 24px 70px rgba(0, 0, 0, 0.6);
      --transition-smooth: cubic-bezier(0.22, 1, 0.36, 1);
      --transition-bounce: cubic-bezier(0.34, 1.56, 0.64, 1);
      /* local aliases */
      --go-gold-c: var(--go-gold-container, #d4af37);
      --go-outline-v: var(--go-outline-variant, #4d4635);
      --go-surface-hi: var(--go-surface-high, #242321);
      --go-surface-lo: var(--go-surface-low, #1c1b1b);
    }

    .homepage-container {
      width: 100%;
      min-height: 100vh;
      background: var(--luxury-warm-white);
      color: var(--text-primary);
      overflow-x: hidden;
    }

    .section-eyebrow {
      display: block;
      color: var(--luxury-gold);
      font-family: var(--go-font-body, 'Hanken Grotesk', sans-serif);
      font-size: 0.6875rem;
      font-weight: 600;
      text-transform: uppercase;
      letter-spacing: 0.3em;
      margin-bottom: 0.9rem;
      opacity: 0.85;
    }

    /* ==========================================
       HERO SECTION WITH CAROUSEL
       ========================================== */
    .hero-section {
      position: relative;
      width: 100%;
      height: 100vh;
      height: 100dvh;
      min-height: 600px;
      max-height: 1200px;
      overflow: hidden;
      display: flex;
      align-items: center;
      justify-content: center;
    }

    .hero-loading {
      position: absolute;
      inset: 0;
      display: flex;
      align-items: center;
      justify-content: center;
      background: var(--go-surface-dim, #0c0c0b);
    }

    .hero-loading .spinner {
      width: 60px;
      height: 60px;
      border: 2px solid rgba(242, 202, 80, 0.15);
      border-top-color: var(--luxury-gold);
      border-radius: 50%;
      animation: spin 1s linear infinite;
    }

    @keyframes spin {
      to { transform: rotate(360deg); }
    }

    .carousel-container {
      position: absolute;
      inset: 0;
    }

    .carousel-slide {
      position: absolute;
      inset: 0;
      display: flex;
      align-items: center;
      justify-content: center;
      opacity: 0;
      visibility: hidden;
      transition: opacity 1s var(--transition-smooth),
                  visibility 1s var(--transition-smooth),
                  transform 1.2s var(--transition-smooth);
      transform: scale(1.05);
    }

    .carousel-slide.active {
      opacity: 1;
      visibility: visible;
      transform: scale(1);
      z-index: 2;
    }

    .carousel-slide.prev {
      transform: translateX(-100%) scale(0.95);
    }

    .carousel-slide.next {
      transform: translateX(100%) scale(0.95);
    }

    .hero-background {
      position: absolute;
      inset: -20px;
      background-size: cover;
      background-position: center;
      background-repeat: no-repeat;
      transition: transform 12s var(--transition-smooth);
      filter: brightness(0.7) saturate(0.9);
    }

    .carousel-slide.active .hero-background {
      transform: scale(1.08);
    }

    .hero-overlay {
      position: absolute;
      inset: 0;
      background:
        radial-gradient(ellipse at center, rgba(15, 15, 14, 0.15) 0%, rgba(15, 15, 14, 0.55) 70%, rgba(8, 8, 7, 0.85) 100%),
        linear-gradient(
          180deg,
          rgba(8, 8, 7, 0.35) 0%,
          rgba(8, 8, 7, 0.45) 40%,
          rgba(8, 8, 7, 0.9) 100%
        );
    }

    .hero-content {
      position: relative;
      z-index: 2;
      text-align: center;
      padding: 2rem;
      max-width: 900px;
    }

    .hero-subtitle {
      display: inline-block;
      color: var(--luxury-gold);
      font-family: var(--go-font-body, 'Hanken Grotesk', sans-serif);
      font-size: 0.75rem;
      text-transform: uppercase;
      letter-spacing: 0.4em;
      margin-bottom: 1.75rem;
      font-weight: 600;
      animation: fadeInUp 0.8s var(--transition-smooth) 0.2s both;
      padding: 0.5rem 1.5rem;
      border: 1px solid rgba(242, 202, 80, 0.3);
      background: rgba(242, 202, 80, 0.06);
      backdrop-filter: blur(10px);
    }

    .hero-title {
      font-family: var(--go-font-display, 'Playfair Display', Georgia, serif);
      font-size: clamp(2.75rem, 10vw, 7rem);
      font-weight: 400;
      font-style: italic;
      color: #f7f4ef;
      line-height: 1.05;
      margin-bottom: 2rem;
      letter-spacing: -0.02em;
      animation: fadeInUp 0.8s var(--transition-smooth) 0.4s both;
      text-shadow: 0 6px 40px rgba(0, 0, 0, 0.6);
    }

    .hero-description {
      color: rgba(240, 233, 220, 0.85);
      font-family: var(--go-font-body, 'Hanken Grotesk', sans-serif);
      font-size: 1.125rem;
      max-width: 550px;
      margin: 0 auto 3rem;
      line-height: 1.8;
      font-weight: 300;
      font-style: italic;
      letter-spacing: 0.02em;
      animation: fadeInUp 0.8s var(--transition-smooth) 0.6s both;
    }

    .hero-buttons {
      display: flex;
      flex-direction: row;
      gap: 1rem;
      align-items: center;
      justify-content: center;
      width: 100%;
      animation: fadeInUp 0.8s var(--transition-smooth) 0.8s both;
    }

    @keyframes fadeInUp {
      from {
        opacity: 0;
        transform: translateY(30px);
      }
      to {
        opacity: 1;
        transform: translateY(0);
      }
    }

    .btn-primary-hero {
      background: var(--luxury-gold);
      color: var(--luxury-dark);
      border: none;
      padding: 1.125rem 3rem;
      font-family: var(--go-font-body, 'Hanken Grotesk', sans-serif);
      font-size: 0.75rem;
      font-weight: 700;
      text-transform: uppercase;
      letter-spacing: 0.2em;
      cursor: pointer;
      transition: all 0.4s var(--transition-smooth);
      position: relative;
      overflow: hidden;
      z-index: 1;
    }

    .btn-primary-hero::before {
      content: '';
      position: absolute;
      inset: 0;
      background: var(--go-gold-c);
      transform: translateY(100%);
      transition: transform 0.4s var(--transition-smooth);
      z-index: -1;
    }

    .btn-primary-hero:hover {
      color: var(--luxury-dark);
      transform: translateY(-2px);
      box-shadow: 0 14px 44px rgba(242, 202, 80, 0.25);
    }

    .btn-primary-hero:hover::before {
      transform: translateY(0);
    }

    .btn-secondary-hero {
      background: rgba(242, 202, 80, 0.04);
      color: var(--luxury-gold);
      border: 1px solid rgba(242, 202, 80, 0.35);
      padding: 1.125rem 3rem;
      font-family: var(--go-font-body, 'Hanken Grotesk', sans-serif);
      font-size: 0.75rem;
      font-weight: 600;
      text-transform: uppercase;
      letter-spacing: 0.2em;
      cursor: pointer;
      transition: all 0.4s var(--transition-smooth);
      backdrop-filter: blur(10px);
    }

    .btn-secondary-hero:hover {
      background: var(--luxury-gold);
      color: var(--luxury-dark);
      border-color: var(--luxury-gold);
      transform: translateY(-2px);
    }

    /* Carousel Controls */
    .carousel-arrow {
      position: absolute;
      top: 50%;
      transform: translateY(-50%);
      z-index: 10;
      width: 56px;
      height: 56px;
      background: rgba(255, 255, 255, 0.08);
      backdrop-filter: blur(20px);
      border: 1px solid rgba(255, 255, 255, 0.15);
      border-radius: 50%;
      color: white;
      font-size: 1.25rem;
      cursor: pointer;
      transition: all 0.4s var(--transition-smooth);
      display: flex;
      align-items: center;
      justify-content: center;
    }

    .carousel-arrow:hover {
      background: rgba(255, 255, 255, 0.15);
      border-color: rgba(255, 255, 255, 0.3);
      transform: translateY(-50%) scale(1.1);
    }

    .carousel-arrow.prev {
      left: 2.5rem;
    }

    .carousel-arrow.next {
      right: 2.5rem;
    }

    .carousel-indicators {
      position: absolute;
      bottom: 5rem;
      left: 50%;
      transform: translateX(-50%);
      z-index: 10;
      display: flex;
      gap: 1rem;
    }

    .carousel-indicators .indicator {
      width: 50px;
      height: 2px;
      background: rgba(255, 255, 255, 0.25);
      border: none;
      cursor: pointer;
      transition: all 0.5s var(--transition-smooth);
      padding: 0;
      position: relative;
      overflow: hidden;
    }

    .carousel-indicators .indicator::after {
      content: '';
      position: absolute;
      left: 0;
      top: 0;
      height: 100%;
      width: 0;
      background: var(--luxury-gold);
      transition: width 0.5s var(--transition-smooth);
    }

    .carousel-indicators .indicator.active {
      background: rgba(255, 255, 255, 0.4);
    }

    .carousel-indicators .indicator.active::after {
      width: 100%;
    }

    .carousel-indicators .indicator:hover {
      background: rgba(255, 255, 255, 0.4);
    }

    .scroll-indicator {
      position: absolute;
      bottom: 2rem;
      left: 50%;
      transform: translateX(-50%);
      color: rgba(242, 202, 80, 0.7);
      animation: float 3s ease-in-out infinite;
      z-index: 5;
    }

    .scroll-indicator i {
      font-size: 1.75rem;
    }

    @keyframes float {
      0%, 100% { transform: translateX(-50%) translateY(0); }
      50% { transform: translateX(-50%) translateY(-12px); }
    }

    /* ==========================================
       NEW ARRIVALS SECTION
       ========================================== */
    .new-arrivals-section {
      padding: 8rem 2rem;
      max-width: 1600px;
      margin: 0 auto;
      background: var(--luxury-warm-white);
    }

    .section-header {
      display: flex;
      justify-content: space-between;
      align-items: flex-end;
      margin-bottom: 4rem;
      padding-bottom: 2rem;
      border-bottom: 1px solid var(--go-outline-v);
      border-image: linear-gradient(90deg, rgba(242, 202, 80, 0.35), rgba(242, 202, 80, 0.04)) 1;
    }

    .section-header-left {
      flex: 1;
    }

    .section-title {
      font-family: var(--go-font-display, 'Playfair Display', Georgia, serif);
      font-size: clamp(2rem, 5vw, 3.5rem);
      font-weight: 400;
      font-style: italic;
      color: var(--text-primary);
      margin: 0 0 0.75rem 0;
      letter-spacing: -0.02em;
    }

    .section-subtitle {
      color: var(--text-secondary);
      font-size: 0.9375rem;
      margin: 0;
      letter-spacing: 0.02em;
      font-style: italic;
    }

    .view-all-link {
      font-size: 0.6875rem;
      font-weight: 600;
      text-transform: uppercase;
      letter-spacing: 0.2em;
      color: var(--luxury-gold);
      text-decoration: none;
      padding-bottom: 0.4rem;
      border-bottom: 1px solid rgba(242, 202, 80, 0.4);
      transition: all 0.3s var(--transition-smooth);
      white-space: nowrap;
    }

    .view-all-link:hover {
      color: var(--go-primary-fixed, #ffe088);
      border-bottom-color: var(--luxury-gold);
    }

    .products-grid {
      display: grid;
      grid-template-columns: repeat(4, 1fr);
      gap: 2.5rem;
    }

    /* Premium Product Card */
    .product-card {
      display: flex;
      flex-direction: column;
      gap: 1.25rem;
      cursor: pointer;
      animation: fadeInUp 0.6s var(--transition-smooth) both;
      background: var(--luxury-charcoal);
      border: 1px solid rgba(242, 202, 80, 0.16);
      border-radius: 4px;
      padding: 0.75rem;
      transition: all 0.5s var(--transition-smooth);
      box-shadow: var(--shadow-soft);
      position: relative;
    }

    /* heritage double-frame */
    .product-card::before {
      content: '';
      position: absolute;
      inset: 5px;
      border-radius: 2px;
      border: 1px solid rgba(242, 202, 80, 0.08);
      pointer-events: none;
      transition: border-color 0.5s var(--transition-smooth);
      z-index: 1;
    }

    .product-card:hover {
      border-color: rgba(242, 202, 80, 0.4);
      background: var(--go-surface-hi);
      box-shadow: var(--shadow-luxury);
      transform: translateY(-8px);
    }

    .product-card:hover::before {
      border-color: rgba(242, 202, 80, 0.18);
    }

    .product-image-container {
      position: relative;
      aspect-ratio: 3 / 4;
      overflow: hidden;
      background: var(--go-surface-lo);
      border: 1px solid rgba(242, 202, 80, 0.1);
      border-radius: 2px;
    }

    .product-image {
      width: 100%;
      height: 100%;
      background-size: cover;
      background-position: center;
      transition: transform 0.8s var(--transition-smooth);
    }

    .product-image-hover {
      position: absolute;
      inset: 0;
      background-size: cover;
      background-position: center;
      opacity: 0;
      transition: opacity 0.6s var(--transition-smooth);
    }

    .product-card:hover .product-image {
      transform: scale(1.08);
    }

    .product-card:hover .product-image-hover {
      opacity: 1;
    }

    .product-image-placeholder {
      width: 100%;
      height: 100%;
      display: flex;
      align-items: center;
      justify-content: center;
      background: var(--go-surface-lo);
      color: rgba(242, 202, 80, 0.4);
      font-size: 3.5rem;
      border-radius: 2px;
    }

    .product-badge {
      position: absolute;
      top: 0;
      left: 0;
      z-index: 2;
      background: var(--luxury-gold);
      color: var(--luxury-dark);
      padding: 0.45rem 1rem;
      font-size: 0.5625rem;
      font-weight: 700;
      text-transform: uppercase;
      letter-spacing: 0.18em;
      border-radius: 0;
    }

    .quick-add-btn {
      position: absolute;
      bottom: 0.75rem;
      left: 0.75rem;
      right: 0.75rem;
      z-index: 2;
      background: var(--luxury-gold);
      color: var(--luxury-dark);
      border: none;
      padding: 1rem;
      font-size: 0.625rem;
      font-weight: 700;
      text-transform: uppercase;
      letter-spacing: 0.18em;
      cursor: pointer;
      opacity: 0;
      transform: translateY(15px);
      transition: all 0.4s var(--transition-smooth);
      box-shadow: 0 8px 30px rgba(0, 0, 0, 0.4);
      border-radius: 2px;
    }

    .product-card:hover .quick-add-btn {
      opacity: 1;
      transform: translateY(0);
    }

    .quick-add-btn:hover {
      background: var(--go-gold-c);
      color: var(--luxury-dark);
    }

    .product-info {
      display: flex;
      flex-direction: column;
      gap: 0.5rem;
      padding: 0.5rem 0.5rem 0.75rem;
      position: relative;
      z-index: 2;
    }

    .product-name {
      font-family: var(--go-font-display, 'Playfair Display', Georgia, serif);
      font-size: 1.25rem;
      font-weight: 500;
      color: var(--text-primary);
      margin: 0;
      cursor: pointer;
      transition: color 0.3s var(--transition-smooth);
      line-height: 1.35;
      letter-spacing: 0.005em;
    }

    .product-name:hover {
      color: var(--luxury-gold);
    }

    .product-price {
      font-family: var(--go-font-display, 'Playfair Display', Georgia, serif);
      font-size: 1.125rem;
      color: var(--luxury-gold);
      margin: 0;
      font-weight: 500;
      letter-spacing: 0.02em;
    }

    /* Skeleton Loading */
    .skeleton-card {
      background: var(--luxury-charcoal);
      border: 1px solid rgba(242, 202, 80, 0.12);
      border-radius: 4px;
      padding: 0.75rem;
      box-shadow: var(--shadow-soft);
    }

    .skeleton-card .skeleton-content {
      padding: 0.5rem 0.5rem 0.75rem;
    }

    .skeleton {
      background: linear-gradient(90deg, #1c1b1b 25%, #2a2a28 50%, #1c1b1b 75%);
      background-size: 200% 100%;
      animation: shimmer 2s infinite;
      border-radius: 2px;
    }

    .skeleton-img {
      width: 100%;
      aspect-ratio: 3 / 4;
      border-radius: 2px;
    }

    .skeleton-text {
      height: 20px;
      margin-bottom: 0.75rem;
    }

    .skeleton-price {
      height: 16px;
      width: 50%;
    }

    @keyframes shimmer {
      0% { background-position: 200% 0; }
      100% { background-position: -200% 0; }
    }

    /* ==========================================
       EDITORIAL SECTION
       ========================================== */
    .editorial-section {
      background: var(--luxury-cream);
      padding: 10rem 2rem;
      position: relative;
      overflow: hidden;
    }

    .editorial-section::before {
      content: '';
      position: absolute;
      top: 0;
      left: 0;
      right: 0;
      height: 1px;
      background: linear-gradient(90deg, transparent, var(--border-subtle), transparent);
    }

    .editorial-container {
      max-width: 1600px;
      margin: 0 auto;
      display: grid;
      grid-template-columns: 1fr 1.1fr;
      gap: 6rem;
      align-items: center;
    }

    .editorial-content {
      display: flex;
      flex-direction: column;
      gap: 2rem;
    }

    .editorial-label {
      color: var(--luxury-gold);
      font-family: var(--go-font-body, 'Hanken Grotesk', sans-serif);
      font-size: 0.6875rem;
      font-weight: 600;
      text-transform: uppercase;
      letter-spacing: 0.3em;
    }

    .editorial-title {
      font-family: var(--go-font-display, 'Playfair Display', Georgia, serif);
      font-size: clamp(2.25rem, 5vw, 4rem);
      font-weight: 400;
      font-style: italic;
      color: var(--text-primary);
      line-height: 1.15;
      margin: 0;
      letter-spacing: -0.02em;
    }

    .editorial-description {
      font-size: 1.0625rem;
      color: var(--text-secondary);
      line-height: 1.9;
      max-width: 520px;
      margin: 0;
      letter-spacing: 0.01em;
      font-weight: 300;
    }

    .editorial-features {
      display: flex;
      flex-direction: column;
      gap: 1.25rem;
      margin-top: 1.5rem;
    }

    .feature-item {
      display: flex;
      align-items: flex-start;
      gap: 1.25rem;
      padding: 1.75rem;
      background: var(--luxury-charcoal);
      border: 1px solid rgba(242, 202, 80, 0.14);
      border-radius: 2px;
      transition: all 0.4s var(--transition-smooth);
    }

    .feature-item:hover {
      box-shadow: var(--shadow-medium);
      border-color: rgba(242, 202, 80, 0.3);
      transform: translateX(8px);
    }

    .feature-icon {
      color: var(--luxury-gold);
      font-size: 1.5rem;
      flex-shrink: 0;
      width: 48px;
      height: 48px;
      display: flex;
      align-items: center;
      justify-content: center;
      background: rgba(242, 202, 80, 0.1);
      border: 1px solid rgba(242, 202, 80, 0.2);
      border-radius: 50%;
    }

    .feature-text h4 {
      font-size: 0.8125rem;
      font-weight: 600;
      text-transform: uppercase;
      letter-spacing: 0.14em;
      margin: 0 0 0.5rem 0;
      color: var(--text-primary);
    }

    .feature-text p {
      font-size: 0.875rem;
      color: var(--text-secondary);
      margin: 0;
      line-height: 1.7;
    }

    .btn-editorial {
      width: fit-content;
      background: transparent;
      color: var(--luxury-gold);
      border: 1px solid rgba(242, 202, 80, 0.35);
      padding: 1.25rem 3.5rem;
      font-family: var(--go-font-body, 'Hanken Grotesk', sans-serif);
      font-size: 0.75rem;
      font-weight: 600;
      text-transform: uppercase;
      letter-spacing: 0.2em;
      cursor: pointer;
      transition: all 0.4s var(--transition-smooth);
      margin-top: 1rem;
      position: relative;
      overflow: hidden;
      z-index: 1;
    }

    .btn-editorial::before {
      content: '';
      position: absolute;
      inset: 0;
      background: var(--luxury-gold);
      transform: scaleX(0);
      transform-origin: left;
      transition: transform 0.4s var(--transition-smooth);
      z-index: -1;
    }

    .btn-editorial:hover {
      color: var(--luxury-dark);
      border-color: var(--luxury-gold);
      transform: translateY(-3px);
      box-shadow: 0 15px 40px rgba(242, 202, 80, 0.2);
    }

    .btn-editorial:hover::before {
      transform: scaleX(1);
    }

    .editorial-images {
      display: grid;
      grid-template-columns: 1fr 1fr;
      gap: 1.25rem;
    }

    .image-column {
      display: flex;
      flex-direction: column;
      gap: 1.25rem;
    }

    .image-column.column-offset {
      margin-top: 4rem;
    }

    .editorial-image {
      overflow: hidden;
      border-radius: 2px;
      position: relative;
      border: 1px solid rgba(242, 202, 80, 0.14);
    }

    .editorial-image::after {
      content: '';
      position: absolute;
      inset: 0;
      background: linear-gradient(180deg, transparent 60%, rgba(0, 0, 0, 0.2) 100%);
      opacity: 0;
      transition: opacity 0.4s var(--transition-smooth);
    }

    .editorial-image:hover::after {
      opacity: 1;
    }

    .editorial-image .image-bg {
      width: 100%;
      height: 100%;
      background-size: cover;
      background-position: center;
      transition: transform 0.8s var(--transition-smooth);
    }

    .editorial-image:hover .image-bg {
      transform: scale(1.08);
    }

    .image-tall {
      aspect-ratio: 2 / 3;
    }

    .image-square {
      aspect-ratio: 1 / 1;
    }

    /* ==========================================
       NEWSLETTER SECTION
       ========================================== */
    .newsletter-section {
      padding: 10rem 2rem;
      text-align: center;
      background: var(--go-surface, #131313);
      position: relative;
    }

    .newsletter-eyebrow {
      display: block;
      color: var(--luxury-gold);
      font-family: var(--go-font-body, 'Hanken Grotesk', sans-serif);
      font-size: 0.6875rem;
      font-weight: 600;
      text-transform: uppercase;
      letter-spacing: 0.3em;
      opacity: 0.85;
    }

    .newsletter-section::before {
      content: '';
      position: absolute;
      top: 0;
      left: 50%;
      transform: translateX(-50%);
      width: 60%;
      height: 1px;
      background: linear-gradient(90deg, transparent, var(--border-subtle), transparent);
    }

    .newsletter-content {
      max-width: 700px;
      margin: 0 auto;
      display: flex;
      flex-direction: column;
      align-items: center;
      gap: 1.75rem;
    }

    .newsletter-icon {
      font-size: 3rem;
      color: var(--luxury-gold);
      opacity: 0.7;
    }

    .newsletter-title {
      font-family: var(--go-font-display, 'Playfair Display', Georgia, serif);
      font-size: clamp(2rem, 5vw, 3.5rem);
      font-weight: 400;
      font-style: italic;
      color: var(--text-primary);
      margin: 0;
      letter-spacing: -0.02em;
    }

    .newsletter-subtitle {
      color: var(--text-secondary);
      font-size: 1.0625rem;
      margin: 0;
      max-width: 450px;
      line-height: 1.7;
      font-style: italic;
      font-weight: 300;
    }

    .newsletter-form {
      display: flex;
      flex-direction: column;
      gap: 1rem;
      width: 100%;
      max-width: 480px;
      margin-top: 1.5rem;
    }

    .newsletter-input {
      flex: 1;
      background: transparent;
      border: none;
      border-bottom: 1px solid var(--go-outline-v);
      padding: 1.125rem 0;
      font-size: 1rem;
      text-align: center;
      color: var(--text-primary);
      outline: none;
      transition: border-color 0.3s var(--transition-smooth);
      letter-spacing: 0.02em;
    }

    .newsletter-input:focus {
      border-color: var(--luxury-gold);
    }

    .newsletter-input::placeholder {
      color: var(--text-muted);
      font-style: italic;
    }

    .newsletter-btn {
      background: var(--luxury-gold);
      color: var(--luxury-dark);
      border: none;
      padding: 1.125rem 2.5rem;
      font-size: 0.6875rem;
      font-weight: 700;
      text-transform: uppercase;
      letter-spacing: 0.2em;
      cursor: pointer;
      transition: all 0.4s var(--transition-smooth);
    }

    .newsletter-btn:hover {
      background: var(--go-gold-c);
      transform: translateY(-2px);
    }

    /* ==========================================
       COMPREHENSIVE RESPONSIVE STYLES
       ========================================== */

    /* Large Desktop (1400px+) */
    @media (min-width: 1400px) {
      .products-grid {
        gap: 3rem;
      }

      .editorial-container {
        gap: 8rem;
      }
    }

    /* Desktop (1200px - 1399px) */
    @media (max-width: 1399px) {
      .new-arrivals-section {
        padding: 6rem 1.5rem;
      }

      .editorial-section {
        padding: 8rem 1.5rem;
      }
    }

    /* Small Desktop / Large Tablet (992px - 1199px) */
    @media (max-width: 1199px) {
      .products-grid {
        grid-template-columns: repeat(3, 1fr);
        gap: 2rem;
      }

      .editorial-container {
        gap: 4rem;
      }

      .carousel-arrow.prev {
        left: 1.5rem;
      }

      .carousel-arrow.next {
        right: 1.5rem;
      }
    }

    /* Tablet Landscape (768px - 991px) */
    @media (max-width: 991px) {
      .hero-section {
        height: 85vh;
        min-height: 550px;
      }

      .hero-content {
        padding: 1.5rem;
      }

      .hero-title {
        font-size: clamp(2.5rem, 8vw, 4.5rem);
      }

      .hero-description {
        font-size: 1rem;
        margin-bottom: 2.5rem;
      }

      .editorial-container {
        grid-template-columns: 1fr;
        gap: 4rem;
      }

      .editorial-images {
        order: -1;
        max-width: 600px;
        margin: 0 auto;
      }

      .image-column.column-offset {
        margin-top: 0;
      }

      .editorial-content {
        text-align: center;
        align-items: center;
      }

      .editorial-description {
        max-width: 600px;
      }

      .feature-item {
        text-align: left;
      }

      .carousel-arrow {
        width: 48px;
        height: 48px;
        font-size: 1.125rem;
      }
    }

    /* Tablet Portrait (576px - 767px) */
    @media (max-width: 767px) {
      .hero-section {
        height: 80vh;
        min-height: 500px;
      }

      .hero-subtitle {
        font-size: 0.6875rem;
        letter-spacing: 0.3em;
        padding: 0.4rem 1rem;
      }

      .hero-title {
        font-size: clamp(2rem, 9vw, 3.5rem);
        margin-bottom: 1.5rem;
      }

      .hero-description {
        font-size: 0.9375rem;
        margin-bottom: 2rem;
      }

      .hero-buttons {
        flex-direction: row;
        flex-wrap: wrap;
        justify-content: center;
        align-items: center;
        width: 100%;
      }

      .btn-primary-hero,
      .btn-secondary-hero {
        padding: 1rem 2rem;
        font-size: 0.6875rem;
        text-align: center;
      }

      .carousel-indicators {
        bottom: 4rem;
      }

      .carousel-indicators .indicator {
        width: 35px;
      }

      .new-arrivals-section {
        padding: 5rem 1rem;
      }

      .section-header {
        flex-direction: column;
        align-items: flex-start;
        gap: 1.25rem;
        padding-bottom: 1.5rem;
        margin-bottom: 3rem;
      }

      .section-title {
        font-size: 2rem;
      }

      .products-grid {
        grid-template-columns: repeat(2, 1fr);
        gap: 1rem;
      }

      .product-card {
        padding: 0.75rem;
        border-radius: 12px;
      }

      .product-image-container {
        border-radius: 8px;
      }

      .product-badge {
        top: 0.75rem;
        left: 0.75rem;
        padding: 0.375rem 0.75rem;
        font-size: 0.5625rem;
      }

      .quick-add-btn {
        padding: 0.875rem;
        font-size: 0.625rem;
      }

      .product-info {
        padding: 0.375rem 0.25rem 0.5rem;
      }

      .product-name {
        font-size: 0.9375rem;
      }

      .product-price {
        font-size: 0.875rem;
      }

      .editorial-section {
        padding: 5rem 1rem;
      }

      .editorial-title {
        font-size: 1.75rem;
      }

      .editorial-description {
        font-size: 1rem;
      }

      .editorial-features {
        width: 100%;
      }

      .feature-item {
        padding: 1.25rem;
      }

      .feature-icon {
        width: 40px;
        height: 40px;
        font-size: 1.25rem;
      }

      .btn-editorial {
        width: 100%;
        padding: 1.125rem 2rem;
      }

      .newsletter-section {
        padding: 5rem 1rem;
      }

      .newsletter-title {
        font-size: 1.75rem;
      }

      .newsletter-subtitle {
        font-size: 0.9375rem;
      }

      .newsletter-form {
        flex-direction: row;
      }

      .newsletter-input {
        text-align: left;
        padding: 1rem 0;
      }

      .carousel-arrow {
        width: 42px;
        height: 42px;
        font-size: 1rem;
      }

      .carousel-arrow.prev {
        left: 1rem;
      }

      .carousel-arrow.next {
        right: 1rem;
      }
    }

    /* Mobile Landscape / Large Mobile (480px - 575px) */
    @media (max-width: 575px) {
      .hero-section {
        height: 75vh;
        min-height: 480px;
      }

      .hero-content {
        padding: 1.25rem;
      }

      .hero-subtitle {
        font-size: 0.625rem;
        margin-bottom: 1rem;
      }

      .hero-title {
        font-size: 2rem;
        margin-bottom: 1.25rem;
      }

      .hero-description {
        font-size: 0.875rem;
        line-height: 1.7;
        margin-bottom: 1.75rem;
      }

      .hero-buttons {
        flex-direction: column;
        width: 100%;
        max-width: 280px;
        margin: 0 auto;
        align-items: center;
      }

      .btn-primary-hero,
      .btn-secondary-hero {
        width: 100%;
        padding: 0.9375rem 1.5rem;
        text-align: center;
      }

      .carousel-arrow {
        display: none;
      }

      .carousel-indicators {
        bottom: 3rem;
      }

      .products-grid {
        grid-template-columns: repeat(2, 1fr);
        gap: 0.875rem;
      }

      .editorial-images {
        grid-template-columns: 1fr;
        gap: 1rem;
      }

      .image-column {
        flex-direction: row;
        gap: 1rem;
      }

      .image-column.column-offset {
        margin-top: 0;
      }

      .image-tall,
      .image-square {
        aspect-ratio: 1 / 1;
      }

      .newsletter-form {
        flex-direction: column;
        gap: 0.75rem;
      }

      .newsletter-input {
        text-align: center;
      }
    }

    /* Small Mobile (320px - 479px) */
    @media (max-width: 479px) {
      .hero-section {
        height: 70vh;
        min-height: 420px;
      }

      .hero-subtitle {
        font-size: 0.5625rem;
        letter-spacing: 0.25em;
        padding: 0.35rem 0.75rem;
      }

      .hero-title {
        font-size: 1.75rem;
      }

      .hero-description {
        font-size: 0.8125rem;
      }

      .section-title {
        font-size: 1.75rem;
      }

      .section-subtitle {
        font-size: 0.8125rem;
      }

      .products-grid {
        grid-template-columns: 1fr 1fr;
        gap: 0.75rem;
      }

      .product-card {
        padding: 0.5rem;
        gap: 0.75rem;
      }

      .product-info {
        padding: 0.25rem 0.125rem 0.375rem;
        gap: 0.25rem;
      }

      .product-name {
        font-size: 0.8125rem;
        line-height: 1.4;
      }

      .product-price {
        font-size: 0.8125rem;
      }

      .quick-add-btn {
        padding: 0.75rem;
        font-size: 0.5625rem;
        bottom: 0.5rem;
        left: 0.5rem;
        right: 0.5rem;
      }

      .editorial-title {
        font-size: 1.5rem;
      }

      .feature-item {
        padding: 1rem;
        gap: 1rem;
      }

      .feature-text h4 {
        font-size: 0.75rem;
      }

      .feature-text p {
        font-size: 0.8125rem;
      }

      .newsletter-title {
        font-size: 1.5rem;
      }

      .newsletter-subtitle {
        font-size: 0.875rem;
      }
    }

    /* Extra Small Mobile (< 320px) */
    @media (max-width: 319px) {
      .hero-title {
        font-size: 1.5rem;
      }

      .btn-primary-hero,
      .btn-secondary-hero {
        padding: 0.75rem 1rem;
        font-size: 0.5625rem;
      }

      .products-grid {
        grid-template-columns: 1fr;
        gap: 1rem;
      }

      .product-card {
        max-width: 100%;
      }
    }

    /* Touch Device Optimizations */
    @media (hover: none) and (pointer: coarse) {
      .product-card:hover {
        transform: none;
        box-shadow: var(--shadow-soft);
      }

      .product-card:active {
        transform: scale(0.98);
      }

      .quick-add-btn {
        opacity: 1;
        transform: translateY(0);
      }

      .feature-item:hover {
        transform: none;
      }

      .btn-primary-hero:hover::before,
      .btn-editorial:hover::before {
        transform: none;
      }

      .editorial-image:hover .image-bg {
        transform: none;
      }
    }

    /* Reduced Motion */
    @media (prefers-reduced-motion: reduce) {
      *,
      *::before,
      *::after {
        animation-duration: 0.01ms !important;
        animation-iteration-count: 1 !important;
        transition-duration: 0.01ms !important;
      }

      .carousel-slide {
        transition: opacity 0.3s ease;
      }

      .hero-background {
        transition: none;
      }
    }

    /* High Contrast Mode */
    @media (prefers-contrast: high) {
      .product-card {
        border: 2px solid #333;
      }

      .btn-primary-hero,
      .btn-secondary-hero {
        border: 2px solid white;
      }

      .feature-item {
        border: 2px solid #333;
      }
    }

    /* Print Styles */
    @media print {
      .hero-section {
        height: auto;
        min-height: 0;
      }

      .carousel-arrow,
      .carousel-indicators,
      .scroll-indicator,
      .quick-add-btn {
        display: none;
      }
    }
  `]
})
export class HomepageComponent implements OnInit, OnDestroy {
  private productService = inject(ProductService);
  private categoryService = inject(CategoryService);
  private cartService = inject(CartService);
  private authService = inject(AuthService);
  private bannerService = inject(BannerService);
  private themeService = inject(ThemeService);
  private dialog = inject(MatDialog);
  private router = inject(Router);
  private snackBar = inject(MatSnackBar);

  // Products
  loadingProducts = signal(true);
  newArrivals = signal<ProductDto[]>([]);
  categories = signal<CategoryDto[]>([]);
  addingToCart = signal<string | null>(null);
  newsletterEmail = '';

  // Banners
  loadingBanners = signal(true);
  banners = signal<BannerDto[]>([]);
  bannerSettings = signal<BannerSettingsDto | null>(null);
  currentSlide = signal(0);
  private carouselInterval: ReturnType<typeof setInterval> | null = null;

  // Default hero background
  defaultHeroBackground = "url('https://lh3.googleusercontent.com/aida-public/AB6AXuBQNsznAuokZYzo3qtUrMHuqmGkhRqeca-gOA2u0r0mLx3TFhLXtLy4O52gYDx08y_m_DSw2NA7Esx9YYg2bMlvuLE46RpoyJlbMFY5SfAQUdczwf4aNqZmoNLrFL1lzLD5XBAXnXmUrMX3FX2pXxUhvS03MFvE2_5c3GWn3PjVGYCzDMiCKkiAxLzkzrbbzJG3mlW07_ArA8rH85_2ZrYFIfQV1n82X15UG7hlgGdygNSifKKfn0M8')";

  // Computed properties
  activeBanners = computed(() => {
    const all = this.banners();
    const settings = this.bannerSettings();
    // If not using carousel, only return first active banner
    if (!settings?.useCarousel) {
      return all.slice(0, 1);
    }
    // For carousel, return up to 3 banners
    return all.slice(0, 3);
  });

  useCarousel = computed(() => {
    const settings = this.bannerSettings();
    return settings?.useCarousel && this.activeBanners().length > 1;
  });

  prevSlideIndex = computed(() => {
    const total = this.activeBanners().length;
    if (total <= 1) return -1;
    return (this.currentSlide() - 1 + total) % total;
  });

  nextSlideIndex = computed(() => {
    const total = this.activeBanners().length;
    if (total <= 1) return -1;
    return (this.currentSlide() + 1) % total;
  });

  ngOnInit(): void {
    this.loadBanners();
    this.loadNewArrivals();
    this.loadCategories();
  }

  ngOnDestroy(): void {
    this.stopCarousel();
  }

  private loadBanners(): void {
    this.loadingBanners.set(true);
    this.bannerService.getPageData().subscribe({
      next: (response) => {
        if (response.success && response.data) {
          // Sort by displayOrder and filter active
          const activeBanners = (response.data.banners || [])
            .filter((b: BannerDto) => b.isActive)
            .sort((a: BannerDto, b: BannerDto) => a.displayOrder - b.displayOrder);
          this.banners.set(activeBanners);
          this.bannerSettings.set(response.data.settings || null);

          // Start carousel if needed
          if (response.data.settings?.useCarousel && activeBanners.length > 1) {
            this.startCarousel(response.data.settings.autoPlayInterval || 5000);
          }
        }
        this.loadingBanners.set(false);
      },
      error: (error) => {
        console.error('Error loading banners:', error);
        this.loadingBanners.set(false);
      }
    });
  }

  private startCarousel(interval: number): void {
    this.stopCarousel();
    this.carouselInterval = setInterval(() => {
      this.nextSlide();
    }, interval);
  }

  private stopCarousel(): void {
    if (this.carouselInterval) {
      clearInterval(this.carouselInterval);
      this.carouselInterval = null;
    }
  }

  nextSlide(): void {
    const total = this.activeBanners().length;
    if (total <= 1) return;
    this.currentSlide.update(current => (current + 1) % total);
  }

  prevSlide(): void {
    const total = this.activeBanners().length;
    if (total <= 1) return;
    this.currentSlide.update(current => (current - 1 + total) % total);
  }

  goToSlide(index: number): void {
    this.currentSlide.set(index);
    // Restart carousel timer
    const settings = this.bannerSettings();
    if (settings?.useCarousel) {
      this.startCarousel(settings.autoPlayInterval || 5000);
    }
  }

  private loadNewArrivals(): void {
    this.loadingProducts.set(true);
    this.productService.getAll().subscribe({
      next: (response) => {
        if (response.success && response.data) {
          // Get the 4 most recent active products
          const activeProducts = response.data.products
            .filter((p: ProductDto) => p.isActive)
            .sort((a: ProductDto, b: ProductDto) => {
              const dateA = new Date(a.createdAt || '').getTime();
              const dateB = new Date(b.createdAt || '').getTime();
              return dateB - dateA;
            })
            .slice(0, 4);
          this.newArrivals.set(activeProducts);
        }
        this.loadingProducts.set(false);
      },
      error: (error) => {
        console.error('Error loading products:', error);
        this.loadingProducts.set(false);
      }
    });
  }

  private loadCategories(): void {
    this.categoryService.getAll().subscribe({
      next: (response) => {
        if (response.success && response.data) {
          this.categories.set(response.data.filter((c: CategoryDto) => c.isActive));
        }
      },
      error: (error) => {
        console.error('Error loading categories:', error);
      }
    });
  }

  addToCart(product: ProductDto): void {
    // Allow both authenticated users and guests to add to cart
    // Cart service handles localStorage for guests and server cart for authenticated users
    this.proceedAddToCart(product);
  }

  private proceedAddToCart(product: ProductDto): void {
    this.addingToCart.set(product.id);
    this.cartService.addToCart(product.id, 1).subscribe({
      next: (success) => {
        this.addingToCart.set(null);
        if (success) {
          this.snackBar.open(`${product.name} added to cart!`, 'View Cart', {
            duration: 3000,
            horizontalPosition: 'end',
            verticalPosition: 'top'
          }).onAction().subscribe(() => {
            this.router.navigate(['/shop/cart']);
          });
        }
      },
      error: () => {
        this.addingToCart.set(null);
      }
    });
  }

  private showQuickSignupModal(product: ProductDto): void {
    const dialogRef = this.dialog.open(QuickSignupModalComponent, {
      panelClass: 'quick-signup-dialog',
      maxWidth: '440px',
      width: '95vw',
      disableClose: false,
      autoFocus: 'first-tabbable'
    });

    dialogRef.afterClosed().subscribe(result => {
      if (result?.success) {
        this.snackBar.open('Account created successfully!', 'Close', {
          duration: 2000,
          horizontalPosition: 'end',
          verticalPosition: 'top'
        });
        setTimeout(() => this.proceedAddToCart(product), 500);
      } else if (result?.redirectToLogin) {
        this.router.navigate(['/auth/login'], {
          queryParams: { returnUrl: this.router.url }
        });
      }
    });
  }

  subscribeNewsletter(): void {
    if (this.newsletterEmail.trim()) {
      // TODO: Implement newsletter subscription API
      this.snackBar.open('Thank you for subscribing!', 'Close', {
        duration: 3000,
        horizontalPosition: 'center',
        verticalPosition: 'top'
      });
      this.newsletterEmail = '';
    }
  }
}
