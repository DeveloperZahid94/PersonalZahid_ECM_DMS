import { Component, OnInit, inject, signal } from '@angular/core';
import { CommonModule } from '@angular/common';
import { RouterModule } from '@angular/router';
import { ThemeService } from '../../../core/services/theme.service';
import { StoreInfo } from '../../../core/models/brand-settings.model';

/**
 * Public-facing Return Policy page. Content is sourced from
 * BrandSettings.returnPolicyContent (admin-editable under Settings → Policies).
 * Renders a friendly default copy when the admin hasn't entered anything yet,
 * so the page never looks empty on a fresh install.
 */
@Component({
  selector: 'app-return-policy',
  standalone: true,
  imports: [CommonModule, RouterModule],
  template: `
    <div class="policy-page">
      <!-- Hero -->
      <section class="hero">
        <div class="hero-overlay"></div>
        <div class="hero-content">
          <span class="hero-badge">Customer Care</span>
          <h1>Return &amp; Refund Policy</h1>
          <p>Our promise to make every purchase risk-free.</p>
          <span class="hero-rule"></span>
        </div>
      </section>

      <!-- Content -->
      <section class="content-section">
        <div class="container">
          @if (loading()) {
            <div class="content-skeleton">
              <div class="skeleton-line"></div>
              <div class="skeleton-line"></div>
              <div class="skeleton-line short"></div>
              <div class="skeleton-line"></div>
            </div>
          } @else if (storeInfo()?.returnPolicyContent) {
            <article class="policy-content" [innerHTML]="formatContent(storeInfo()!.returnPolicyContent!)"></article>
          } @else {
            <article class="policy-content">
              <p>
                We want you to love what you buy from {{ themeService.getBrandName() }}. If something isn't right,
                you can return eligible items within 7 days of delivery for a full refund or exchange.
              </p>
              <p>
                Items must be unworn, unwashed, and returned in their original packaging with all tags attached.
                We're unable to accept returns on innerwear, swimwear, or items marked as final sale.
              </p>
              <p>
                Once we receive and inspect your return, your refund is issued to the original payment method
                within 5–7 business days. Exchanges ship as soon as the returned item passes our QC check.
              </p>
              <p class="muted">
                <em>This is a placeholder shown until an admin enters the return policy under
                Settings → Policies. Please contact us with any questions.</em>
              </p>
            </article>
          }

          <!-- Contact prompt -->
          <div class="contact-card go-heritage-border">
            <div class="contact-icon"><i class="bi bi-question-circle"></i></div>
            <div class="contact-text">
              <h3>Questions about your order?</h3>
              <p>Reach our support team — we're happy to help.</p>
            </div>
            <a [routerLink]="['/shop/contact']" class="contact-cta">
              Contact us <i class="bi bi-arrow-right"></i>
            </a>
          </div>
        </div>
      </section>
    </div>
  `,
  styles: [`
    :host {
      --policy-gold: var(--go-gold, #f2ca50);
      --policy-dark: var(--go-surface-lowest, #080807);
      --policy-cream: var(--go-surface-container, #1a1918);
      --text-primary: var(--go-on-surface, #e5e2e1);
      --text-secondary: var(--go-on-surface-variant, #d0c5af);
      --text-muted: var(--go-on-surface-faint, rgba(208, 197, 175, 0.6));
      --border-subtle: var(--go-outline-variant, #4d4635);
      --transition-smooth: cubic-bezier(0.4, 0, 0.2, 1);
    }

    .policy-page {
      width: 100%;
      min-height: 100vh;
      background: var(--go-bg, #0f0f0e);
    }

    .container { max-width: 820px; margin: 0 auto; padding: 0 2rem; }

    /* Hero */
    .hero {
      position: relative;
      min-height: 340px;
      display: flex;
      align-items: center;
      justify-content: center;
      background:
        radial-gradient(120% 90% at 50% 0%, rgba(242, 202, 80, 0.06), transparent 60%),
        linear-gradient(180deg, var(--go-surface-dim, #0c0c0b) 0%, var(--go-bg, #0f0f0e) 100%);
      text-align: center;
      padding: 5rem 1rem 4rem;
      border-bottom: 1px solid var(--go-hairline, rgba(242, 202, 80, 0.12));
    }
    .hero-overlay { position: absolute; inset: 0; background: transparent; }
    .hero-content { position: relative; z-index: 2; color: var(--text-primary); max-width: 720px; }

    .hero-badge {
      display: inline-block;
      color: var(--policy-gold);
      font-size: 0.7rem;
      text-transform: uppercase;
      letter-spacing: 0.4em;
      padding: 0.5rem 1.25rem;
      border: 1px solid var(--go-outline-variant, #4d4635);
      background: var(--go-gold-soft, rgba(242, 202, 80, 0.1));
      margin-bottom: 1.5rem;
    }

    .hero h1 {
      font-family: var(--go-font-display, 'Playfair Display', Georgia, serif);
      font-style: italic;
      font-size: clamp(2.25rem, 5vw, 3.5rem);
      font-weight: 500;
      letter-spacing: -0.01em;
      color: var(--text-primary);
      margin: 0 0 0.875rem;
    }
    .hero p {
      font-size: 1.0625rem;
      color: var(--text-secondary);
      max-width: 540px;
      margin: 0 auto;
    }
    .hero-rule {
      display: block;
      width: 56px; height: 1px;
      margin: 1.75rem auto 0;
      background: linear-gradient(90deg, transparent, var(--policy-gold), transparent);
    }

    /* Content */
    .content-section {
      padding: 5rem 0 6rem;
      background: var(--go-bg, #0f0f0e);
    }

    .policy-content {
      color: var(--text-secondary);
      font-size: 1.0625rem;
      line-height: 1.9;
    }
    .policy-content p { margin: 0 0 1.25rem; }
    .policy-content p:last-child { margin-bottom: 0; }
    .policy-content p.muted { color: var(--text-muted); font-size: 0.9375rem; margin-top: 2rem; }
    .policy-content ul, .policy-content ol { margin: 0 0 1.25rem 1.5rem; }
    .policy-content li { margin-bottom: 0.5rem; }
    .policy-content li::marker { color: var(--policy-gold); }
    .policy-content strong { color: var(--text-primary); font-weight: 600; }
    .policy-content em { color: var(--text-muted); }
    .policy-content ::ng-deep h2,
    .policy-content h2 {
      font-family: var(--go-font-display, 'Playfair Display', Georgia, serif);
      font-style: italic;
      font-size: 1.6rem;
      font-weight: 500;
      color: var(--text-primary);
      margin: 3rem 0 1.1rem;
      padding-top: 2.25rem;
      border-top: 1px solid var(--go-hairline, rgba(242, 202, 80, 0.12));
    }
    .policy-content a {
      color: var(--policy-gold);
      text-decoration: none;
      border-bottom: 1px solid rgba(242, 202, 80, 0.3);
      transition: border-color 0.2s var(--transition-smooth), color 0.2s var(--transition-smooth);
    }
    .policy-content a:hover { color: var(--go-gold-dim, #e9c349); border-bottom-color: var(--policy-gold); }

    /* Skeleton */
    .content-skeleton { display: flex; flex-direction: column; gap: 0.875rem; }
    .skeleton-line {
      height: 1rem;
      border-radius: 4px;
      background: linear-gradient(90deg, var(--go-surface-container, #1a1918) 25%, var(--go-surface-high, #242321) 50%, var(--go-surface-container, #1a1918) 75%);
      background-size: 200% 100%;
      animation: shimmer 1.5s infinite;
    }
    .skeleton-line.short { width: 60%; }
    @keyframes shimmer {
      0%   { background-position: 200% 0; }
      100% { background-position: -200% 0; }
    }

    /* Contact prompt */
    .contact-card {
      margin-top: 3.5rem;
      display: flex;
      align-items: center;
      gap: 1.25rem;
      padding: 1.75rem 1.75rem;
      background: var(--go-surface-container, #1a1918);
      flex-wrap: wrap;
    }
    .contact-icon {
      width: 52px; height: 52px;
      border-radius: 50%;
      display: flex; align-items: center; justify-content: center;
      background: var(--policy-gold);
      color: var(--go-on-gold, #3c2f00);
      font-size: 1.375rem;
      flex-shrink: 0;
    }
    .contact-text { flex: 1; min-width: 220px; }
    .contact-text h3 {
      margin: 0 0 0.25rem;
      font-family: var(--go-font-display, 'Playfair Display', Georgia, serif);
      font-size: 1.15rem;
      font-weight: 600;
      color: var(--text-primary);
    }
    .contact-text p { margin: 0; color: var(--text-muted); font-size: 0.9375rem; }
    .contact-cta {
      display: inline-flex;
      align-items: center;
      gap: 0.5rem;
      padding: 0.85rem 1.5rem;
      background: var(--policy-gold);
      color: var(--go-on-gold, #3c2f00);
      text-decoration: none;
      font-size: 0.75rem;
      font-weight: 700;
      text-transform: uppercase;
      letter-spacing: 0.15em;
      transition: all 0.3s var(--transition-smooth);
    }
    .contact-cta:hover {
      filter: brightness(1.1);
      transform: translateX(4px);
    }
    .contact-cta i { transition: transform 0.3s ease; }
    .contact-cta:hover i { transform: translateX(3px); }

    @media (max-width: 640px) {
      .container { padding: 0 1.25rem; }
      .content-section { padding: 3rem 0 4rem; }
      .contact-card { flex-direction: column; text-align: center; }
    }
  `]
})
export class ReturnPolicyComponent implements OnInit {
  themeService = inject(ThemeService);

  loading = signal(true);
  storeInfo = signal<StoreInfo | null>(null);

  ngOnInit(): void {
    this.themeService.getStoreInfo().subscribe({
      next: info => {
        this.storeInfo.set(info);
        this.loading.set(false);
      },
      error: () => this.loading.set(false)
    });
  }

  /** Convert plain-text content into paragraphs (blank line → new paragraph). */
  formatContent(content: string): string {
    if (!content) return '';
    return content
      .split(/\n\s*\n/)
      .map(p => p.trim())
      .filter(Boolean)
      .map(p => `<p>${p.replace(/\n/g, '<br>')}</p>`)
      .join('');
  }
}
