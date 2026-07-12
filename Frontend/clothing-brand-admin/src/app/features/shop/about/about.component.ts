import { Component, OnInit, inject, signal } from '@angular/core';
import { CommonModule } from '@angular/common';
import { RouterModule } from '@angular/router';
import { ThemeService } from '../../../core/services/theme.service';
import { StoreInfo } from '../../../core/models/brand-settings.model';

@Component({
  selector: 'app-about',
  standalone: true,
  imports: [CommonModule, RouterModule],
  template: `
    <div class="about-page">
      <!-- Hero Section -->
      <section class="hero-section">
        <div class="hero-overlay"></div>
        <div class="hero-content">
          <span class="hero-badge">Our Story</span>
          <h1 class="hero-title">About {{ themeService.getBrandName() }}</h1>
          <p class="hero-subtitle">
            {{ storeInfo()?.brandTagline || 'Crafting exceptional experiences through quality and style' }}
          </p>
        </div>
        <div class="scroll-indicator">
          <i class="bi bi-chevron-down"></i>
        </div>
      </section>

      <!-- Story Section -->
      <section class="story-section">
        <div class="container">
          <div class="story-grid">
            <div class="story-images">
              <div class="image-stack">
                <div class="story-image image-1">
                  <img src="https://images.unsplash.com/photo-1441986300917-64674bd600d8?w=600&h=800&fit=crop" alt="Our Store">
                </div>
                <div class="story-image image-2">
                  <img src="https://images.unsplash.com/photo-1558618666-fcd25c85cd64?w=400&h=500&fit=crop" alt="Fashion Details">
                </div>
                <div class="experience-badge">
                  <span class="years">10+</span>
                  <span class="label">Years of Excellence</span>
                </div>
              </div>
            </div>
            <div class="story-content">
              <span class="section-label">Who We Are</span>
              <h2 class="section-title">A Passion for Fashion, A Commitment to Quality</h2>

              @if (loading()) {
                <div class="content-skeleton">
                  <div class="skeleton-line"></div>
                  <div class="skeleton-line"></div>
                  <div class="skeleton-line short"></div>
                </div>
              } @else if (storeInfo()?.aboutContent) {
                <div class="about-content" [innerHTML]="formatContent(storeInfo()?.aboutContent || '')"></div>
              } @else {
                <div class="about-content">
                  <p>
                    Welcome to {{ themeService.getBrandName() }}, where fashion meets purpose. Founded with a vision to
                    redefine modern style, we've grown from a small boutique into a destination for those who
                    appreciate quality craftsmanship and timeless design.
                  </p>
                  <p>
                    Our journey began with a simple belief: that everyone deserves access to exceptional fashion
                    that doesn't compromise on quality or values. Today, we continue to honor that commitment by
                    carefully curating collections that blend contemporary trends with enduring elegance.
                  </p>
                  <p>
                    Every piece in our collection tells a story of meticulous attention to detail, sustainable
                    practices, and a deep respect for the art of fashion. We work with talented artisans and
                    ethical manufacturers who share our vision for a more beautiful, responsible world.
                  </p>
                </div>
              }

              <div class="story-stats">
                <div class="stat-item">
                  <span class="stat-number">50K+</span>
                  <span class="stat-label">Happy Customers</span>
                </div>
                <div class="stat-item">
                  <span class="stat-number">500+</span>
                  <span class="stat-label">Products</span>
                </div>
                <div class="stat-item">
                  <span class="stat-number">99%</span>
                  <span class="stat-label">Satisfaction Rate</span>
                </div>
              </div>
            </div>
          </div>
        </div>
      </section>

      <!-- Values Section -->
      <section class="values-section">
        <div class="container">
          <div class="section-header">
            <span class="section-label">Our Values</span>
            <h2 class="section-title">What Drives Us Forward</h2>
            <p class="section-subtitle">The principles that guide everything we do</p>
          </div>

          <div class="values-grid">
            <div class="value-card">
              <div class="value-icon">
                <i class="bi bi-gem"></i>
              </div>
              <h3>Quality First</h3>
              <p>We never compromise on materials or craftsmanship. Every product meets our exacting standards before reaching you.</p>
            </div>

            <div class="value-card">
              <div class="value-icon">
                <i class="bi bi-heart"></i>
              </div>
              <h3>Customer Love</h3>
              <p>Your satisfaction is our priority. We go above and beyond to ensure every experience exceeds expectations.</p>
            </div>

            <div class="value-card">
              <div class="value-icon">
                <i class="bi bi-globe"></i>
              </div>
              <h3>Sustainability</h3>
              <p>We're committed to reducing our environmental footprint through responsible sourcing and eco-friendly practices.</p>
            </div>

            <div class="value-card">
              <div class="value-icon">
                <i class="bi bi-lightning"></i>
              </div>
              <h3>Innovation</h3>
              <p>We constantly evolve, embracing new trends and technologies to bring you the best shopping experience.</p>
            </div>
          </div>
        </div>
      </section>

      <!-- Team/Vision Section -->
      <section class="vision-section">
        <div class="container">
          <div class="vision-content">
            <div class="vision-text">
              <span class="section-label">Our Vision</span>
              <h2 class="section-title">Building the Future of Fashion</h2>
              <p class="vision-description">
                We envision a world where fashion is accessible, sustainable, and empowering.
                Where every purchase makes a positive impact, and every customer feels confident
                in their style choices.
              </p>
              <p class="vision-description">
                Our mission is to continue innovating, growing, and inspiring while staying true
                to our roots of quality, integrity, and exceptional service.
              </p>
              <a [routerLink]="['/shop/products']" class="cta-button">
                Explore Our Collection
                <i class="bi bi-arrow-right"></i>
              </a>
            </div>
            <div class="vision-image">
              <img src="https://images.unsplash.com/photo-1490481651871-ab68de25d43d?w=800&h=600&fit=crop" alt="Our Vision">
              <div class="image-accent"></div>
            </div>
          </div>
        </div>
      </section>

      <!-- Store Info Section -->
      @if (storeInfo()?.storeAddress || storeInfo()?.supportEmail || storeInfo()?.supportPhone) {
        <section class="info-section">
          <div class="container">
            <div class="info-grid">
              @if (storeInfo()?.storeAddress) {
                <div class="info-card">
                  <div class="info-icon">
                    <i class="bi bi-geo-alt"></i>
                  </div>
                  <h4>Visit Us</h4>
                  <p>{{ storeInfo()?.storeAddress }}</p>
                </div>
              }
              @if (storeInfo()?.supportEmail) {
                <div class="info-card">
                  <div class="info-icon">
                    <i class="bi bi-envelope"></i>
                  </div>
                  <h4>Email Us</h4>
                  <p><a href="mailto:{{ storeInfo()?.supportEmail }}">{{ storeInfo()?.supportEmail }}</a></p>
                </div>
              }
              @if (storeInfo()?.supportPhone) {
                <div class="info-card">
                  <div class="info-icon">
                    <i class="bi bi-telephone"></i>
                  </div>
                  <h4>Call Us</h4>
                  <p><a href="tel:{{ storeInfo()?.supportPhone }}">{{ storeInfo()?.supportPhone }}</a></p>
                </div>
              }
            </div>
          </div>
        </section>
      }

      <!-- CTA Section -->
      <section class="cta-section">
        <div class="container">
          <div class="cta-content">
            <h2>Ready to Experience the Difference?</h2>
            <p>Join thousands of satisfied customers who have discovered their perfect style with us.</p>
            <div class="cta-buttons">
              <a [routerLink]="['/shop/products']" class="btn-primary">Shop Now</a>
              <a [routerLink]="['/shop/contact']" class="btn-secondary">Contact Us</a>
            </div>
          </div>
        </div>
      </section>
    </div>
  `,
  styles: [`
    /* ==========================================
       ABOUT PAGE STYLES
       ========================================== */
    :host {
      /* Gilded Orchard — dark + gold tokens (mapped onto the existing var names) */
      --luxury-gold: var(--go-gold, #f2ca50);
      --luxury-gold-light: var(--go-gold-dim, #e9c349);
      --luxury-on-gold: var(--go-on-gold, #3c2f00);
      --luxury-dark: var(--go-surface-lowest, #080807);
      --luxury-charcoal: var(--go-surface-low, #1c1b1b);
      --luxury-cream: var(--go-surface-container, #1a1918);
      --luxury-warm-white: var(--go-bg, #0f0f0e);
      --text-primary: var(--go-on-surface, #e5e2e1);
      --text-secondary: var(--go-on-surface-variant, #d0c5af);
      --text-muted: var(--go-on-surface-faint, rgba(208, 197, 175, 0.6));
      --border-subtle: var(--go-hairline, rgba(242, 202, 80, 0.12));
      --shadow-soft: 0 4px 20px rgba(0, 0, 0, 0.4);
      --shadow-medium: 0 8px 40px rgba(0, 0, 0, 0.5);
      --shadow-luxury: 0 20px 60px rgba(0, 0, 0, 0.55);
      --transition-smooth: cubic-bezier(0.4, 0, 0.2, 1);
    }

    .about-page {
      width: 100%;
      min-height: 100vh;
      background: var(--luxury-warm-white);
    }

    .container {
      max-width: 1400px;
      margin: 0 auto;
      padding: 0 2rem;
    }

    /* ==========================================
       HERO SECTION
       ========================================== */
    .hero-section {
      position: relative;
      height: 70vh;
      min-height: 500px;
      display: flex;
      align-items: center;
      justify-content: center;
      background: linear-gradient(135deg, #0c0c0b 0%, #131313 100%);
      background-image: url('https://images.unsplash.com/photo-1441986300917-64674bd600d8?w=1920&h=1080&fit=crop');
      background-size: cover;
      background-position: center;
      overflow: hidden;
    }

    .hero-overlay {
      position: absolute;
      inset: 0;
      background: linear-gradient(
        180deg,
        rgba(0, 0, 0, 0.4) 0%,
        rgba(0, 0, 0, 0.5) 50%,
        rgba(0, 0, 0, 0.7) 100%
      );
    }

    .hero-content {
      position: relative;
      z-index: 2;
      text-align: center;
      padding: 2rem;
      max-width: 800px;
    }

    .hero-badge {
      display: inline-block;
      color: var(--luxury-gold);
      font-size: 0.7rem;
      text-transform: uppercase;
      letter-spacing: 0.4em;
      margin-bottom: 1.5rem;
      font-weight: 600;
      padding: 0.5rem 1.5rem;
      border: 1px solid rgba(242, 202, 80, 0.3);
      background: rgba(242, 202, 80, 0.08);
      backdrop-filter: blur(10px);
    }

    .hero-title {
      font-family: 'Playfair Display', Georgia, serif;
      font-size: clamp(2.5rem, 8vw, 5rem);
      font-weight: 300;
      color: white;
      line-height: 1.1;
      margin-bottom: 1.5rem;
      letter-spacing: -0.02em;
    }

    .hero-subtitle {
      color: rgba(255, 255, 255, 0.85);
      font-size: 1.125rem;
      max-width: 600px;
      margin: 0 auto;
      line-height: 1.8;
      font-weight: 300;
    }

    .scroll-indicator {
      position: absolute;
      bottom: 2rem;
      left: 50%;
      transform: translateX(-50%);
      color: rgba(255, 255, 255, 0.6);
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
       STORY SECTION
       ========================================== */
    .story-section {
      padding: 8rem 0;
      background: var(--go-surface-dim, #0c0c0b);
    }

    .story-grid {
      display: grid;
      grid-template-columns: 1fr 1fr;
      gap: 6rem;
      align-items: center;
    }

    .story-images {
      position: relative;
    }

    .image-stack {
      position: relative;
      padding: 2rem;
    }

    .story-image {
      overflow: hidden;
      border-radius: 12px;
      box-shadow: var(--shadow-luxury);
    }

    .story-image img {
      width: 100%;
      height: 100%;
      object-fit: cover;
      transition: transform 0.8s var(--transition-smooth);
    }

    .story-image:hover img {
      transform: scale(1.05);
    }

    .story-image.image-1 {
      width: 85%;
      aspect-ratio: 3/4;
    }

    .story-image.image-2 {
      position: absolute;
      bottom: 0;
      right: 0;
      width: 55%;
      aspect-ratio: 4/5;
      border: 6px solid var(--go-surface-dim, #0c0c0b);
    }

    .experience-badge {
      position: absolute;
      top: 3rem;
      right: 0;
      background: var(--luxury-gold);
      color: var(--luxury-on-gold);
      padding: 1.5rem 2rem;
      text-align: center;
      border-radius: 2px;
      box-shadow: var(--shadow-medium);
    }

    .experience-badge .years {
      display: block;
      font-size: 2.5rem;
      font-weight: 700;
      line-height: 1;
    }

    .experience-badge .label {
      font-size: 0.75rem;
      text-transform: uppercase;
      letter-spacing: 0.1em;
      opacity: 0.9;
    }

    .story-content {
      padding-right: 2rem;
    }

    .section-label {
      display: inline-block;
      color: var(--luxury-gold);
      font-size: 0.75rem;
      font-weight: 600;
      text-transform: uppercase;
      letter-spacing: 0.25em;
      margin-bottom: 1rem;
    }

    .section-title {
      font-family: 'Playfair Display', Georgia, serif;
      font-size: clamp(1.75rem, 4vw, 2.75rem);
      font-weight: 400;
      font-style: italic;
      color: var(--text-primary);
      line-height: 1.2;
      margin-bottom: 2rem;
    }

    .about-content {
      color: var(--text-secondary);
      font-size: 1.0625rem;
      line-height: 1.9;
    }

    .about-content p {
      margin-bottom: 1.5rem;
    }

    .about-content p:last-child {
      margin-bottom: 0;
    }

    .content-skeleton {
      margin-bottom: 2rem;
    }

    .skeleton-line {
      height: 1rem;
      background: linear-gradient(90deg, #1a1918 25%, #242321 50%, #1a1918 75%);
      background-size: 200% 100%;
      animation: shimmer 1.5s infinite;
      margin-bottom: 0.75rem;
      border-radius: 2px;
    }

    .skeleton-line.short {
      width: 60%;
    }

    @keyframes shimmer {
      0% { background-position: 200% 0; }
      100% { background-position: -200% 0; }
    }

    .story-stats {
      display: flex;
      gap: 3rem;
      margin-top: 3rem;
      padding-top: 2rem;
      border-top: 1px solid var(--border-subtle);
    }

    .stat-item {
      text-align: center;
    }

    .stat-number {
      display: block;
      font-size: 2.5rem;
      font-weight: 700;
      color: var(--luxury-gold);
      line-height: 1;
      margin-bottom: 0.5rem;
    }

    .stat-label {
      font-size: 0.875rem;
      color: var(--text-muted);
      text-transform: uppercase;
      letter-spacing: 0.05em;
    }

    /* ==========================================
       VALUES SECTION
       ========================================== */
    .values-section {
      padding: 8rem 0;
      background: var(--luxury-cream);
    }

    .section-header {
      text-align: center;
      max-width: 700px;
      margin: 0 auto 5rem;
    }

    .section-subtitle {
      color: var(--text-muted);
      font-size: 1.0625rem;
      margin-top: 1rem;
    }

    .values-grid {
      display: grid;
      grid-template-columns: repeat(4, 1fr);
      gap: 2rem;
    }

    .value-card {
      background: var(--go-surface-container, #1a1918);
      padding: 2.5rem;
      border-radius: 4px;
      text-align: center;
      transition: all 0.4s var(--transition-smooth);
      border: 1px solid var(--border-subtle);
    }

    .value-card:hover {
      transform: translateY(-8px);
      border-color: rgba(242, 202, 80, 0.35);
      background: var(--go-surface-high, #242321);
      box-shadow: var(--shadow-luxury);
    }

    .value-icon {
      width: 72px;
      height: 72px;
      margin: 0 auto 1.5rem;
      display: flex;
      align-items: center;
      justify-content: center;
      background: linear-gradient(135deg, rgba(242, 202, 80, 0.14) 0%, rgba(242, 202, 80, 0.05) 100%);
      border: 1px solid rgba(242, 202, 80, 0.2);
      border-radius: 50%;
      color: var(--luxury-gold);
      font-size: 1.75rem;
      transition: all 0.4s var(--transition-smooth);
    }

    .value-card:hover .value-icon {
      background: var(--luxury-gold);
      color: var(--luxury-on-gold);
      transform: scale(1.1);
    }

    .value-card h3 {
      font-size: 1.25rem;
      font-weight: 600;
      color: var(--text-primary);
      margin-bottom: 1rem;
    }

    .value-card p {
      color: var(--text-muted);
      font-size: 0.9375rem;
      line-height: 1.7;
    }

    /* ==========================================
       VISION SECTION
       ========================================== */
    .vision-section {
      padding: 8rem 0;
      background: var(--go-surface, #131313);
    }

    .vision-content {
      display: grid;
      grid-template-columns: 1fr 1fr;
      gap: 6rem;
      align-items: center;
    }

    .vision-text {
      padding-left: 2rem;
    }

    .vision-description {
      color: var(--text-secondary);
      font-size: 1.0625rem;
      line-height: 1.9;
      margin-bottom: 1.5rem;
    }

    .cta-button {
      display: inline-flex;
      align-items: center;
      gap: 0.75rem;
      padding: 1rem 2.25rem;
      background: var(--luxury-gold);
      color: var(--luxury-on-gold);
      text-decoration: none;
      font-size: 0.75rem;
      font-weight: 700;
      text-transform: uppercase;
      letter-spacing: 0.18em;
      margin-top: 1.5rem;
      transition: all 0.4s var(--transition-smooth);
    }

    .cta-button:hover {
      filter: brightness(1.1);
      transform: translateX(5px);
    }

    .cta-button i {
      transition: transform 0.3s var(--transition-smooth);
    }

    .cta-button:hover i {
      transform: translateX(5px);
    }

    .vision-image {
      position: relative;
    }

    .vision-image img {
      width: 100%;
      border-radius: 12px;
      box-shadow: var(--shadow-luxury);
    }

    .image-accent {
      position: absolute;
      top: -20px;
      right: -20px;
      width: 100%;
      height: 100%;
      border: 2px solid var(--luxury-gold);
      border-radius: 12px;
      z-index: -1;
    }

    /* ==========================================
       INFO SECTION
       ========================================== */
    .info-section {
      padding: 5rem 0;
      background: var(--luxury-cream);
    }

    .info-grid {
      display: grid;
      grid-template-columns: repeat(auto-fit, minmax(280px, 1fr));
      gap: 2rem;
    }

    .info-card {
      background: var(--go-surface-container, #1a1918);
      padding: 2rem;
      border-radius: 4px;
      text-align: center;
      border: 1px solid var(--border-subtle);
      transition: all 0.3s var(--transition-smooth);
    }

    .info-card:hover {
      border-color: rgba(242, 202, 80, 0.35);
      box-shadow: var(--shadow-medium);
    }

    .info-icon {
      width: 56px;
      height: 56px;
      margin: 0 auto 1rem;
      display: flex;
      align-items: center;
      justify-content: center;
      background: var(--luxury-gold);
      border-radius: 50%;
      color: var(--luxury-on-gold);
      font-size: 1.25rem;
    }

    .info-card h4 {
      font-size: 1rem;
      font-weight: 600;
      color: var(--text-primary);
      margin-bottom: 0.5rem;
    }

    .info-card p {
      color: var(--text-muted);
      font-size: 0.9375rem;
    }

    .info-card a {
      color: var(--text-secondary);
      text-decoration: none;
      transition: color 0.3s ease;
    }

    .info-card a:hover {
      color: var(--luxury-gold);
    }

    /* ==========================================
       CTA SECTION
       ========================================== */
    .cta-section {
      padding: 8rem 0;
      background: linear-gradient(135deg, var(--luxury-dark) 0%, var(--luxury-charcoal) 100%);
      text-align: center;
    }

    .cta-content h2 {
      font-family: 'Playfair Display', Georgia, serif;
      font-size: clamp(1.75rem, 4vw, 3rem);
      font-weight: 400;
      color: white;
      margin-bottom: 1rem;
    }

    .cta-content p {
      color: rgba(255, 255, 255, 0.7);
      font-size: 1.0625rem;
      max-width: 600px;
      margin: 0 auto 2.5rem;
    }

    .cta-buttons {
      display: flex;
      justify-content: center;
      gap: 1rem;
      flex-wrap: wrap;
    }

    .btn-primary {
      padding: 1rem 2.5rem;
      background: var(--luxury-gold);
      color: var(--luxury-on-gold);
      text-decoration: none;
      font-size: 0.75rem;
      font-weight: 700;
      text-transform: uppercase;
      letter-spacing: 0.18em;
      transition: all 0.3s var(--transition-smooth);
    }

    .btn-primary:hover {
      background: var(--luxury-gold-light);
      filter: brightness(1.08);
      transform: translateY(-2px);
    }

    .btn-secondary {
      padding: 1rem 2.5rem;
      background: transparent;
      color: white;
      text-decoration: none;
      font-size: 0.875rem;
      font-weight: 600;
      text-transform: uppercase;
      letter-spacing: 0.1em;
      border: 1px solid rgba(255, 255, 255, 0.3);
      transition: all 0.3s var(--transition-smooth);
    }

    .btn-secondary:hover {
      background: rgba(255, 255, 255, 0.1);
      border-color: rgba(255, 255, 255, 0.5);
    }

    /* ==========================================
       RESPONSIVE STYLES
       ========================================== */
    @media (max-width: 1199px) {
      .story-grid {
        gap: 4rem;
      }

      .vision-content {
        gap: 4rem;
      }

      .values-grid {
        grid-template-columns: repeat(2, 1fr);
      }
    }

    @media (max-width: 991px) {
      .story-grid {
        grid-template-columns: 1fr;
        gap: 4rem;
      }

      .story-images {
        order: -1;
        max-width: 500px;
        margin: 0 auto;
      }

      .story-content {
        padding-right: 0;
        text-align: center;
      }

      .story-stats {
        justify-content: center;
      }

      .vision-content {
        grid-template-columns: 1fr;
      }

      .vision-text {
        padding-left: 0;
        text-align: center;
        order: 1;
      }

      .vision-image {
        max-width: 600px;
        margin: 0 auto;
      }

      .cta-button {
        margin: 1.5rem auto 0;
      }
    }

    @media (max-width: 767px) {
      .hero-section {
        height: 60vh;
        min-height: 400px;
      }

      .story-section,
      .values-section,
      .vision-section {
        padding: 5rem 0;
      }

      .container {
        padding: 0 1rem;
      }

      .story-stats {
        flex-wrap: wrap;
        gap: 2rem;
      }

      .stat-number {
        font-size: 2rem;
      }

      .values-grid {
        grid-template-columns: 1fr;
      }

      .value-card {
        padding: 2rem;
      }

      .image-accent {
        display: none;
      }

      .cta-section {
        padding: 5rem 0;
      }
    }

    @media (max-width: 575px) {
      .hero-title {
        font-size: 2rem;
      }

      .section-title {
        font-size: 1.5rem;
      }

      .story-image.image-2 {
        width: 50%;
      }

      .experience-badge {
        padding: 1rem 1.5rem;
      }

      .experience-badge .years {
        font-size: 2rem;
      }
    }
  `]
})
export class AboutComponent implements OnInit {
  themeService = inject(ThemeService);

  loading = signal(true);
  storeInfo = signal<StoreInfo | null>(null);

  ngOnInit(): void {
    this.loadStoreInfo();
  }

  private loadStoreInfo(): void {
    this.themeService.getStoreInfo().subscribe({
      next: (info) => {
        this.storeInfo.set(info);
        this.loading.set(false);
      },
      error: () => {
        this.loading.set(false);
      }
    });
  }

  formatContent(content: string): string {
    if (!content) return '';
    // Convert newlines to paragraphs
    return content
      .split('\n\n')
      .filter(p => p.trim())
      .map(p => `<p>${p.replace(/\n/g, '<br>')}</p>`)
      .join('');
  }
}
