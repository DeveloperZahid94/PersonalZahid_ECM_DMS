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
          <div class="contact-card">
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
      --policy-gold: #c9a96e;
      --policy-dark: #0a0a0a;
      --policy-cream: #faf8f5;
      --text-primary: #111111;
      --text-secondary: #5a5a5a;
      --text-muted: #8a8a8a;
      --border-subtle: rgba(0, 0, 0, 0.06);
      --shadow-medium: 0 8px 40px rgba(0, 0, 0, 0.08);
      --transition-smooth: cubic-bezier(0.4, 0, 0.2, 1);
    }

    .policy-page {
      width: 100%;
      min-height: 100vh;
      background: #fefdfb;
    }

    .container { max-width: 900px; margin: 0 auto; padding: 0 2rem; }

    /* Hero */
    .hero {
      position: relative;
      min-height: 320px;
      display: flex;
      align-items: center;
      justify-content: center;
      background:
        linear-gradient(135deg, rgba(10, 10, 10, 0.85), rgba(26, 26, 46, 0.85)),
        url('https://images.unsplash.com/photo-1607082348824-0a96f2a4b9da?w=1920&h=600&fit=crop');
      background-size: cover;
      background-position: center;
      text-align: center;
      padding: 4rem 1rem;
    }
    .hero-overlay { position: absolute; inset: 0; background: rgba(0, 0, 0, 0.3); }
    .hero-content { position: relative; z-index: 2; color: white; max-width: 720px; }

    .hero-badge {
      display: inline-block;
      color: var(--policy-gold);
      font-size: 0.7rem;
      text-transform: uppercase;
      letter-spacing: 0.4em;
      padding: 0.5rem 1.25rem;
      border: 1px solid rgba(201, 169, 110, 0.4);
      background: rgba(201, 169, 110, 0.08);
      margin-bottom: 1.25rem;
    }

    .hero h1 {
      font-family: 'Playfair Display', Georgia, serif;
      font-size: clamp(2rem, 5vw, 3.25rem);
      font-weight: 300;
      letter-spacing: -0.01em;
      margin: 0 0 0.875rem;
    }
    .hero p {
      font-size: 1.0625rem;
      color: rgba(255, 255, 255, 0.85);
      max-width: 540px;
      margin: 0 auto;
    }

    /* Content */
    .content-section {
      padding: 5rem 0 6rem;
      background: white;
    }

    .policy-content {
      color: var(--text-secondary);
      font-size: 1.0625rem;
      line-height: 1.85;
    }
    .policy-content p { margin: 0 0 1.25rem; }
    .policy-content p:last-child { margin-bottom: 0; }
    .policy-content p.muted { color: var(--text-muted); font-size: 0.9375rem; margin-top: 2rem; }
    .policy-content ul, .policy-content ol { margin: 0 0 1.25rem 1.5rem; }
    .policy-content li { margin-bottom: 0.5rem; }
    .policy-content strong { color: var(--text-primary); }

    /* Skeleton */
    .content-skeleton { display: flex; flex-direction: column; gap: 0.875rem; }
    .skeleton-line {
      height: 1rem;
      border-radius: 4px;
      background: linear-gradient(90deg, #f0f0f0 25%, #e6e6e6 50%, #f0f0f0 75%);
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
      background: var(--policy-cream);
      border: 1px solid var(--border-subtle);
      border-radius: 14px;
      flex-wrap: wrap;
    }
    .contact-icon {
      width: 52px; height: 52px;
      border-radius: 50%;
      display: flex; align-items: center; justify-content: center;
      background: var(--policy-gold);
      color: white;
      font-size: 1.375rem;
      flex-shrink: 0;
    }
    .contact-text { flex: 1; min-width: 220px; }
    .contact-text h3 {
      margin: 0 0 0.25rem;
      font-size: 1.0625rem;
      font-weight: 600;
      color: var(--text-primary);
    }
    .contact-text p { margin: 0; color: var(--text-muted); font-size: 0.9375rem; }
    .contact-cta {
      display: inline-flex;
      align-items: center;
      gap: 0.5rem;
      padding: 0.75rem 1.25rem;
      background: var(--policy-dark);
      color: white;
      text-decoration: none;
      font-size: 0.8125rem;
      font-weight: 600;
      text-transform: uppercase;
      letter-spacing: 0.1em;
      border-radius: 4px;
      transition: all 0.3s var(--transition-smooth);
    }
    .contact-cta:hover {
      background: var(--policy-gold);
      transform: translateX(4px);
    }
    .contact-cta i { transition: transform 0.3s ease; }
    .contact-cta:hover i { transform: translateX(3px); }

    @media (max-width: 640px) {
      .container { padding: 0 1rem; }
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
