import { Component } from '@angular/core';
import { CommonModule } from '@angular/common';
import { RouterModule } from '@angular/router';

@Component({
  selector: 'app-category-products',
  standalone: true,
  imports: [CommonModule, RouterModule],
  template: `
    <div class="category-container">
      <div class="category-header">
        <span class="category-eyebrow">The Curated Reserve</span>
        <h1 class="page-title">Category Products</h1>
        <div class="title-rule"></div>
      </div>

      <div class="coming-soon-panel">
        <div class="coming-soon-icon">
          <i class="bi bi-bag"></i>
        </div>
        <h2>Curation In Progress</h2>
        <p class="text-muted">This collection is being prepared. Explore the full catalogue in the meantime.</p>
        <a class="browse-btn" [routerLink]="['/shop/products']">
          <i class="bi bi-arrow-right me-2"></i>Browse All Products
        </a>
      </div>
    </div>
  `,
  styles: [`
    .category-container {
      min-height: 100vh;
      background: var(--go-bg, #0f0f0e);
      max-width: 1280px;
      margin: 0 auto;
      padding: 3rem 1.5rem 5rem;
    }

    .category-header {
      display: flex;
      flex-direction: column;
      gap: 0.35rem;
      margin-bottom: 3rem;
    }

    .category-eyebrow {
      font-family: var(--go-font-body, 'Hanken Grotesk', sans-serif);
      font-size: 0.625rem;
      font-weight: 600;
      text-transform: uppercase;
      letter-spacing: 0.3em;
      color: var(--go-gold, #f2ca50);
      opacity: 0.7;
    }

    .page-title {
      font-family: var(--go-font-display, 'Playfair Display', Georgia, serif);
      font-style: italic;
      font-size: clamp(1.75rem, 4.5vw, 2.75rem);
      font-weight: 500;
      color: var(--go-on-surface, #e5e2e1);
      margin: 0;
      letter-spacing: -0.02em;
    }

    .title-rule {
      width: 48px;
      height: 2px;
      background: var(--go-gold, #f2ca50);
      opacity: 0.4;
      margin-top: 0.75rem;
    }

    .coming-soon-panel {
      text-align: center;
      padding: 6rem 2rem;
      background: var(--go-surface-container, #1a1918);
      border: 1px solid rgba(242, 202, 80, 0.2);
      border-radius: 8px;
      position: relative;
    }

    /* Inner hairline "heritage" frame to match the product cards. */
    .coming-soon-panel::before {
      content: '';
      position: absolute;
      inset: 6px;
      border: 1px solid rgba(242, 202, 80, 0.06);
      border-radius: 4px;
      pointer-events: none;
    }

    .coming-soon-icon {
      width: 96px;
      height: 96px;
      margin: 0 auto 2rem;
      display: flex;
      align-items: center;
      justify-content: center;
      background: var(--go-surface-low, #1c1b1b);
      border: 1px solid rgba(242, 202, 80, 0.2);
      border-radius: 50%;
    }

    .coming-soon-icon i {
      font-size: 2.5rem;
      color: var(--go-gold, #f2ca50);
      opacity: 0.7;
    }

    .coming-soon-panel h2 {
      font-family: var(--go-font-display, 'Playfair Display', Georgia, serif);
      font-style: italic;
      font-size: 1.75rem;
      font-weight: 500;
      color: var(--go-on-surface, #e5e2e1);
      margin: 0 0 0.75rem 0;
    }

    .coming-soon-panel .text-muted {
      font-size: 1rem;
      color: var(--go-on-surface-variant, #d0c5af) !important;
      opacity: 0.8;
      margin: 0 auto 2rem;
      max-width: 30rem;
      line-height: 1.6;
    }

    .browse-btn {
      display: inline-flex;
      align-items: center;
      padding: 1rem 2rem;
      font-size: 0.75rem;
      font-weight: 600;
      text-transform: uppercase;
      letter-spacing: 0.15em;
      color: var(--go-on-gold, #3c2f00);
      background: var(--go-gold, #f2ca50);
      border: none;
      border-radius: 0;
      text-decoration: none;
      cursor: pointer;
      transition: filter 0.3s cubic-bezier(0.4, 0, 0.2, 1), transform 0.3s cubic-bezier(0.4, 0, 0.2, 1);
    }

    .browse-btn:hover {
      filter: brightness(1.1);
      transform: translateY(-2px);
      color: var(--go-on-gold, #3c2f00);
    }
  `]
})
export class CategoryProductsComponent {}
