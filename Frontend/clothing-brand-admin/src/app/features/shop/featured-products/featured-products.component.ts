import { Component, OnInit, inject, signal, computed } from '@angular/core';
import { CommonModule } from '@angular/common';
import { RouterModule, Router } from '@angular/router';
import { FormsModule } from '@angular/forms';
import { MatSnackBar, MatSnackBarModule } from '@angular/material/snack-bar';
import { MatPaginatorModule, PageEvent } from '@angular/material/paginator';
import { MatDialog, MatDialogModule } from '@angular/material/dialog';
import { ProductService, CategoryService, CartService, AuthService } from '../../../core/services';
import { ProductDto, CategoryDto } from '../../../core/models';
import { QuickSignupModalComponent } from '../../../shared/components/quick-signup-modal/quick-signup-modal.component';

@Component({
  selector: 'app-featured-products',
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
    <div class="featured-container">
      <!-- Hero Section -->
      <section class="hero-section">
        <div class="hero-content">
          <div class="hero-badge">
            <i class="bi bi-star-fill"></i>
            <span>Curated Collection</span>
          </div>
          <h1 class="hero-title">Featured Products</h1>
          <p class="hero-subtitle">
            Discover our handpicked selection of premium items, chosen for their exceptional quality,
            style, and value. These are the products our customers love most.
          </p>
          <div class="hero-stats">
            <div class="stat-item">
              <span class="stat-number">{{ featuredProducts().length }}</span>
              <span class="stat-label">Featured Items</span>
            </div>
            <div class="stat-divider"></div>
            <div class="stat-item">
              <span class="stat-number">{{ getCategoriesCount() }}</span>
              <span class="stat-label">Categories</span>
            </div>
            <div class="stat-divider"></div>
            <div class="stat-item">
              <span class="stat-number">{{ getInStockCount() }}</span>
              <span class="stat-label">In Stock</span>
            </div>
          </div>
        </div>
        <div class="hero-decoration">
          <div class="decoration-circle circle-1"></div>
          <div class="decoration-circle circle-2"></div>
          <div class="decoration-circle circle-3"></div>
        </div>
      </section>

      <!-- Breadcrumb -->
      <nav aria-label="breadcrumb" class="breadcrumb-nav">
        <div class="breadcrumb-container">
          <ol class="breadcrumb-modern">
            <li class="breadcrumb-item-modern">
              <a [routerLink]="['/shop']" class="breadcrumb-link">
                <i class="bi bi-house-door"></i>
                <span>Home</span>
              </a>
            </li>
            <li class="breadcrumb-separator">
              <i class="bi bi-chevron-right"></i>
            </li>
            <li class="breadcrumb-item-modern">
              <a [routerLink]="['/shop/products']" class="breadcrumb-link">
                <span>Shop</span>
              </a>
            </li>
            <li class="breadcrumb-separator">
              <i class="bi bi-chevron-right"></i>
            </li>
            <li class="breadcrumb-item-modern active">
              <span class="breadcrumb-current">Featured</span>
            </li>
          </ol>
          <div class="breadcrumb-decoration"></div>
        </div>
      </nav>

      <!-- Main Content -->
      <div class="main-content">
        <!-- Toolbar -->
        <div class="toolbar">
          <div class="toolbar-left">
            <h2 class="section-title">
              <i class="bi bi-stars me-2"></i>
              @if (selectedCategoryId()) {
                {{ getSelectedCategoryName() }}
              } @else {
                All Featured Products
              }
            </h2>
            <p class="results-count">
              Showing {{ paginatedProducts().length }} of {{ filteredProducts().length }} products
            </p>
          </div>

          <div class="toolbar-right">
            <!-- Category Filter -->
            <div class="filter-dropdown">
              <label class="filter-label">Category</label>
              <select class="form-select"
                      [(ngModel)]="selectedCategory"
                      (change)="filterByCategory(selectedCategory)">
                <option [ngValue]="null">All Categories</option>
                @for (category of availableCategories(); track category.id) {
                  <option [ngValue]="category.id">{{ category.name }}</option>
                }
              </select>
            </div>

            <!-- Sort Dropdown -->
            <div class="filter-dropdown">
              <label class="filter-label">Sort By</label>
              <select class="form-select"
                      [(ngModel)]="sortBy"
                      (change)="applyFilters()">
                <option value="default">Default</option>
                <option value="newest">Newest First</option>
                <option value="price-low">Price: Low to High</option>
                <option value="price-high">Price: High to Low</option>
                <option value="name">Name: A to Z</option>
              </select>
            </div>

            <!-- View Toggle -->
            <div class="view-toggle">
              <button class="view-btn"
                      [class.active]="viewMode === 'grid'"
                      (click)="viewMode = 'grid'"
                      title="Grid View">
                <i class="bi bi-grid-3x3-gap-fill"></i>
              </button>
              <button class="view-btn"
                      [class.active]="viewMode === 'large'"
                      (click)="viewMode = 'large'"
                      title="Large View">
                <i class="bi bi-grid-fill"></i>
              </button>
            </div>
          </div>
        </div>

        <!-- Mobile Filters -->
        <div class="mobile-toolbar">
          <button class="btn btn-outline-primary mobile-filter-btn" (click)="toggleMobileFilters()">
            <i class="bi bi-funnel me-2"></i>Filters & Sort
          </button>
        </div>

        <!-- Loading State -->
        @if (loading()) {
          <div class="products-grid" [class.large-grid]="viewMode === 'large'">
            @for (item of [1,2,3,4,5,6,7,8]; track item) {
              <div class="product-card skeleton-card">
                <div class="skeleton skeleton-img"></div>
                <div class="skeleton-content">
                  <div class="skeleton skeleton-badge"></div>
                  <div class="skeleton skeleton-text"></div>
                  <div class="skeleton skeleton-text short"></div>
                  <div class="skeleton skeleton-price"></div>
                  <div class="skeleton skeleton-button"></div>
                </div>
              </div>
            }
          </div>
        } @else {
          <!-- Empty State -->
          @if (paginatedProducts().length === 0) {
            <div class="empty-state">
              <div class="empty-icon">
                <i class="bi bi-star"></i>
              </div>
              <h3>No Featured Products Found</h3>
              <p>We're currently updating our featured collection. Check back soon for new arrivals!</p>
              <a [routerLink]="['/shop/products']" class="btn btn-primary">
                <i class="bi bi-shop me-2"></i>Browse All Products
              </a>
            </div>
          } @else {
            <!-- Products Grid -->
            <div class="products-grid" [class.large-grid]="viewMode === 'large'">
              @for (product of paginatedProducts(); track product.id; let i = $index) {
                <div class="product-card" [style.animation-delay]="(i * 50) + 'ms'">
                  <!-- Product Image -->
                  <div class="product-image-container"
                       [routerLink]="['/shop/product', product.slug]">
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

                    <!-- Featured Badge -->
                    <div class="featured-badge">
                      <i class="bi bi-star-fill"></i>
                      <span>Featured</span>
                    </div>

                    <!-- Quick Actions -->
                    <div class="quick-actions">
                      <button class="quick-action-btn"
                              title="Quick View"
                              (click)="$event.stopPropagation(); quickView(product)">
                        <i class="bi bi-eye"></i>
                      </button>
                      <button class="quick-action-btn"
                              title="Add to Wishlist"
                              (click)="$event.stopPropagation()">
                        <i class="bi bi-heart"></i>
                      </button>
                    </div>

                    <!-- Out of Stock Overlay -->
                    @if (product.stockQuantity === 0) {
                      <div class="out-of-stock-overlay">
                        <span>Out of Stock</span>
                      </div>
                    }

                    <!-- Discount Badge -->
                    @if (product.compareAtPrice && product.compareAtPrice > product.price) {
                      <div class="discount-badge">
                        -{{ getDiscountPercentage(product) }}%
                      </div>
                    }
                  </div>

                  <!-- Product Info -->
                  <div class="product-info">
                    <div class="product-category">{{ product.categoryName }}</div>
                    <h3 class="product-name" [routerLink]="['/shop/product', product.slug]">
                      {{ product.name }}
                    </h3>

                    @if (product.shortDescription) {
                      <p class="product-description">{{ product.shortDescription }}</p>
                    }

                    <!-- Price -->
                    <div class="product-price">
                      @if (product.compareAtPrice && product.compareAtPrice > product.price) {
                        <span class="original-price">₹{{ product.compareAtPrice | number:'1.2-2' }}</span>
                      }
                      <span class="current-price">₹{{ product.price | number:'1.2-2' }}</span>
                    </div>

                    <!-- Stock Status -->
                    <div class="stock-status" [class.in-stock]="product.stockQuantity > 0"
                                              [class.low-stock]="product.stockQuantity > 0 && product.stockQuantity <= 5">
                      @if (product.stockQuantity === 0) {
                        <i class="bi bi-x-circle"></i> Out of Stock
                      } @else if (product.stockQuantity <= 5) {
                        <i class="bi bi-exclamation-circle"></i> Only {{ product.stockQuantity }} left
                      } @else {
                        <i class="bi bi-check-circle"></i> In Stock
                      }
                    </div>

                    <!-- Action Buttons -->
                    @if (product.stockQuantity > 0) {
                      <div class="product-actions">
                        <button class="btn btn-outline-primary add-to-cart-btn"
                                (click)="addToCart(product)"
                                [disabled]="addingToCart() === product.id"
                                title="Add to Cart">
                          @if (addingToCart() === product.id) {
                            <span class="spinner-border spinner-border-sm"></span>
                          } @else {
                            <i class="bi bi-cart-plus"></i>
                          }
                        </button>
                        <button class="btn btn-primary buy-now-btn flex-grow-1"
                                (click)="buyNow(product)"
                                [disabled]="buyingNow() === product.id">
                          @if (buyingNow() === product.id) {
                            <span class="spinner-border spinner-border-sm me-2"></span>
                            Processing...
                          } @else {
                            <i class="bi bi-lightning-fill me-1"></i>Buy Now
                          }
                        </button>
                      </div>
                    } @else {
                      <button class="btn btn-outline-secondary add-to-cart-btn w-100" disabled>
                        <i class="bi bi-bell me-2"></i>Notify When Available
                      </button>
                    }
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
                  [pageSizeOptions]="[8, 16, 24, 32]"
                  [pageIndex]="currentPage - 1"
                  (page)="onPageChange($event)"
                  showFirstLastButtons>
                </mat-paginator>
              </div>
            }
          }
        }
      </div>

      <!-- Why Featured Section -->
      @if (!loading() && paginatedProducts().length > 0) {
        <section class="why-featured-section">
          <h2 class="section-heading">Why Shop Featured?</h2>
          <div class="features-grid">
            <div class="feature-card">
              <div class="feature-icon">
                <i class="bi bi-award"></i>
              </div>
              <h4>Premium Quality</h4>
              <p>Each item is carefully selected for exceptional craftsmanship and materials</p>
            </div>
            <div class="feature-card">
              <div class="feature-icon">
                <i class="bi bi-heart"></i>
              </div>
              <h4>Customer Favorites</h4>
              <p>These products have earned the highest ratings from our customers</p>
            </div>
            <div class="feature-card">
              <div class="feature-icon">
                <i class="bi bi-shield-check"></i>
              </div>
              <h4>Quality Guaranteed</h4>
              <p>All featured items come with our extended quality guarantee</p>
            </div>
            <div class="feature-card">
              <div class="feature-icon">
                <i class="bi bi-truck"></i>
              </div>
              <h4>Priority Shipping</h4>
              <p>Featured products ship faster with priority handling</p>
            </div>
          </div>
        </section>
      }
    </div>

    <!-- Mobile Filters Modal -->
    @if (showMobileFilters()) {
      <div class="mobile-filters-overlay" (click)="toggleMobileFilters()">
        <div class="mobile-filters-panel" (click)="$event.stopPropagation()">
          <div class="mobile-filters-header">
            <h5 class="mb-0">Filters & Sort</h5>
            <button class="btn-close" (click)="toggleMobileFilters()"></button>
          </div>

          <div class="mobile-filters-content">
            <!-- Sort Options -->
            <div class="filter-group">
              <h6 class="filter-title">Sort By</h6>
              <select class="form-select"
                      [(ngModel)]="sortBy"
                      (change)="applyFilters()">
                <option value="default">Default</option>
                <option value="newest">Newest First</option>
                <option value="price-low">Price: Low to High</option>
                <option value="price-high">Price: High to Low</option>
                <option value="name">Name: A to Z</option>
              </select>
            </div>

            <!-- Categories -->
            <div class="filter-group">
              <h6 class="filter-title">Categories</h6>
              <div class="filter-options">
                <div class="form-check">
                  <input class="form-check-input"
                         type="radio"
                         name="category-mobile"
                         id="category-all-mobile"
                         [checked]="selectedCategoryId() === null"
                         (change)="filterByCategory(null)">
                  <label class="form-check-label" for="category-all-mobile">
                    All Categories
                  </label>
                </div>
                @for (category of availableCategories(); track category.id) {
                  <div class="form-check">
                    <input class="form-check-input"
                           type="radio"
                           name="category-mobile"
                           [id]="'category-mobile-' + category.id"
                           [checked]="selectedCategoryId() === category.id"
                           (change)="filterByCategory(category.id)">
                    <label class="form-check-label" [for]="'category-mobile-' + category.id">
                      {{ category.name }}
                    </label>
                  </div>
                }
              </div>
            </div>

            <!-- Availability -->
            <div class="filter-group">
              <h6 class="filter-title">Availability</h6>
              <div class="filter-options">
                <div class="form-check">
                  <input class="form-check-input"
                         type="checkbox"
                         id="in-stock-mobile"
                         [(ngModel)]="showInStockOnly"
                         (change)="applyFilters()">
                  <label class="form-check-label" for="in-stock-mobile">
                    In Stock Only
                  </label>
                </div>
              </div>
            </div>
          </div>

          <div class="mobile-filters-footer">
            <button class="btn btn-outline-secondary" (click)="clearFilters()">
              Clear All
            </button>
            <button class="btn btn-primary" (click)="toggleMobileFilters()">
              Apply Filters
            </button>
          </div>
        </div>
      </div>
    }
  `,
  styles: [`
    .featured-container {
      width: 100%;
      min-height: 100vh;
      background: linear-gradient(180deg, #faf5ff 0%, #ffffff 100%);
    }

    /* Hero Section */
    .hero-section {
      position: relative;
      background: linear-gradient(135deg, #667eea 0%, #764ba2 50%, #f093fb 100%);
      padding: 4rem 2rem;
      overflow: hidden;
      margin-bottom: 0;
    }

    .hero-content {
      position: relative;
      z-index: 2;
      max-width: 800px;
      margin: 0 auto;
      text-align: center;
    }

    .hero-badge {
      display: inline-flex;
      align-items: center;
      gap: 0.5rem;
      background: rgba(255, 255, 255, 0.2);
      backdrop-filter: blur(10px);
      padding: 0.5rem 1.25rem;
      border-radius: 50px;
      color: white;
      font-size: 0.875rem;
      font-weight: 600;
      margin-bottom: 1.5rem;
      animation: fadeInUp 0.6s ease;
    }

    .hero-badge i {
      color: #ffd700;
    }

    .hero-title {
      font-size: 3.5rem;
      font-weight: 800;
      color: white;
      margin-bottom: 1rem;
      text-shadow: 0 2px 10px rgba(0, 0, 0, 0.1);
      animation: fadeInUp 0.6s ease 0.1s both;
    }

    .hero-subtitle {
      font-size: 1.125rem;
      color: rgba(255, 255, 255, 0.9);
      line-height: 1.7;
      max-width: 600px;
      margin: 0 auto 2rem;
      animation: fadeInUp 0.6s ease 0.2s both;
    }

    .hero-stats {
      display: flex;
      justify-content: center;
      align-items: center;
      gap: 2rem;
      animation: fadeInUp 0.6s ease 0.3s both;
    }

    .stat-item {
      text-align: center;
    }

    .stat-number {
      display: block;
      font-size: 2.5rem;
      font-weight: 800;
      color: white;
    }

    .stat-label {
      display: block;
      font-size: 0.875rem;
      color: rgba(255, 255, 255, 0.8);
      text-transform: uppercase;
      letter-spacing: 1px;
    }

    .stat-divider {
      width: 1px;
      height: 50px;
      background: rgba(255, 255, 255, 0.3);
    }

    .hero-decoration {
      position: absolute;
      top: 0;
      left: 0;
      right: 0;
      bottom: 0;
      overflow: hidden;
      pointer-events: none;
    }

    .decoration-circle {
      position: absolute;
      border-radius: 50%;
      background: rgba(255, 255, 255, 0.1);
    }

    .circle-1 {
      width: 300px;
      height: 300px;
      top: -100px;
      right: -50px;
      animation: float 6s ease-in-out infinite;
    }

    .circle-2 {
      width: 200px;
      height: 200px;
      bottom: -50px;
      left: 10%;
      animation: float 8s ease-in-out infinite reverse;
    }

    .circle-3 {
      width: 150px;
      height: 150px;
      top: 50%;
      right: 20%;
      animation: float 7s ease-in-out infinite;
    }

    @keyframes float {
      0%, 100% { transform: translateY(0) rotate(0deg); }
      50% { transform: translateY(-20px) rotate(5deg); }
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

    /* Modern Breadcrumb */
    .breadcrumb-nav {
      background: white;
      padding: 1.25rem 2rem;
      border-bottom: 1px solid #e5e7eb;
    }

    .breadcrumb-container {
      position: relative;
      display: inline-flex;
      align-items: center;
      background: linear-gradient(135deg, rgba(249, 250, 251, 0.95) 0%, rgba(243, 244, 246, 0.9) 100%);
      backdrop-filter: blur(10px);
      border-radius: 50px;
      padding: 0.625rem 1.25rem;
      box-shadow:
        0 1px 3px rgba(0, 0, 0, 0.05),
        0 4px 12px rgba(0, 0, 0, 0.03),
        inset 0 1px 0 rgba(255, 255, 255, 0.8);
      border: 1px solid rgba(229, 231, 235, 0.8);
      overflow: hidden;
    }

    .breadcrumb-decoration {
      position: absolute;
      top: 0;
      right: 0;
      width: 60px;
      height: 100%;
      background: linear-gradient(90deg, transparent 0%, rgba(102, 126, 234, 0.05) 100%);
      pointer-events: none;
    }

    .breadcrumb-modern {
      display: flex;
      align-items: center;
      gap: 0;
      margin: 0;
      padding: 0;
      list-style: none;
      position: relative;
      z-index: 1;
    }

    .breadcrumb-item-modern {
      display: flex;
      align-items: center;
    }

    .breadcrumb-link {
      display: flex;
      align-items: center;
      gap: 0.375rem;
      color: #6b7280;
      text-decoration: none;
      font-size: 0.8125rem;
      font-weight: 500;
      padding: 0.25rem 0.5rem;
      border-radius: 6px;
      transition: all 0.2s ease;
    }

    .breadcrumb-link i {
      font-size: 0.875rem;
      transition: transform 0.2s ease;
    }

    .breadcrumb-link:hover {
      color: #667eea;
      background: rgba(102, 126, 234, 0.08);
    }

    .breadcrumb-link:hover i {
      transform: scale(1.1);
    }

    .breadcrumb-separator {
      display: flex;
      align-items: center;
      padding: 0 0.25rem;
      color: #d1d5db;
      font-size: 0.625rem;
    }

    .breadcrumb-item-modern.active .breadcrumb-current {
      display: flex;
      align-items: center;
      font-size: 0.8125rem;
      font-weight: 600;
      padding: 0.25rem 0.625rem;
      background: linear-gradient(135deg, #667eea 0%, #764ba2 100%);
      color: white;
      border-radius: 6px;
      letter-spacing: 0.01em;
    }

    @media (max-width: 640px) {
      .breadcrumb-nav {
        padding: 1rem;
      }

      .breadcrumb-container {
        padding: 0.5rem 1rem;
      }

      .breadcrumb-link,
      .breadcrumb-item-modern.active .breadcrumb-current {
        font-size: 0.75rem;
      }

      .breadcrumb-link span {
        display: none;
      }

      .breadcrumb-link i {
        font-size: 1rem;
      }
    }

    /* Main Content */
    .main-content {
      padding: 2rem;
      max-width: 1600px;
      margin: 0 auto;
    }

    /* Toolbar */
    .toolbar {
      display: flex;
      justify-content: space-between;
      align-items: flex-start;
      flex-wrap: wrap;
      gap: 1.5rem;
      background: white;
      padding: 1.5rem;
      border-radius: 16px;
      box-shadow: 0 4px 15px rgba(0, 0, 0, 0.05);
      margin-bottom: 2rem;
    }

    .toolbar-left {
      flex: 1;
    }

    .section-title {
      font-size: 1.5rem;
      font-weight: 700;
      color: #1f2937;
      margin-bottom: 0.25rem;
      display: flex;
      align-items: center;
    }

    .section-title i {
      color: #667eea;
    }

    .results-count {
      font-size: 0.875rem;
      color: #6b7280;
      margin: 0;
    }

    .toolbar-right {
      display: flex;
      align-items: flex-end;
      gap: 1rem;
      flex-wrap: wrap;
    }

    .filter-dropdown {
      display: flex;
      flex-direction: column;
      gap: 0.375rem;
    }

    .filter-label {
      font-size: 0.75rem;
      font-weight: 600;
      color: #6b7280;
      text-transform: uppercase;
      letter-spacing: 0.5px;
    }

    .filter-dropdown .form-select {
      min-width: 160px;
      border-radius: 8px;
      border-color: #e5e7eb;
      font-size: 0.875rem;
      padding: 0.5rem 2rem 0.5rem 0.75rem;
      cursor: pointer;
      transition: all 0.2s ease;
    }

    .filter-dropdown .form-select:focus {
      border-color: #667eea;
      box-shadow: 0 0 0 3px rgba(102, 126, 234, 0.1);
    }

    .view-toggle {
      display: flex;
      background: #f3f4f6;
      border-radius: 8px;
      padding: 4px;
    }

    .view-btn {
      padding: 0.5rem 0.75rem;
      border: none;
      background: transparent;
      color: #6b7280;
      border-radius: 6px;
      cursor: pointer;
      transition: all 0.2s ease;
    }

    .view-btn.active {
      background: white;
      color: #667eea;
      box-shadow: 0 1px 3px rgba(0, 0, 0, 0.1);
    }

    .view-btn:hover:not(.active) {
      color: #374151;
    }

    /* Mobile Toolbar */
    .mobile-toolbar {
      display: none;
      margin-bottom: 1.5rem;
    }

    .mobile-filter-btn {
      width: 100%;
      padding: 0.75rem;
      border-radius: 12px;
      font-weight: 600;
    }

    /* Products Grid */
    .products-grid {
      display: grid;
      grid-template-columns: repeat(4, 1fr);
      gap: 1.5rem;
    }

    .products-grid.large-grid {
      grid-template-columns: repeat(3, 1fr);
      gap: 2rem;
    }

    /* Product Card */
    .product-card {
      background: white;
      border-radius: 16px;
      overflow: hidden;
      box-shadow: 0 4px 15px rgba(0, 0, 0, 0.05);
      transition: all 0.3s ease;
      display: flex;
      flex-direction: column;
      animation: fadeInUp 0.5s ease both;
    }

    .product-card:hover {
      box-shadow: 0 20px 40px rgba(0, 0, 0, 0.12);
      transform: translateY(-8px);
    }

    .product-image-container {
      position: relative;
      padding-top: 120%;
      overflow: hidden;
      cursor: pointer;
      background: linear-gradient(135deg, #f8f9fa 0%, #e9ecef 100%);
    }

    .product-image {
      position: absolute;
      top: 0;
      left: 0;
      width: 100%;
      height: 100%;
      object-fit: cover;
      transition: all 0.5s ease;
    }

    .product-image-hover {
      position: absolute;
      top: 0;
      left: 0;
      width: 100%;
      height: 100%;
      object-fit: cover;
      opacity: 0;
      transition: all 0.5s ease;
    }

    .product-card:hover .product-image {
      transform: scale(1.1);
    }

    .product-card:hover .product-image-hover {
      opacity: 1;
    }

    .product-image-placeholder {
      position: absolute;
      top: 0;
      left: 0;
      width: 100%;
      height: 100%;
      display: flex;
      align-items: center;
      justify-content: center;
      font-size: 3rem;
      color: #9ca3af;
    }

    .featured-badge {
      position: absolute;
      top: 12px;
      left: 12px;
      display: flex;
      align-items: center;
      gap: 0.375rem;
      background: linear-gradient(135deg, #f59e0b 0%, #d97706 100%);
      color: white;
      padding: 0.5rem 0.875rem;
      border-radius: 8px;
      font-size: 0.75rem;
      font-weight: 700;
      box-shadow: 0 4px 12px rgba(245, 158, 11, 0.4);
      z-index: 10;
    }

    .featured-badge i {
      font-size: 0.625rem;
    }

    .discount-badge {
      position: absolute;
      top: 12px;
      right: 12px;
      background: linear-gradient(135deg, #ef4444 0%, #dc2626 100%);
      color: white;
      padding: 0.375rem 0.75rem;
      border-radius: 8px;
      font-size: 0.75rem;
      font-weight: 700;
      box-shadow: 0 4px 12px rgba(239, 68, 68, 0.4);
      z-index: 10;
    }

    .quick-actions {
      position: absolute;
      right: 12px;
      top: 50%;
      transform: translateY(-50%) translateX(60px);
      display: flex;
      flex-direction: column;
      gap: 0.5rem;
      opacity: 0;
      transition: all 0.3s ease;
      z-index: 10;
    }

    .product-card:hover .quick-actions {
      opacity: 1;
      transform: translateY(-50%) translateX(0);
    }

    .quick-action-btn {
      width: 40px;
      height: 40px;
      border: none;
      background: white;
      border-radius: 50%;
      display: flex;
      align-items: center;
      justify-content: center;
      cursor: pointer;
      box-shadow: 0 4px 12px rgba(0, 0, 0, 0.15);
      transition: all 0.2s ease;
      color: #374151;
    }

    .quick-action-btn:hover {
      background: #667eea;
      color: white;
      transform: scale(1.1);
    }

    .out-of-stock-overlay {
      position: absolute;
      top: 0;
      left: 0;
      right: 0;
      bottom: 0;
      background: rgba(0, 0, 0, 0.5);
      display: flex;
      align-items: center;
      justify-content: center;
      z-index: 5;
    }

    .out-of-stock-overlay span {
      background: rgba(0, 0, 0, 0.8);
      color: white;
      padding: 0.75rem 1.5rem;
      border-radius: 8px;
      font-weight: 600;
      text-transform: uppercase;
      letter-spacing: 1px;
    }

    .product-info {
      padding: 1.5rem;
      flex: 1;
      display: flex;
      flex-direction: column;
    }

    .product-category {
      font-size: 0.75rem;
      color: #667eea;
      text-transform: uppercase;
      letter-spacing: 1px;
      font-weight: 600;
      margin-bottom: 0.5rem;
    }

    .product-name {
      font-size: 1rem;
      font-weight: 700;
      color: #1f2937;
      margin: 0 0 0.5rem;
      cursor: pointer;
      transition: color 0.2s ease;
      display: -webkit-box;
      -webkit-line-clamp: 2;
      -webkit-box-orient: vertical;
      overflow: hidden;
      line-height: 1.4;
    }

    .product-name:hover {
      color: #667eea;
    }

    .product-description {
      font-size: 0.875rem;
      color: #6b7280;
      margin-bottom: 1rem;
      display: -webkit-box;
      -webkit-line-clamp: 2;
      -webkit-box-orient: vertical;
      overflow: hidden;
      line-height: 1.5;
    }

    .product-price {
      display: flex;
      align-items: center;
      gap: 0.75rem;
      margin-bottom: 0.75rem;
    }

    .current-price {
      font-size: 1.5rem;
      font-weight: 800;
      color: #1f2937;
    }

    .original-price {
      font-size: 1rem;
      color: #9ca3af;
      text-decoration: line-through;
    }

    .stock-status {
      font-size: 0.8125rem;
      display: flex;
      align-items: center;
      gap: 0.375rem;
      margin-bottom: 1rem;
      color: #6b7280;
    }

    .stock-status.in-stock {
      color: #10b981;
    }

    .stock-status.low-stock {
      color: #f59e0b;
    }

    .product-actions {
      margin-top: auto;
      display: flex;
      gap: 0.5rem;
      align-items: stretch;
    }

    .add-to-cart-btn {
      padding: 0.75rem 1rem;
      border-radius: 10px;
      font-weight: 600;
      font-size: 0.9375rem;
      transition: all 0.3s ease;
      min-width: 48px;
      height: 44px;
      display: flex;
      align-items: center;
      justify-content: center;
    }

    .buy-now-btn {
      padding: 0.75rem 1rem;
      border-radius: 10px;
      font-weight: 600;
      font-size: 0.9375rem;
      transition: all 0.3s ease;
      background: linear-gradient(135deg, #667eea 0%, #764ba2 100%);
      border: none;
      height: 44px;
      display: flex;
      align-items: center;
      justify-content: center;
    }

    .buy-now-btn:hover:not(:disabled) {
      transform: translateY(-2px);
      box-shadow: 0 8px 20px rgba(102, 126, 234, 0.4);
    }

    .buy-now-btn:disabled {
      opacity: 0.7;
    }

    .btn-primary {
      background: linear-gradient(135deg, #667eea 0%, #764ba2 100%);
      border: none;
    }

    .btn-primary:hover:not(:disabled) {
      transform: translateY(-2px);
      box-shadow: 0 8px 20px rgba(102, 126, 234, 0.4);
    }

    .btn-primary:disabled {
      background: linear-gradient(135deg, #667eea 0%, #764ba2 100%);
      opacity: 0.7;
    }

    /* Skeleton Loading */
    .skeleton-card .skeleton-content {
      padding: 1.5rem;
    }

    .skeleton {
      background: linear-gradient(90deg, #f3f4f6 25%, #e5e7eb 50%, #f3f4f6 75%);
      background-size: 200% 100%;
      animation: shimmer 1.5s infinite;
      border-radius: 8px;
    }

    .skeleton-img {
      width: 100%;
      padding-top: 120%;
    }

    .skeleton-badge {
      width: 80px;
      height: 24px;
      margin-bottom: 1rem;
    }

    .skeleton-text {
      height: 20px;
      margin-bottom: 0.75rem;
    }

    .skeleton-text.short {
      width: 60%;
    }

    .skeleton-price {
      height: 32px;
      width: 80px;
      margin-bottom: 1rem;
    }

    .skeleton-button {
      height: 48px;
    }

    @keyframes shimmer {
      0% { background-position: 200% 0; }
      100% { background-position: -200% 0; }
    }

    /* Empty State */
    .empty-state {
      text-align: center;
      padding: 6rem 2rem;
      background: white;
      border-radius: 16px;
      box-shadow: 0 4px 15px rgba(0, 0, 0, 0.05);
    }

    .empty-icon {
      width: 100px;
      height: 100px;
      background: linear-gradient(135deg, #667eea 0%, #764ba2 100%);
      border-radius: 50%;
      display: flex;
      align-items: center;
      justify-content: center;
      margin: 0 auto 1.5rem;
    }

    .empty-icon i {
      font-size: 2.5rem;
      color: white;
    }

    .empty-state h3 {
      font-size: 1.5rem;
      font-weight: 700;
      color: #1f2937;
      margin-bottom: 0.5rem;
    }

    .empty-state p {
      color: #6b7280;
      margin-bottom: 1.5rem;
      max-width: 400px;
      margin-left: auto;
      margin-right: auto;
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
      box-shadow: 0 4px 15px rgba(0, 0, 0, 0.05);
    }

    /* Why Featured Section */
    .why-featured-section {
      margin-top: 4rem;
      padding: 4rem 2rem;
      background: linear-gradient(135deg, #667eea 0%, #764ba2 100%);
      border-radius: 24px;
      text-align: center;
    }

    .section-heading {
      font-size: 2rem;
      font-weight: 800;
      color: white;
      margin-bottom: 3rem;
    }

    .features-grid {
      display: grid;
      grid-template-columns: repeat(4, 1fr);
      gap: 2rem;
      max-width: 1200px;
      margin: 0 auto;
    }

    .feature-card {
      background: rgba(255, 255, 255, 0.1);
      backdrop-filter: blur(10px);
      padding: 2rem;
      border-radius: 16px;
      transition: all 0.3s ease;
    }

    .feature-card:hover {
      background: rgba(255, 255, 255, 0.2);
      transform: translateY(-4px);
    }

    .feature-icon {
      width: 64px;
      height: 64px;
      background: white;
      border-radius: 16px;
      display: flex;
      align-items: center;
      justify-content: center;
      margin: 0 auto 1rem;
    }

    .feature-icon i {
      font-size: 1.5rem;
      color: #667eea;
    }

    .feature-card h4 {
      font-size: 1.125rem;
      font-weight: 700;
      color: white;
      margin-bottom: 0.5rem;
    }

    .feature-card p {
      font-size: 0.875rem;
      color: rgba(255, 255, 255, 0.8);
      margin: 0;
      line-height: 1.6;
    }

    /* Mobile Filters */
    .mobile-filters-overlay {
      position: fixed;
      top: 0;
      left: 0;
      right: 0;
      bottom: 0;
      background: rgba(0, 0, 0, 0.5);
      z-index: 1100;
      animation: fadeIn 0.3s ease;
    }

    .mobile-filters-panel {
      position: fixed;
      bottom: 0;
      left: 0;
      right: 0;
      max-height: 85vh;
      background: white;
      border-radius: 24px 24px 0 0;
      animation: slideUp 0.3s ease;
      display: flex;
      flex-direction: column;
    }

    .mobile-filters-header {
      display: flex;
      justify-content: space-between;
      align-items: center;
      padding: 1.5rem;
      border-bottom: 1px solid #e5e7eb;
    }

    .mobile-filters-content {
      flex: 1;
      overflow-y: auto;
      padding: 1.5rem;
    }

    .filter-group {
      margin-bottom: 1.5rem;
    }

    .filter-title {
      font-size: 0.875rem;
      font-weight: 600;
      color: #374151;
      text-transform: uppercase;
      letter-spacing: 0.5px;
      margin-bottom: 1rem;
    }

    .filter-options {
      display: flex;
      flex-direction: column;
      gap: 0.75rem;
    }

    .form-check-input:checked {
      background-color: #667eea;
      border-color: #667eea;
    }

    .mobile-filters-footer {
      padding: 1.5rem;
      border-top: 1px solid #e5e7eb;
      display: flex;
      gap: 1rem;
    }

    .mobile-filters-footer .btn {
      flex: 1;
      padding: 0.875rem;
      border-radius: 12px;
      font-weight: 600;
    }

    @keyframes fadeIn {
      from { opacity: 0; }
      to { opacity: 1; }
    }

    @keyframes slideUp {
      from { transform: translateY(100%); }
      to { transform: translateY(0); }
    }

    /* Responsive */
    @media (max-width: 1400px) {
      .products-grid {
        grid-template-columns: repeat(3, 1fr);
      }
      .products-grid.large-grid {
        grid-template-columns: repeat(2, 1fr);
      }
    }

    @media (max-width: 1024px) {
      .hero-title {
        font-size: 2.5rem;
      }

      .features-grid {
        grid-template-columns: repeat(2, 1fr);
      }
    }

    @media (max-width: 768px) {
      .hero-section {
        padding: 3rem 1.5rem;
      }

      .hero-title {
        font-size: 2rem;
      }

      .hero-stats {
        gap: 1rem;
      }

      .stat-number {
        font-size: 1.75rem;
      }

      .toolbar {
        display: none;
      }

      .mobile-toolbar {
        display: block;
      }

      .products-grid,
      .products-grid.large-grid {
        grid-template-columns: repeat(2, 1fr);
        gap: 1rem;
      }

      .main-content {
        padding: 1.5rem 1rem;
      }

      .why-featured-section {
        padding: 3rem 1.5rem;
        margin-top: 2rem;
        border-radius: 16px;
      }

      .features-grid {
        grid-template-columns: 1fr;
        gap: 1rem;
      }

      .feature-card {
        padding: 1.5rem;
      }
    }

    @media (max-width: 480px) {
      .hero-section {
        padding: 2rem 1rem;
      }

      .hero-title {
        font-size: 1.75rem;
      }

      .hero-subtitle {
        font-size: 1rem;
      }

      .hero-stats {
        flex-direction: column;
        gap: 1rem;
      }

      .stat-divider {
        width: 50px;
        height: 1px;
      }

      .products-grid,
      .products-grid.large-grid {
        grid-template-columns: 1fr;
      }

      .product-info {
        padding: 1rem;
      }

      .current-price {
        font-size: 1.25rem;
      }
    }
  `]
})
export class FeaturedProductsComponent implements OnInit {
  private productService = inject(ProductService);
  private categoryService = inject(CategoryService);
  private cartService = inject(CartService);
  private authService = inject(AuthService);
  private dialog = inject(MatDialog);
  private router = inject(Router);
  private snackBar = inject(MatSnackBar);

  loading = signal(true);
  featuredProducts = signal<ProductDto[]>([]);
  categories = signal<CategoryDto[]>([]);
  filteredProducts = signal<ProductDto[]>([]);

  selectedCategoryId = signal<string | null>(null);
  selectedCategory: string | null = null;
  showInStockOnly = false;
  sortBy: 'default' | 'newest' | 'price-low' | 'price-high' | 'name' = 'default';
  viewMode: 'grid' | 'large' = 'grid';

  showMobileFilters = signal(false);
  addingToCart = signal<string | null>(null);
  buyingNow = signal<string | null>(null);

  // Pagination
  currentPage = 1;
  pageSize = 8;

  paginatedProducts = computed(() => {
    const startIndex = (this.currentPage - 1) * this.pageSize;
    const endIndex = startIndex + this.pageSize;
    return this.filteredProducts().slice(startIndex, endIndex);
  });

  availableCategories = computed(() => {
    const featuredCategoryIds = new Set(
      this.featuredProducts().map(p => p.categoryId)
    );
    return this.categories().filter(c => featuredCategoryIds.has(c.id));
  });

  ngOnInit(): void {
    this.loadCategories();
    this.loadFeaturedProducts();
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

  loadFeaturedProducts(): void {
    this.loading.set(true);
    this.productService.getFeatured().subscribe({
      next: (response) => {
        if (response.success && response.data) {
          const activeProducts = response.data.products.filter((p: ProductDto) => p.isActive);
          this.featuredProducts.set(activeProducts);
          this.applyFilters();
        }
        this.loading.set(false);
      },
      error: (error) => {
        this.loading.set(false);
        this.snackBar.open('Failed to load featured products', 'Close', {
          duration: 3000,
          horizontalPosition: 'end',
          verticalPosition: 'top'
        });
      }
    });
  }

  applyFilters(): void {
    let filtered = this.featuredProducts();

    // Category filter
    if (this.selectedCategoryId()) {
      filtered = filtered.filter(p => p.categoryId === this.selectedCategoryId());
    }

    // Stock filter
    if (this.showInStockOnly) {
      filtered = filtered.filter(p => p.stockQuantity > 0);
    }

    // Sorting
    filtered = this.sortProducts(filtered);

    this.filteredProducts.set(filtered);
    this.currentPage = 1;
  }

  sortProducts(products: ProductDto[]): ProductDto[] {
    return [...products].sort((a, b) => {
      switch (this.sortBy) {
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
    this.selectedCategory = categoryId;
    this.applyFilters();
  }

  clearFilters(): void {
    this.selectedCategoryId.set(null);
    this.selectedCategory = null;
    this.showInStockOnly = false;
    this.sortBy = 'default';
    this.applyFilters();
  }

  getSelectedCategoryName(): string {
    const category = this.categories().find(c => c.id === this.selectedCategoryId());
    return category?.name || 'Featured Products';
  }

  getCategoriesCount(): number {
    return this.availableCategories().length;
  }

  getInStockCount(): number {
    return this.featuredProducts().filter(p => p.stockQuantity > 0).length;
  }

  getDiscountPercentage(product: ProductDto): number {
    if (!product.compareAtPrice || product.compareAtPrice <= product.price) {
      return 0;
    }
    return Math.round(((product.compareAtPrice - product.price) / product.compareAtPrice) * 100);
  }

  toggleMobileFilters(): void {
    this.showMobileFilters.update(v => !v);
  }

  quickView(product: ProductDto): void {
    // Navigate to product detail for now
    this.router.navigate(['/shop/product', product.slug]);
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
