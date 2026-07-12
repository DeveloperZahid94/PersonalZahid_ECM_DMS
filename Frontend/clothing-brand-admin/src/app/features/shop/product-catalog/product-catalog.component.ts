import { Component, OnInit, inject, signal, computed } from '@angular/core';
import { CommonModule } from '@angular/common';
import { RouterModule, ActivatedRoute, Router } from '@angular/router';
import { FormsModule } from '@angular/forms';
import { MatSnackBar, MatSnackBarModule } from '@angular/material/snack-bar';
import { MatPaginatorModule, PageEvent } from '@angular/material/paginator';
import { MatDialog, MatDialogModule } from '@angular/material/dialog';
import { ProductService, CategoryService, CartService, AuthService } from '../../../core/services';
import { ProductDto, CategoryDto } from '../../../core/models';
import { QuickSignupModalComponent } from '../../../shared/components/quick-signup-modal/quick-signup-modal.component';

@Component({
  selector: 'app-product-catalog',
  standalone: true,
  imports: [
    CommonModule,
    RouterModule,
    FormsModule,
    MatSnackBarModule,
    MatPaginatorModule,
    MatDialogModule
  ],
  template: `
    <div class="catalog-container">
      <!-- Header Toolbar -->
      <div class="catalog-header">
        <div class="header-content">
          <div class="header-left">
            <h1 class="page-title">
              @if (searchTerm()) {
                Search Results
              } @else if (selectedCategoryId()) {
                {{ getSelectedCategoryName() }}
              } @else {
                All Products
              }
            </h1>
            <p class="results-count">{{ filteredProducts().length }} products</p>
          </div>

          <div class="header-actions">
            <!-- Sort Dropdown -->
            <div class="sort-wrapper">
              <label class="sort-label">Sort by</label>
              <select class="sort-select"
                      [(ngModel)]="sortBy"
                      (change)="applyFilters()">
                <option value="featured">Featured</option>
                <option value="newest">Newest</option>
                <option value="price-low">Price: Low to High</option>
                <option value="price-high">Price: High to Low</option>
                <option value="name">Name: A-Z</option>
              </select>
            </div>

            <!-- Filter Button -->
            <button class="filter-btn" (click)="toggleFilters()" [class.active]="hasActiveFilters()">
              <i class="bi bi-sliders"></i>
              <span>Filters</span>
              @if (hasActiveFilters()) {
                <span class="filter-count">{{ getActiveFilterCount() }}</span>
              }
            </button>
          </div>
        </div>

        <!-- Active Filters Tags -->
        @if (hasActiveFilters()) {
          <div class="active-filters">
            @if (searchTerm()) {
              <span class="filter-tag search-tag">
                <i class="bi bi-search"></i>
                "{{ searchTerm() }}"
                <button class="tag-remove" (click)="clearSearchFilter()">
                  <i class="bi bi-x"></i>
                </button>
              </span>
            }
            @if (selectedCategoryId()) {
              <span class="filter-tag">
                {{ getSelectedCategoryName() }}
                <button class="tag-remove" (click)="filterByCategory(null)">
                  <i class="bi bi-x"></i>
                </button>
              </span>
            }
            @if (showInStockOnly) {
              <span class="filter-tag">
                In Stock
                <button class="tag-remove" (click)="showInStockOnly = false; applyFilters()">
                  <i class="bi bi-x"></i>
                </button>
              </span>
            }
            @if (showFeaturedOnly) {
              <span class="filter-tag">
                Featured
                <button class="tag-remove" (click)="showFeaturedOnly = false; applyFilters()">
                  <i class="bi bi-x"></i>
                </button>
              </span>
            }
            <button class="clear-all-btn" (click)="clearFilters()">Clear All</button>
          </div>
        }
      </div>

      <!-- Products Grid -->
      <div class="products-section">
        @if (loading()) {
          <div class="products-grid">
            @for (item of [1,2,3,4,5,6,7,8,9,10,11,12]; track item) {
              <div class="product-card skeleton-card">
                <div class="skeleton skeleton-img"></div>
                <div class="skeleton-content">
                  <div class="skeleton skeleton-text"></div>
                  <div class="skeleton skeleton-text short"></div>
                  <div class="skeleton skeleton-price"></div>
                </div>
              </div>
            }
          </div>
        } @else if (paginatedProducts().length === 0) {
          <div class="empty-state">
            <div class="empty-icon">
              <i class="bi bi-search"></i>
            </div>
            <h3>No Products Found</h3>
            <p>Try adjusting your filters to find what you're looking for.</p>
            <button class="reset-btn" (click)="clearFilters()">
              <i class="bi bi-arrow-clockwise me-2"></i>Reset Filters
            </button>
          </div>
        } @else {
          <div class="products-grid">
            @for (product of paginatedProducts(); track product.id; let i = $index) {
              <div class="product-card" [style.animation-delay]="(i * 50) + 'ms'">
                <div class="product-image-container" [routerLink]="['/shop/product', product.slug]">
                  @if (product.images && product.images.length > 0) {
                    <img [src]="product.images[0].imageUrl"
                         [alt]="product.images[0].altText || product.name"
                         class="product-image"
                         loading="lazy">
                    @if (product.images.length > 1) {
                      <img [src]="product.images[1].imageUrl"
                           [alt]="product.name"
                           class="product-image-hover"
                           loading="lazy">
                    }
                  } @else {
                    <div class="product-image-placeholder">
                      <i class="bi bi-image"></i>
                    </div>
                  }

                  <!-- Badges -->
                  @if (product.isFeatured) {
                    <span class="badge-featured">
                      <i class="bi bi-star-fill"></i>
                    </span>
                  }
                  @if (product.stockQuantity === 0) {
                    <div class="out-of-stock-overlay">
                      <span>Out of Stock</span>
                    </div>
                  }

                  <!-- Quick Add Button -->
                  @if (product.stockQuantity > 0) {
                    <button class="quick-add-btn"
                            (click)="$event.stopPropagation(); addToCart(product)"
                            [disabled]="addingToCart() === product.id">
                      @if (addingToCart() === product.id) {
                        <span class="spinner-border spinner-border-sm"></span>
                      } @else {
                        <i class="bi bi-bag-plus"></i>
                        <span>Add to Cart</span>
                      }
                    </button>
                  }
                </div>

                <div class="product-info">
                  <p class="product-category">{{ product.categoryName }}</p>
                  <h3 class="product-name" [routerLink]="['/shop/product', product.slug]">
                    {{ product.name }}
                  </h3>
                  <div class="product-price">
                    @if (product.compareAtPrice && product.compareAtPrice > product.price) {
                      <span class="original-price">₹{{ product.compareAtPrice | number:'1.2-2' }}</span>
                    }
                    <span class="current-price">₹{{ product.price | number:'1.2-2' }}</span>
                  </div>
                </div>
              </div>
            }
          </div>

          <!-- Pagination -->
          @if (filteredProducts().length > pageSize) {
            <div class="pagination-wrapper">
              <mat-paginator
                [length]="filteredProducts().length"
                [pageSize]="pageSize"
                [pageSizeOptions]="[12, 24, 36, 48]"
                [pageIndex]="currentPage - 1"
                (page)="onPageChange($event)"
                showFirstLastButtons>
              </mat-paginator>
            </div>
          }
        }
      </div>
    </div>

    <!-- Filter Panel Overlay -->
    @if (showFilterPanel()) {
      <div class="filter-overlay" (click)="toggleFilters()">
        <div class="filter-panel" (click)="$event.stopPropagation()" [@slideIn]>
          <div class="panel-header">
            <h2>Filters</h2>
            <button class="close-btn" (click)="toggleFilters()">
              <i class="bi bi-x-lg"></i>
            </button>
          </div>

          <div class="panel-content">
            <!-- Categories -->
            <div class="filter-group">
              <h3 class="filter-title">Categories</h3>
              <div class="filter-options">
                <label class="filter-option" [class.selected]="selectedCategoryId() === null">
                  <input type="radio"
                         name="category"
                         [checked]="selectedCategoryId() === null"
                         (change)="filterByCategory(null)">
                  <span class="option-text">All Categories</span>
                  <span class="option-count">{{ products().length }}</span>
                </label>
                @for (category of categories(); track category.id) {
                  <label class="filter-option" [class.selected]="selectedCategoryId() === category.id">
                    <input type="radio"
                           name="category"
                           [checked]="selectedCategoryId() === category.id"
                           (change)="filterByCategory(category.id)">
                    <span class="option-text">{{ category.name }}</span>
                    <span class="option-count">{{ getCategoryProductCount(category.id) }}</span>
                  </label>
                }
              </div>
            </div>

            <!-- Availability -->
            <div class="filter-group">
              <h3 class="filter-title">Availability</h3>
              <div class="filter-options">
                <label class="filter-checkbox">
                  <input type="checkbox"
                         [(ngModel)]="showInStockOnly"
                         (change)="applyFilters()">
                  <span class="checkbox-mark"></span>
                  <span class="option-text">In Stock Only</span>
                </label>
                <label class="filter-checkbox">
                  <input type="checkbox"
                         [(ngModel)]="showFeaturedOnly"
                         (change)="applyFilters()">
                  <span class="checkbox-mark"></span>
                  <span class="option-text">Featured Only</span>
                </label>
              </div>
            </div>
          </div>

          <div class="panel-footer">
            <button class="btn-clear" (click)="clearFilters()">Clear All</button>
            <button class="btn-apply" (click)="toggleFilters()">
              Show {{ filteredProducts().length }} Results
            </button>
          </div>
        </div>
      </div>
    }
  `,
  styles: [`
    .catalog-container {
      min-height: 100vh;
      background: var(--luxury-warm-white, #fefdfb);
    }

    /* ==========================================
       HEADER TOOLBAR
       ========================================== */
    .catalog-header {
      background: white;
      border-bottom: 1px solid var(--border-subtle, rgba(0, 0, 0, 0.06));
      padding: 1.5rem;
      position: sticky;
      top: 0;
      z-index: 100;
    }

    .header-content {
      max-width: 1600px;
      margin: 0 auto;
      display: flex;
      justify-content: space-between;
      align-items: center;
      gap: 1.5rem;
      flex-wrap: wrap;
    }

    .header-left {
      display: flex;
      flex-direction: column;
      gap: 0.25rem;
    }

    .page-title {
      font-family: 'Playfair Display', Georgia, serif;
      font-size: clamp(1.5rem, 4vw, 2rem);
      font-weight: 400;
      color: var(--text-primary, #111111);
      margin: 0;
      letter-spacing: -0.02em;
    }

    .results-count {
      font-size: 0.875rem;
      color: var(--text-muted, #8a8a8a);
      margin: 0;
      letter-spacing: 0.01em;
    }

    .header-actions {
      display: flex;
      align-items: center;
      gap: 1rem;
    }

    .sort-wrapper {
      display: flex;
      align-items: center;
      gap: 0.75rem;
    }

    .sort-label {
      font-size: 0.875rem;
      color: #6b7280;
      white-space: nowrap;
      display: none;
    }

    .sort-select {
      padding: 0.75rem 2.5rem 0.75rem 1.25rem;
      font-size: 0.8125rem;
      font-weight: 500;
      border: 1px solid var(--border-subtle, rgba(0, 0, 0, 0.08));
      border-radius: 0;
      background: white;
      color: var(--text-primary, #111111);
      cursor: pointer;
      transition: all 0.3s var(--transition-smooth);
      appearance: none;
      background-image: url("data:image/svg+xml,%3csvg xmlns='http://www.w3.org/2000/svg' fill='none' viewBox='0 0 20 20'%3e%3cpath stroke='%238a8a8a' stroke-linecap='round' stroke-linejoin='round' stroke-width='1.5' d='M6 8l4 4 4-4'/%3e%3c/svg%3e");
      background-position: right 0.75rem center;
      background-repeat: no-repeat;
      background-size: 1.25em 1.25em;
      letter-spacing: 0.02em;
    }

    .sort-select:hover {
      border-color: var(--luxury-gold, #c9a96e);
    }

    .sort-select:focus {
      outline: none;
      border-color: var(--luxury-gold, #c9a96e);
      box-shadow: none;
    }

    .filter-btn {
      display: flex;
      align-items: center;
      gap: 0.5rem;
      padding: 0.75rem 1.5rem;
      font-size: 0.75rem;
      font-weight: 600;
      text-transform: uppercase;
      letter-spacing: 0.1em;
      color: var(--text-primary, #111111);
      background: white;
      border: 1px solid var(--border-subtle, rgba(0, 0, 0, 0.08));
      border-radius: 0;
      cursor: pointer;
      transition: all 0.3s var(--transition-smooth);
    }

    .filter-btn:hover {
      border-color: var(--luxury-gold, #c9a96e);
      background: white;
    }

    .filter-btn.active {
      background: var(--luxury-dark, #0a0a0a);
      color: white;
      border-color: var(--luxury-dark, #0a0a0a);
    }

    .filter-btn i {
      font-size: 1rem;
    }

    .filter-count {
      display: flex;
      align-items: center;
      justify-content: center;
      min-width: 20px;
      height: 20px;
      padding: 0 6px;
      font-size: 0.6875rem;
      font-weight: 700;
      background: var(--luxury-gold, #c9a96e);
      color: white;
      border-radius: 10px;
    }

    .filter-btn.active .filter-count {
      background: var(--luxury-gold, #c9a96e);
      color: white;
    }

    /* Active Filters Tags */
    .active-filters {
      display: flex;
      align-items: center;
      gap: 0.75rem;
      margin-top: 1rem;
      flex-wrap: wrap;
      max-width: 1600px;
      margin-left: auto;
      margin-right: auto;
    }

    .filter-tag {
      display: flex;
      align-items: center;
      gap: 0.5rem;
      padding: 0.5rem 1rem;
      font-size: 0.75rem;
      font-weight: 500;
      letter-spacing: 0.02em;
      color: var(--text-primary, #111111);
      background: #f8f7f5;
      border: 1px solid var(--border-subtle, rgba(0, 0, 0, 0.06));
      border-radius: 0;
    }

    .filter-tag.search-tag {
      background: var(--luxury-dark, #0a0a0a);
      color: white;
      border-color: var(--luxury-dark, #0a0a0a);
    }

    .filter-tag.search-tag i {
      font-size: 0.6875rem;
    }

    .filter-tag.search-tag .tag-remove {
      color: rgba(255, 255, 255, 0.7);
    }

    .filter-tag.search-tag .tag-remove:hover {
      background: rgba(255, 255, 255, 0.2);
      color: white;
    }

    .tag-remove {
      display: flex;
      align-items: center;
      justify-content: center;
      width: 18px;
      height: 18px;
      padding: 0;
      background: none;
      border: none;
      border-radius: 50%;
      cursor: pointer;
      color: var(--text-muted, #8a8a8a);
      transition: all 0.2s var(--transition-smooth);
    }

    .tag-remove:hover {
      background: rgba(0, 0, 0, 0.08);
      color: var(--text-primary, #111111);
    }

    .clear-all-btn {
      font-size: 0.6875rem;
      font-weight: 600;
      text-transform: uppercase;
      letter-spacing: 0.1em;
      color: var(--luxury-gold, #c9a96e);
      background: none;
      border: none;
      cursor: pointer;
      transition: color 0.2s var(--transition-smooth);
      padding-bottom: 2px;
      border-bottom: 1px solid transparent;
    }

    .clear-all-btn:hover {
      color: var(--text-primary, #111111);
      border-bottom-color: var(--text-primary, #111111);
    }

    /* ==========================================
       LUXURY THEME VARIABLES
       ========================================== */
    :host {
      --luxury-gold: #c9a96e;
      --luxury-gold-light: #d4bc8e;
      --luxury-dark: #0a0a0a;
      --luxury-charcoal: #1a1a1a;
      --luxury-cream: #faf8f5;
      --luxury-warm-white: #fefdfb;
      --text-primary: #111111;
      --text-secondary: #5a5a5a;
      --text-muted: #8a8a8a;
      --border-subtle: rgba(0, 0, 0, 0.06);
      --shadow-soft: 0 4px 20px rgba(0, 0, 0, 0.06);
      --shadow-medium: 0 8px 40px rgba(0, 0, 0, 0.1);
      --shadow-luxury: 0 20px 60px rgba(0, 0, 0, 0.15);
      --transition-smooth: cubic-bezier(0.4, 0, 0.2, 1);
    }

    /* ==========================================
       PRODUCTS SECTION
       ========================================== */
    .products-section {
      max-width: 1600px;
      margin: 0 auto;
      padding: 2rem 1.5rem 4rem;
      background: var(--luxury-warm-white);
    }

    .products-grid {
      display: grid;
      grid-template-columns: repeat(4, 1fr);
      gap: 2rem;
    }

    /* Premium Product Card */
    .product-card {
      display: flex;
      flex-direction: column;
      background: white;
      border: 1px solid rgba(0, 0, 0, 0.04);
      border-radius: 16px;
      padding: 1rem;
      transition: all 0.5s var(--transition-smooth);
      box-shadow: var(--shadow-soft);
      position: relative;
      animation: fadeInUp 0.6s var(--transition-smooth) both;
    }

    .product-card::before {
      content: '';
      position: absolute;
      inset: 0;
      border-radius: 16px;
      border: 1px solid transparent;
      background: linear-gradient(135deg, var(--luxury-gold), transparent) border-box;
      -webkit-mask: linear-gradient(#fff 0 0) padding-box, linear-gradient(#fff 0 0);
      mask: linear-gradient(#fff 0 0) padding-box, linear-gradient(#fff 0 0);
      -webkit-mask-composite: xor;
      mask-composite: exclude;
      opacity: 0;
      transition: opacity 0.5s var(--transition-smooth);
      pointer-events: none;
    }

    @keyframes fadeInUp {
      from {
        opacity: 0;
        transform: translateY(20px);
      }
      to {
        opacity: 1;
        transform: translateY(0);
      }
    }

    .product-card:hover {
      border-color: transparent;
      box-shadow: var(--shadow-luxury);
      transform: translateY(-8px);
    }

    .product-card:hover::before {
      opacity: 1;
    }

    .product-image-container {
      position: relative;
      aspect-ratio: 3 / 4;
      overflow: hidden;
      cursor: pointer;
      background: linear-gradient(180deg, #f8f7f5 0%, #f0efed 100%);
      border-radius: 12px;
    }

    .product-image {
      width: 100%;
      height: 100%;
      object-fit: cover;
      transition: transform 0.8s var(--transition-smooth);
    }

    .product-image-hover {
      position: absolute;
      inset: 0;
      width: 100%;
      height: 100%;
      object-fit: cover;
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
      background: linear-gradient(180deg, #faf9f7 0%, #f0efed 100%);
      color: #c5c5c5;
      font-size: 3.5rem;
      border-radius: 12px;
    }

    .badge-featured {
      position: absolute;
      top: 1rem;
      left: 1rem;
      background: var(--luxury-dark);
      color: white;
      padding: 0.5rem 1rem;
      font-size: 0.625rem;
      font-weight: 600;
      text-transform: uppercase;
      letter-spacing: 0.1em;
      border-radius: 2px;
      z-index: 2;
    }

    .badge-featured i {
      display: none;
    }

    .badge-featured::before {
      content: 'Featured';
    }

    .out-of-stock-overlay {
      position: absolute;
      inset: 0;
      background: rgba(0, 0, 0, 0.5);
      display: flex;
      align-items: center;
      justify-content: center;
      border-radius: 12px;
      z-index: 3;
    }

    .out-of-stock-overlay span {
      background: rgba(0, 0, 0, 0.85);
      color: white;
      padding: 0.625rem 1.25rem;
      border-radius: 4px;
      font-size: 0.6875rem;
      font-weight: 600;
      text-transform: uppercase;
      letter-spacing: 0.15em;
    }

    .quick-add-btn {
      position: absolute;
      bottom: 1rem;
      left: 1rem;
      right: 1rem;
      display: flex;
      align-items: center;
      justify-content: center;
      gap: 0.5rem;
      padding: 1rem;
      background: white;
      border: none;
      border-radius: 8px;
      font-size: 0.6875rem;
      font-weight: 600;
      text-transform: uppercase;
      letter-spacing: 0.15em;
      color: var(--text-primary);
      cursor: pointer;
      opacity: 0;
      transform: translateY(15px);
      transition: all 0.4s var(--transition-smooth);
      box-shadow: 0 8px 30px rgba(0, 0, 0, 0.15);
      z-index: 2;
    }

    .product-card:hover .quick-add-btn {
      opacity: 1;
      transform: translateY(0);
    }

    .quick-add-btn:hover:not(:disabled) {
      background: var(--luxury-dark);
      color: white;
    }

    .quick-add-btn:disabled {
      opacity: 0.7;
      cursor: not-allowed;
    }

    .product-info {
      display: flex;
      flex-direction: column;
      gap: 0.5rem;
      padding: 0.75rem 0.5rem 0.5rem;
    }

    .product-category {
      font-size: 0.6875rem;
      color: var(--luxury-gold);
      text-transform: uppercase;
      letter-spacing: 0.15em;
      margin: 0;
      font-weight: 500;
    }

    .product-name {
      font-size: 1rem;
      font-weight: 500;
      color: var(--text-primary);
      margin: 0;
      cursor: pointer;
      transition: color 0.3s var(--transition-smooth);
      display: -webkit-box;
      -webkit-line-clamp: 2;
      -webkit-box-orient: vertical;
      overflow: hidden;
      line-height: 1.5;
      letter-spacing: 0.01em;
    }

    .product-name:hover {
      color: var(--luxury-gold);
    }

    .product-price {
      display: flex;
      align-items: center;
      gap: 0.75rem;
      margin-top: 0.25rem;
    }

    .current-price {
      font-size: 1rem;
      font-weight: 600;
      color: var(--text-secondary);
      letter-spacing: 0.02em;
    }

    .original-price {
      font-size: 0.8125rem;
      color: var(--text-muted);
      text-decoration: line-through;
    }

    /* Empty State */
    .empty-state {
      text-align: center;
      padding: 8rem 2rem;
      background: white;
      border-radius: 16px;
      border: 1px solid var(--border-subtle);
      box-shadow: var(--shadow-soft);
    }

    .empty-icon {
      width: 100px;
      height: 100px;
      margin: 0 auto 2rem;
      display: flex;
      align-items: center;
      justify-content: center;
      background: linear-gradient(135deg, #faf9f7 0%, #f0efed 100%);
      border-radius: 50%;
      border: 1px solid var(--border-subtle);
    }

    .empty-icon i {
      font-size: 2.5rem;
      color: var(--text-muted);
    }

    .empty-state h3 {
      font-family: 'Playfair Display', Georgia, serif;
      font-size: 1.75rem;
      font-weight: 400;
      color: var(--text-primary);
      margin: 0 0 0.75rem 0;
      letter-spacing: -0.01em;
    }

    .empty-state p {
      font-size: 1rem;
      color: var(--text-muted);
      margin: 0 0 2rem 0;
      line-height: 1.6;
    }

    .reset-btn {
      display: inline-flex;
      align-items: center;
      padding: 1rem 2rem;
      font-size: 0.75rem;
      font-weight: 600;
      text-transform: uppercase;
      letter-spacing: 0.15em;
      color: white;
      background: var(--luxury-dark);
      border: none;
      border-radius: 0;
      cursor: pointer;
      transition: all 0.4s var(--transition-smooth);
    }

    .reset-btn:hover {
      background: var(--luxury-gold);
      transform: translateY(-2px);
      box-shadow: 0 10px 30px rgba(0, 0, 0, 0.15);
    }

    /* Skeleton Loading */
    .skeleton-card {
      display: flex;
      flex-direction: column;
      background: white;
      border: 1px solid rgba(0, 0, 0, 0.04);
      border-radius: 16px;
      padding: 1rem;
      box-shadow: var(--shadow-soft);
    }

    .skeleton-content {
      padding: 0.75rem 0.5rem 0.5rem;
    }

    .skeleton {
      background: linear-gradient(90deg, #f5f4f2 25%, #ebe9e6 50%, #f5f4f2 75%);
      background-size: 200% 100%;
      animation: shimmer 2s infinite;
      border-radius: 6px;
    }

    .skeleton-img {
      width: 100%;
      aspect-ratio: 3 / 4;
      border-radius: 12px;
    }

    .skeleton-text {
      height: 18px;
      margin-bottom: 0.75rem;
    }

    .skeleton-text.short {
      width: 50%;
    }

    .skeleton-price {
      height: 16px;
      width: 35%;
    }

    @keyframes shimmer {
      0% { background-position: 200% 0; }
      100% { background-position: -200% 0; }
    }

    /* Pagination */
    .pagination-wrapper {
      margin-top: 3rem;
      display: flex;
      justify-content: center;
    }

    ::ng-deep .mat-mdc-paginator {
      background: white !important;
      border-radius: 12px;
      box-shadow: 0 1px 3px rgba(0, 0, 0, 0.08);
    }

    /* ==========================================
       FILTER PANEL
       ========================================== */
    .filter-overlay {
      position: fixed;
      inset: 0;
      background: rgba(0, 0, 0, 0.5);
      z-index: 1000;
      animation: fadeIn 0.3s ease;
    }

    @keyframes fadeIn {
      from { opacity: 0; }
      to { opacity: 1; }
    }

    .filter-panel {
      position: fixed;
      top: 0;
      right: 0;
      width: min(400px, 100vw);
      height: 100vh;
      background: white;
      display: flex;
      flex-direction: column;
      animation: slideIn 0.3s ease;
      box-shadow: -4px 0 30px rgba(0, 0, 0, 0.1);
    }

    @keyframes slideIn {
      from { transform: translateX(100%); }
      to { transform: translateX(0); }
    }

    .panel-header {
      display: flex;
      justify-content: space-between;
      align-items: center;
      padding: 1.5rem;
      border-bottom: 1px solid #e5e7eb;
    }

    .panel-header h2 {
      font-family: 'Playfair Display', Georgia, serif;
      font-size: 1.375rem;
      font-weight: 400;
      color: var(--text-primary, #111111);
      margin: 0;
      letter-spacing: -0.01em;
    }

    .close-btn {
      display: flex;
      align-items: center;
      justify-content: center;
      width: 40px;
      height: 40px;
      background: #f8f7f5;
      border: 1px solid var(--border-subtle, rgba(0, 0, 0, 0.06));
      border-radius: 0;
      color: var(--text-secondary, #5a5a5a);
      cursor: pointer;
      transition: all 0.2s var(--transition-smooth);
    }

    .close-btn:hover {
      background: var(--luxury-dark, #0a0a0a);
      border-color: var(--luxury-dark, #0a0a0a);
      color: white;
    }

    .panel-content {
      flex: 1;
      overflow-y: auto;
      padding: 1.5rem;
    }

    .filter-group {
      margin-bottom: 2rem;
    }

    .filter-title {
      font-size: 0.6875rem;
      font-weight: 600;
      color: var(--luxury-gold, #c9a96e);
      text-transform: uppercase;
      letter-spacing: 0.2em;
      margin: 0 0 1rem 0;
    }

    .filter-options {
      display: flex;
      flex-direction: column;
      gap: 0.5rem;
    }

    .filter-option {
      display: flex;
      align-items: center;
      gap: 0.75rem;
      padding: 1rem 1.25rem;
      background: #faf9f7;
      border: 1px solid var(--border-subtle, rgba(0, 0, 0, 0.04));
      border-radius: 0;
      cursor: pointer;
      transition: all 0.3s var(--transition-smooth);
    }

    .filter-option:hover {
      background: #f5f4f2;
      border-color: var(--luxury-gold, #c9a96e);
    }

    .filter-option.selected {
      background: var(--luxury-dark, #0a0a0a);
      color: white;
      border-color: var(--luxury-dark, #0a0a0a);
    }

    .filter-option input {
      display: none;
    }

    .option-text {
      flex: 1;
      font-size: 0.875rem;
      font-weight: 500;
      letter-spacing: 0.01em;
    }

    .option-count {
      font-size: 0.75rem;
      color: var(--text-muted, #8a8a8a);
    }

    .filter-option.selected .option-count {
      color: rgba(255, 255, 255, 0.6);
    }

    .filter-checkbox {
      display: flex;
      align-items: center;
      gap: 0.75rem;
      padding: 1rem 1.25rem;
      background: #faf9f7;
      border: 1px solid var(--border-subtle, rgba(0, 0, 0, 0.04));
      border-radius: 0;
      cursor: pointer;
      transition: all 0.3s var(--transition-smooth);
    }

    .filter-checkbox:hover {
      background: #f5f4f2;
      border-color: var(--luxury-gold, #c9a96e);
    }

    .filter-checkbox input {
      display: none;
    }

    .checkbox-mark {
      width: 18px;
      height: 18px;
      border: 1.5px solid var(--text-muted, #8a8a8a);
      border-radius: 0;
      position: relative;
      transition: all 0.2s var(--transition-smooth);
    }

    .filter-checkbox input:checked ~ .checkbox-mark {
      background: var(--luxury-dark, #0a0a0a);
      border-color: var(--luxury-dark, #0a0a0a);
    }

    .filter-checkbox input:checked ~ .checkbox-mark::after {
      content: '';
      position: absolute;
      left: 5px;
      top: 1px;
      width: 5px;
      height: 10px;
      border: solid white;
      border-width: 0 2px 2px 0;
      transform: rotate(45deg);
    }

    .panel-footer {
      display: flex;
      gap: 1rem;
      padding: 1.5rem;
      border-top: 1px solid var(--border-subtle, rgba(0, 0, 0, 0.06));
    }

    .btn-clear {
      flex: 1;
      padding: 1rem 1.5rem;
      font-size: 0.75rem;
      font-weight: 600;
      text-transform: uppercase;
      letter-spacing: 0.1em;
      color: var(--text-primary, #111111);
      background: white;
      border: 1px solid var(--border-subtle, rgba(0, 0, 0, 0.08));
      border-radius: 0;
      cursor: pointer;
      transition: all 0.3s var(--transition-smooth);
    }

    .btn-clear:hover {
      border-color: var(--luxury-gold, #c9a96e);
    }

    .btn-apply {
      flex: 2;
      padding: 1rem 1.5rem;
      font-size: 0.75rem;
      font-weight: 600;
      text-transform: uppercase;
      letter-spacing: 0.15em;
      color: white;
      background: var(--luxury-dark, #0a0a0a);
      border: none;
      border-radius: 0;
      cursor: pointer;
      transition: all 0.3s var(--transition-smooth);
    }

    .btn-apply:hover {
      background: var(--luxury-gold, #c9a96e);
    }

    /* ==========================================
       RESPONSIVE
       ========================================== */
    @media (min-width: 768px) {
      .sort-label {
        display: block;
      }
    }

    /* Large Desktop */
    @media (min-width: 1400px) {
      .products-grid {
        gap: 2.5rem;
      }
    }

    @media (max-width: 1400px) {
      .products-grid {
        grid-template-columns: repeat(4, 1fr);
        gap: 1.5rem;
      }
    }

    @media (max-width: 1200px) {
      .products-grid {
        grid-template-columns: repeat(3, 1fr);
        gap: 1.5rem;
      }
    }

    @media (max-width: 900px) {
      .products-grid {
        grid-template-columns: repeat(2, 1fr);
        gap: 1.25rem;
      }

      .header-content {
        flex-direction: column;
        align-items: stretch;
      }

      .header-actions {
        justify-content: space-between;
      }
    }

    /* Tablet Portrait */
    @media (max-width: 767px) {
      .products-grid {
        gap: 1rem;
      }

      .product-card {
        padding: 0.75rem;
        border-radius: 12px;
      }

      .product-image-container {
        border-radius: 8px;
      }

      .badge-featured {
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
        padding: 0.5rem 0.25rem 0.375rem;
      }

      .product-category {
        font-size: 0.625rem;
      }

      .product-name {
        font-size: 0.9375rem;
      }

      .current-price {
        font-size: 0.9375rem;
      }

      .original-price {
        font-size: 0.75rem;
      }
    }

    @media (max-width: 640px) {
      .catalog-header {
        padding: 1rem;
      }

      .page-title {
        font-size: 1.5rem;
      }

      .products-section {
        padding: 1.5rem 1rem 3rem;
      }

      .products-grid {
        gap: 0.875rem;
      }

      .filter-btn span {
        display: none;
      }

      .filter-btn {
        padding: 0.625rem;
      }

      .filter-panel {
        width: 100vw;
      }
    }

    /* Small Mobile */
    @media (max-width: 479px) {
      .products-grid {
        grid-template-columns: repeat(2, 1fr);
        gap: 0.75rem;
      }

      .product-card {
        padding: 0.5rem;
        gap: 0.5rem;
      }

      .product-info {
        padding: 0.375rem 0.125rem 0.25rem;
        gap: 0.25rem;
      }

      .product-category {
        font-size: 0.5625rem;
      }

      .product-name {
        font-size: 0.8125rem;
        line-height: 1.4;
      }

      .current-price {
        font-size: 0.8125rem;
      }

      .quick-add-btn {
        padding: 0.75rem;
        font-size: 0.5625rem;
        bottom: 0.5rem;
        left: 0.5rem;
        right: 0.5rem;
      }

      .badge-featured {
        top: 0.5rem;
        left: 0.5rem;
        padding: 0.25rem 0.5rem;
        font-size: 0.5rem;
      }
    }

    /* Extra Small Mobile */
    @media (max-width: 359px) {
      .products-grid {
        grid-template-columns: 1fr;
        gap: 1rem;
      }

      .product-card {
        max-width: 100%;
        padding: 0.75rem;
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

      .product-card:hover::before {
        opacity: 0;
      }
    }

    /* Reduced Motion */
    @media (prefers-reduced-motion: reduce) {
      .product-card,
      .product-image,
      .quick-add-btn {
        transition-duration: 0.01ms !important;
        animation-duration: 0.01ms !important;
      }
    }
  `]
})
export class ProductCatalogComponent implements OnInit {
  private productService = inject(ProductService);
  private categoryService = inject(CategoryService);
  private cartService = inject(CartService);
  private authService = inject(AuthService);
  private dialog = inject(MatDialog);
  private route = inject(ActivatedRoute);
  private router = inject(Router);
  private snackBar = inject(MatSnackBar);

  loading = signal(true);
  products = signal<ProductDto[]>([]);
  categories = signal<CategoryDto[]>([]);
  filteredProducts = signal<ProductDto[]>([]);

  selectedCategoryId = signal<string | null>(null);
  searchTerm = signal<string>('');
  showInStockOnly = false;
  showFeaturedOnly = false;
  sortBy: 'featured' | 'newest' | 'price-low' | 'price-high' | 'name' = 'featured';

  showFilterPanel = signal(false);
  addingToCart = signal<string | null>(null);
  buyingNow = signal<string | null>(null);

  // Pagination
  currentPage = 1;
  pageSize = 12;

  paginatedProducts = computed(() => {
    const startIndex = (this.currentPage - 1) * this.pageSize;
    const endIndex = startIndex + this.pageSize;
    return this.filteredProducts().slice(startIndex, endIndex);
  });

  ngOnInit(): void {
    this.loadCategories();

    // Subscribe to query params for search functionality
    this.route.queryParams.subscribe(params => {
      const search = params['search'] || '';
      this.searchTerm.set(search);
      // If products are already loaded, apply filters
      if (this.products().length > 0) {
        this.applyFilters();
      }
    });

    this.loadProducts();
  }

  loadCategories(): void {
    this.categoryService.getAll().subscribe({
      next: (response) => {
        if (response.success && response.data) {
          this.categories.set(response.data.filter(c => c.isActive));
        }
      },
      error: (error) => {
        console.error('Error loading categories:', error);
      }
    });
  }

  loadProducts(): void {
    this.loading.set(true);
    this.productService.getAll().subscribe({
      next: (response) => {
        if (response.success && response.data) {
          const activeProducts = response.data.products.filter((p: ProductDto) => p.isActive);
          this.products.set(activeProducts);
          this.applyFilters();
        }
        this.loading.set(false);
      },
      error: (error) => {
        this.loading.set(false);
        this.snackBar.open('Failed to load products', 'Close', {
          duration: 3000,
          horizontalPosition: 'end',
          verticalPosition: 'top'
        });
      }
    });
  }

  applyFilters(): void {
    let filtered = this.products();

    // Search filter
    if (this.searchTerm()) {
      const term = this.searchTerm().toLowerCase();
      filtered = filtered.filter(p =>
        p.name.toLowerCase().includes(term) ||
        p.description?.toLowerCase().includes(term) ||
        p.categoryName?.toLowerCase().includes(term)
      );
    }

    if (this.selectedCategoryId()) {
      filtered = filtered.filter(p => p.categoryId === this.selectedCategoryId());
    }

    if (this.showInStockOnly) {
      filtered = filtered.filter(p => p.stockQuantity > 0);
    }

    if (this.showFeaturedOnly) {
      filtered = filtered.filter(p => p.isFeatured);
    }

    filtered = this.sortProducts(filtered);

    this.filteredProducts.set(filtered);
    this.currentPage = 1;
  }

  sortProducts(products: ProductDto[]): ProductDto[] {
    return [...products].sort((a, b) => {
      switch (this.sortBy) {
        case 'featured':
          return (b.isFeatured ? 1 : 0) - (a.isFeatured ? 1 : 0);
        case 'newest':
          return new Date(b.createdAt || '').getTime() - new Date(a.createdAt || '').getTime();
        case 'price-low':
          return a.price - b.price;
        case 'price-high':
          return b.price - a.price;
        case 'name':
          return a.name.localeCompare(b.name);
        default:
          return 0;
      }
    });
  }

  filterByCategory(categoryId: string | null): void {
    this.selectedCategoryId.set(categoryId);
    this.applyFilters();
  }

  clearFilters(): void {
    this.selectedCategoryId.set(null);
    this.showInStockOnly = false;
    this.showFeaturedOnly = false;
    this.sortBy = 'featured';
    // Clear search term and update URL
    if (this.searchTerm()) {
      this.searchTerm.set('');
      this.router.navigate(['/shop/products'], { queryParams: {} });
    }
    this.applyFilters();
  }

  clearSearchFilter(): void {
    this.searchTerm.set('');
    this.router.navigate(['/shop/products'], { queryParams: {} });
    this.applyFilters();
  }

  hasActiveFilters(): boolean {
    return this.selectedCategoryId() !== null || this.showInStockOnly || this.showFeaturedOnly || !!this.searchTerm();
  }

  getActiveFilterCount(): number {
    let count = 0;
    if (this.searchTerm()) count++;
    if (this.selectedCategoryId()) count++;
    if (this.showInStockOnly) count++;
    if (this.showFeaturedOnly) count++;
    return count;
  }

  getCategoryProductCount(categoryId: string): number {
    return this.products().filter(p => p.categoryId === categoryId).length;
  }

  getSelectedCategoryName(): string {
    const category = this.categories().find(c => c.id === this.selectedCategoryId());
    return category?.name || 'Products';
  }

  toggleFilters(): void {
    this.showFilterPanel.update(v => {
      const newValue = !v;
      document.body.style.overflow = newValue ? 'hidden' : '';
      return newValue;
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

  private showQuickSignupModal(product: ProductDto, isBuyNow: boolean = false): void {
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
        if (isBuyNow) {
          setTimeout(() => this.proceedBuyNow(product), 500);
        } else {
          setTimeout(() => this.proceedAddToCart(product), 500);
        }
      } else if (result?.redirectToLogin) {
        const returnUrl = isBuyNow
          ? `/shop/product/${product.slug}?buyNow=true`
          : this.router.url;
        this.router.navigate(['/auth/login'], {
          queryParams: { returnUrl }
        });
      }
    });
  }

  buyNow(product: ProductDto): void {
    // Allow both authenticated users and guests to buy now
    this.proceedBuyNow(product);
  }

  private proceedBuyNow(product: ProductDto): void {
    this.buyingNow.set(product.id);
    this.cartService.addToCart(product.id, 1).subscribe({
      next: (success) => {
        this.buyingNow.set(null);
        if (success) {
          // Navigate to checkout options for guests, or directly to checkout for authenticated users
          if (this.authService.isAuthenticated()) {
            this.router.navigate(['/shop/checkout']);
          } else {
            this.router.navigate(['/shop/checkout-options']);
          }
        }
      },
      error: () => {
        this.buyingNow.set(null);
        this.snackBar.open('Failed to process. Please try again.', 'Close', {
          duration: 3000,
          horizontalPosition: 'end',
          verticalPosition: 'top'
        });
      }
    });
  }

  onPageChange(event: PageEvent): void {
    this.pageSize = event.pageSize;
    this.currentPage = event.pageIndex + 1;
    window.scrollTo({ top: 0, behavior: 'smooth' });
  }
}
