import { Component, Input, inject } from '@angular/core';
import { CommonModule } from '@angular/common';
import { RouterModule } from '@angular/router';
import { ThemeService } from '../../../core/services/theme.service';

/**
 * Generic page chrome shared by the static policy pages
 * (privacy / terms / shipping). Each policy page slots its body
 * content into the `<ng-content>` block via Angular content projection
 * and provides the hero text via inputs.
 *
 * Matches the visual structure of the existing return-policy page so
 * the policy section of the site looks consistent end-to-end.
 */
@Component({
  selector: 'app-policy-shell',
  standalone: true,
  imports: [CommonModule, RouterModule],
  template: `
    <div class="policy-page">
      <section class="hero">
        <div class="hero-overlay"></div>
        <div class="hero-content">
          <span class="hero-badge">{{ badge }}</span>
          <h1>{{ title }}</h1>
          @if (subtitle) {
            <p>{{ subtitle }}</p>
          }
        </div>
      </section>

      <section class="content-section">
        <div class="container">
          <article class="policy-content">
            <ng-content></ng-content>

            <p class="muted">
              <em>Last updated: {{ lastUpdated }}. For any questions about this policy, please
              <a [routerLink]="['/shop/contact']">contact us</a>.</em>
            </p>
          </article>

          <div class="contact-card">
            <div class="contact-icon"><i class="bi bi-question-circle"></i></div>
            <div class="contact-text">
              <h3>Still have questions?</h3>
              <p>Our team usually responds within a few hours.</p>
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
      --transition-smooth: cubic-bezier(0.4, 0, 0.2, 1);
    }

    .policy-page { width: 100%; min-height: 100vh; background: #fefdfb; }
    .container { max-width: 900px; margin: 0 auto; padding: 0 2rem; }

    .hero {
      position: relative;
      min-height: 320px;
      display: flex; align-items: center; justify-content: center;
      background:
        linear-gradient(135deg, rgba(10, 10, 10, 0.85), rgba(26, 26, 46, 0.85)),
        url('https://images.unsplash.com/photo-1607082348824-0a96f2a4b9da?w=1920&h=600&fit=crop');
      background-size: cover; background-position: center;
      text-align: center; padding: 4rem 1rem;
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
      max-width: 540px; margin: 0 auto;
    }

    .content-section { padding: 5rem 0 6rem; background: white; }

    /* :host ::ng-deep so projected <p>, <h2>, <ul> etc. pick up the
       policy typography without each page restating the rules. */
    :host ::ng-deep .policy-content {
      color: var(--text-secondary);
      font-size: 1.0625rem;
      line-height: 1.85;
    }
    :host ::ng-deep .policy-content p { margin: 0 0 1.25rem; }
    :host ::ng-deep .policy-content p.muted { color: var(--text-muted); font-size: 0.9375rem; margin-top: 2rem; }
    :host ::ng-deep .policy-content h2 {
      font-family: 'Playfair Display', Georgia, serif;
      font-size: 1.5rem;
      font-weight: 500;
      color: var(--text-primary);
      margin: 2.25rem 0 1rem;
    }
    :host ::ng-deep .policy-content h3 {
      font-size: 1.1rem;
      font-weight: 600;
      color: var(--text-primary);
      margin: 1.75rem 0 0.75rem;
    }
    :host ::ng-deep .policy-content ul,
    :host ::ng-deep .policy-content ol { margin: 0 0 1.25rem 1.5rem; }
    :host ::ng-deep .policy-content li { margin-bottom: 0.5rem; }
    :host ::ng-deep .policy-content strong { color: var(--text-primary); }
    :host ::ng-deep .policy-content a { color: var(--policy-gold); text-decoration: none; }
    :host ::ng-deep .policy-content a:hover { text-decoration: underline; }

    .contact-card {
      margin-top: 3.5rem;
      display: flex; align-items: center; gap: 1.25rem;
      padding: 1.75rem;
      background: var(--policy-cream);
      border: 1px solid var(--border-subtle);
      border-radius: 14px;
      flex-wrap: wrap;
    }
    .contact-icon {
      width: 52px; height: 52px; border-radius: 50%;
      display: flex; align-items: center; justify-content: center;
      background: var(--policy-gold); color: white;
      font-size: 1.375rem; flex-shrink: 0;
    }
    .contact-text { flex: 1; min-width: 220px; }
    .contact-text h3 { margin: 0 0 0.25rem; font-size: 1.0625rem; font-weight: 600; color: var(--text-primary); }
    .contact-text p { margin: 0; color: var(--text-muted); font-size: 0.9375rem; }
    .contact-cta {
      display: inline-flex; align-items: center; gap: 0.5rem;
      padding: 0.75rem 1.25rem;
      background: var(--policy-dark); color: white;
      text-decoration: none;
      font-size: 0.8125rem; font-weight: 600;
      text-transform: uppercase; letter-spacing: 0.1em;
      border-radius: 4px;
      transition: all 0.3s var(--transition-smooth);
    }
    .contact-cta:hover { background: var(--policy-gold); transform: translateX(4px); }
    .contact-cta i { transition: transform 0.3s ease; }
    .contact-cta:hover i { transform: translateX(3px); }

    @media (max-width: 640px) {
      .container { padding: 0 1rem; }
      .content-section { padding: 3rem 0 4rem; }
      .contact-card { flex-direction: column; text-align: center; }
    }
  `]
})
export class PolicyShellComponent {
  @Input({ required: true }) title!: string;
  @Input() badge = 'Policies';
  @Input() subtitle?: string;
  @Input() lastUpdated = new Date().toLocaleDateString('en-IN', {
    year: 'numeric', month: 'long', day: 'numeric'
  });

  themeService = inject(ThemeService);
}
