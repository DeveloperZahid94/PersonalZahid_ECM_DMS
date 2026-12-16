import { Component, OnInit, inject, signal, computed } from '@angular/core';
import { CommonModule } from '@angular/common';
import { RouterModule, ActivatedRoute, Router } from '@angular/router';
import { FormsModule } from '@angular/forms';
import { MatSnackBar, MatSnackBarModule } from '@angular/material/snack-bar';
import { MatDialog, MatDialogModule } from '@angular/material/dialog';
import { ProductService, CartService, AuthService } from '../../../core/services';
import { SizeChartService } from '../../../core/services/size-chart.service';
import { StockNotificationService } from '../../../core/services/stock-notification.service';
import { ReviewService } from '../../../core/services/review.service';
import { PromoCodeService } from '../../../core/services/promo-code.service';
import { PromoCode } from '../../../core/models/promo-code.model';
import { ProductDto, ReviewDto, ReviewCreateDto } from '../../../core/models';
import { SizeChart } from '../../../core/models/size-chart.model';
import { QuickSignupModalComponent } from '../../../shared/components/quick-signup-modal/quick-signup-modal.component';

/** Unified shape for rendering a review (real or static fallback). */
interface ReviewVm {
  name: string;
  initials: string;
  rating: number;
  dateLabel: string;
  text: string;
  verified: boolean;
}

@Component({
  selector: 'app-product-detail',
  standalone: true,
  imports: [
    CommonModule,
    RouterModule,
    FormsModule,
    MatSnackBarModule,
    MatDialogModule
  ],
  template: `
    <div class="product-detail-page">
      @if (loading()) {
        <div class="loading-container">
          <div class="spinner"></div>
        </div>
      } @else if (product()) {
        <div class="product-grid">
          <!-- Left Side: Image Gallery -->
          <div class="image-gallery-section">
            <div class="gallery-container">
              <!-- Thumbnails -->
              @if (product()!.images.length > 1) {
                <div class="thumbnails-column">
                  @for (image of product()!.images; track image.id; let i = $index) {
                    <button class="thumbnail-button"
                            [class.active]="selectedImageIndex() === i"
                            (click)="selectImage(i)">
                      <div class="thumbnail-image"
                           [style.background-image]="'url(' + image.imageUrl + ')'"></div>
                    </button>
                  }
                </div>
              }

              <!-- Main Image -->
              <div class="main-image-wrapper">
                @if (selectedImage()) {
                  <div class="main-image-container">
                    <div class="main-image"
                         [style.background-image]="'url(' + selectedImage()!.imageUrl + ')'"></div>
                    <div class="zoom-button-container">
                      <button class="zoom-button" (click)="toggleZoom()">
                        <i class="bi bi-zoom-in"></i>
                      </button>
                    </div>
                  </div>
                } @else {
                  <div class="no-image">
                    <i class="bi bi-image"></i>
                    <p>No image available</p>
                  </div>
                }
              </div>
            </div>
          </div>

          <!-- Right Side: Product Details (Sticky) -->
          <div class="product-info-section">
            <div class="product-info-sticky">
              <!-- Rating & Title -->
              <div class="product-header">
                <div class="rating-section">
                  <div class="stars">
                    @for (star of [1,2,3,4,5]; track star) {
                      <i class="bi" [class.bi-star-fill]="star <= averageRating()" [class.bi-star]="star > averageRating()"></i>
                    }
                  </div>
                  <span class="review-count">({{ reviewCount() }} REVIEW{{ reviewCount() === 1 ? '' : 'S' }})</span>
                </div>
                <h1 class="product-title">{{ product()?.name }}</h1>
                <div class="pricing">
                  <span class="current-price">₹{{ currentPrice() | number:'1.2-2' }}</span>
                  @if (hasSizes() && selectedSize()) {
                    <span class="price-unit">/ {{ selectedSize() }}</span>
                  }
                  @if (impliedUnitRate(); as rate) {
                    <span class="price-unit">(₹{{ rate | number:'1.2-2' }} / {{ product()!.categoryUnitLabel }})</span>
                  }
                  @if (product()?.compareAtPrice && product()!.compareAtPrice! > currentPrice()) {
                    <span class="original-price">₹{{ product()!.compareAtPrice | number:'1.2-2' }}</span>
                    <span class="save-badge">Save {{ calculateDiscount(currentPrice(), product()!.compareAtPrice!) }}%</span>
                  }
                </div>
              </div>

              <!-- Active promo badge (only when a code is active for this product) -->
              @if (activePromo(); as promo) {
                <div class="promo-badge">
                  <i class="bi bi-tag-fill"></i>
                  <span>Use code <strong>{{ promo.code }}</strong> &mdash; {{ promoBadgeText(promo) }} at checkout</span>
                </div>
              }

              <!-- Description -->
              @if (product()?.shortDescription) {
                <p class="product-description">{{ product()!.shortDescription }}</p>
              }

              <!-- Color Selection -->
              @if (hasColors()) {
                <div class="selection-section">
                  <div class="section-header">
                    <span class="section-label">COLOR: {{ selectedColor() | uppercase }}</span>
                  </div>
                  <div class="color-options">
                    @for (color of product()!.colors; track color.id) {
                      <button class="color-swatch"
                              [class.active]="selectedColor() === color.name"
                              (click)="selectColor(color.name)"
                              [style.background-color]="color.colorCode"
                              [title]="color.name"></button>
                    }
                  </div>
                </div>
              }

              <!-- Weight / Pack Selection -->
              @if (hasSizes()) {
                <div class="selection-section">
                  <div class="section-header">
                    <span class="section-label">SELECT WEIGHT / PACK</span>
                    @if (sizeChart()) {
                      <button class="size-guide-link" type="button" (click)="openSizeGuide()">
                        <i class="bi bi-rulers"></i> Size Guide
                      </button>
                    }
                  </div>
                  <div class="size-options">
                    @for (size of product()!.sizes; track size.id) {
                      <button class="size-button"
                              [class.active]="selectedSize() === size.name"
                              [class.disabled]="(size.stock ?? 0) === 0"
                              [disabled]="(size.stock ?? 0) === 0"
                              [title]="(size.stock ?? 0) === 0 ? 'Out of stock' : (size.stock + ' in stock')"
                              (click)="selectSize(size.name)">
                        <span class="pack-name">{{ size.name }}</span>
                        @if ((size.price ?? 0) > 0) {
                          <span class="pack-price">₹{{ size.price | number:'1.0-2' }}</span>
                        }
                        @if ((size.stock ?? 0) === 0) {
                          <span class="strikethrough"></span>
                        }
                      </button>
                    }
                  </div>
                </div>
              }

              <!-- Quantity & Stock -->
              <div class="stock-quantity-section">
                <!-- Stock Status -->
                <div class="stock-status">
                  @if (hasSizes() && !selectedSize()) {
                    <i class="bi bi-info-circle"></i>
                    <span>Select a size to see availability</span>
                  } @else if (availableStock() > 0) {
                    @if (availableStock() <= product()!.lowStockThreshold) {
                      <i class="bi bi-exclamation-triangle"></i>
                      <span>Only {{ availableStock() }} left{{ hasSizes() ? ' in size ' + selectedSize() : ' in stock' }}</span>
                    } @else {
                      <i class="bi bi-check-circle"></i>
                      <span>In Stock</span>
                    }
                  } @else {
                    <i class="bi bi-x-circle"></i>
                    <span>{{ hasSizes() ? 'Size ' + selectedSize() + ' is out of stock' : 'Out of Stock' }}</span>
                  }
                </div>

                <!-- Quantity Selector -->
                <div class="quantity-selector">
                  <button class="qty-btn" (click)="decreaseQuantity()" [disabled]="quantity() <= 1">
                    <i class="bi bi-dash"></i>
                  </button>
                  <input type="number"
                         class="qty-input"
                         [value]="quantity()"
                         (input)="updateQuantity($event)"
                         min="1"
                         [max]="availableStock()">
                  <button class="qty-btn" (click)="increaseQuantity()" [disabled]="quantity() >= availableStock()">
                    <i class="bi bi-plus"></i>
                  </button>
                </div>
              </div>

              <!-- Action Buttons -->
              <div class="action-buttons">
                @if (product()!.stockQuantity === 0) {
                  <button class="notify-me-btn"
                          (click)="openNotifyMe()"
                          [disabled]="notifyRegistered()">
                    <i class="bi" [class]="notifyRegistered() ? 'bi-bell-fill' : 'bi-bell'"></i>
                    <span>{{ notifyRegistered() ? "You'll be notified" : 'Notify Me When Available' }}</span>
                  </button>
                } @else {
                  <button class="add-to-cart-btn"
                          (click)="addToCart()"
                          [disabled]="addingToCart() || availableStock() === 0">
                    @if (addingToCart()) {
                      <span class="spinner-sm"></span>
                      <span>Adding...</span>
                    } @else {
                      <i class="bi bi-cart-plus"></i>
                      <span>{{ availableStock() === 0 ? (hasSizes() && selectedSize() ? 'Size Unavailable' : 'Out of Stock') : 'Add to Cart' }}</span>
                    }
                  </button>
                }
                <button class="wishlist-btn" (click)="toggleWishlist()">
                  <i class="bi" [class]="isInWishlist() ? 'bi-heart-fill' : 'bi-heart'"></i>
                </button>
              </div>

              <!-- Notify Me Modal -->
              @if (showNotifyModal()) {
                <div class="notify-modal-overlay" (click)="closeNotifyMe()">
                  <div class="notify-modal" (click)="$event.stopPropagation()">
                    <button class="notify-close" (click)="closeNotifyMe()" aria-label="Close">
                      <i class="bi bi-x-lg"></i>
                    </button>
                    <div class="notify-icon">
                      <i class="bi bi-bell"></i>
                    </div>
                    <h3>Get back-in-stock alerts</h3>
                    <p class="notify-subtitle">
                      We'll email you the moment <strong>{{ product()!.name }}</strong> is available again.
                    </p>
                    <form (ngSubmit)="submitNotifyMe()" #notifyForm="ngForm">
                      <input type="email"
                             name="notifyEmail"
                             class="notify-input"
                             [(ngModel)]="notifyEmail"
                             placeholder="you@example.com"
                             required
                             email
                             [disabled]="submittingNotify()"
                             autocomplete="email"
                             autofocus />
                      <button type="submit"
                              class="notify-submit"
                              [disabled]="submittingNotify() || !notifyForm.valid">
                        @if (submittingNotify()) {
                          <span class="spinner-sm"></span>
                          <span>Submitting...</span>
                        } @else {
                          <span>Notify Me</span>
                        }
                      </button>
                    </form>
                  </div>
                </div>
              }

              <!-- Expandable Sections -->
              <div class="expandable-sections">
                <!-- Product Details -->
                <div class="expandable-section" [class.expanded]="expandedSection() === 'details'">
                  <button class="section-toggle" (click)="toggleSection('details')">
                    <span class="toggle-title">Product Details</span>
                    <i class="bi" [class]="expandedSection() === 'details' ? 'bi-dash' : 'bi-plus'"></i>
                  </button>
                  @if (expandedSection() === 'details') {
                    <div class="section-content">
                      @if (product()?.description) {
                        <p class="content-text">{{ product()!.description }}</p>
                      }
                      <ul class="feature-list">
                        <li>SKU: {{ product()!.sku }}</li>
                        <li>Category: {{ product()?.categoryName }}</li>
                        @for (spec of attributeSpecs(); track spec.name) {
                          <li>{{ spec.name }}: {{ spec.value }}</li>
                        }
                        @if (product()?.isFeatured) {
                          <li>✨ Featured Product</li>
                        }
                      </ul>
                    </div>
                  }
                </div>

                <!-- Shipping & Returns -->
                <div class="expandable-section" [class.expanded]="expandedSection() === 'shipping'">
                  <button class="section-toggle" (click)="toggleSection('shipping')">
                    <span class="toggle-title">Shipping & Returns</span>
                    <i class="bi" [class]="expandedSection() === 'shipping' ? 'bi-dash' : 'bi-plus'"></i>
                  </button>
                  @if (expandedSection() === 'shipping') {
                    <div class="section-content">
                      <p class="content-subtitle">Shipping Information</p>
                      <ul class="feature-list">
                        <li>Free standard shipping</li>
                        <li>Express shipping available at checkout</li>
                        <li>Standard delivery: 5-7 business days</li>
                        <li>Express delivery: 2-3 business days</li>
                      </ul>
                      <p class="content-subtitle">Returns Policy</p>
                      <ul class="feature-list">
                        <li>5-7 day return policy</li>
                        <li>Items must be unused and in original packaging</li>
                      </ul>
                    </div>
                  }
                </div>
              </div>
            </div>
          </div>
        </div>

        <!-- Complete the Look Section -->
        @if (relatedProducts().length > 0) {
          <section class="complete-look-section">
            <div class="section-header-row">
              <div>
                <h3 class="section-title">COMPLETE THE LOOK</h3>
                <p class="section-subtitle">Specially curated items that complement this piece</p>
              </div>
              <div class="carousel-controls">
                <button class="carousel-btn" (click)="scrollRelatedProducts('left')">
                  <i class="bi bi-arrow-left"></i>
                </button>
                <button class="carousel-btn" (click)="scrollRelatedProducts('right')">
                  <i class="bi bi-arrow-right"></i>
                </button>
              </div>
            </div>

            <div class="related-products-grid">
              @for (relatedProduct of relatedProducts(); track relatedProduct.id) {
                <div class="related-product-card">
                  <div class="related-image-wrapper" [routerLink]="['/shop/product', relatedProduct.slug]">
                    @if (relatedProduct.images && relatedProduct.images.length > 0) {
                      <div class="related-image"
                           [style.background-image]="'url(' + relatedProduct.images[0].imageUrl + ')'"></div>
                    } @else {
                      <div class="related-no-image">
                        <i class="bi bi-image"></i>
                      </div>
                    }
                    <button class="quick-add-btn">
                      <i class="bi bi-plus-lg"></i>
                    </button>
                  </div>
                  <h4 class="related-name" [routerLink]="['/shop/product', relatedProduct.slug]">
                    {{ relatedProduct.name }}
                  </h4>
                  <p class="related-price">₹{{ relatedProduct.price | number:'1.2-2' }}</p>
                </div>
              }
            </div>
          </section>
        }

        <!-- Customer Reviews Section -->
        <section class="reviews-section">
          <div class="reviews-grid">
            <!-- Review Summary -->
            <div class="review-summary">
              <h3 class="summary-title">CUSTOMER REVIEWS</h3>
              <div class="rating-display">
                <div class="rating-number">{{ averageRating() | number:'1.1-1' }}</div>
                <div>
                  <div class="stars large">
                    @for (star of [1,2,3,4,5]; track star) {
                      <i class="bi" [class.bi-star-fill]="star <= averageRating()" [class.bi-star]="star > averageRating()"></i>
                    }
                  </div>
                  <p class="review-count-text">Based on {{ reviewCount() }} review{{ reviewCount() === 1 ? '' : 's' }}</p>
                </div>
              </div>

              <!-- Rating Breakdown -->
              <div class="rating-breakdown">
                @for (rating of [5,4,3,2,1]; track rating) {
                  <div class="rating-bar-row">
                    <span class="rating-num">{{ rating }}</span>
                    <div class="bar-bg">
                      <div class="bar-fill" [style.width]="getRatingPercentage(rating) + '%'"></div>
                    </div>
                    <span class="rating-percent">{{ getRatingPercentage(rating) }}%</span>
                  </div>
                }
              </div>

              <button class="write-review-btn" (click)="toggleReviewForm()">
                {{ showReviewForm() ? 'Cancel' : 'Write a Review' }}
              </button>

              @if (!isLoggedIn()) {
                <p class="review-login-hint">
                  Please <a [routerLink]="['/auth/login']">sign in</a> to write a review.
                </p>
              }
            </div>

            <!-- Individual Reviews -->
            <div class="reviews-list">
              <!-- Review submission form -->
              @if (showReviewForm()) {
                <div class="review-form">
                  <h5 class="review-form-title">Share your experience</h5>
                  <div class="rating-picker">
                    @for (star of [1,2,3,4,5]; track star) {
                      <button type="button" class="star-pick" (click)="setNewRating(star)" [attr.aria-label]="star + ' star'">
                        <i class="bi" [class.bi-star-fill]="star <= newRating()" [class.bi-star]="star > newRating()"></i>
                      </button>
                    }
                  </div>
                  <textarea class="review-textarea" rows="4" [(ngModel)]="newReviewText"
                            placeholder="What did you like or dislike? How was the fit and quality?"></textarea>
                  <div class="review-form-actions">
                    <button class="submit-review-btn" (click)="submitReview()" [disabled]="submittingReview()">
                      {{ submittingReview() ? 'Submitting...' : 'Submit Review' }}
                    </button>
                  </div>
                </div>
              }

              @if (displayReviews().length === 0) {
                <div class="no-reviews">
                  <i class="bi bi-chat-square-text"></i>
                  <p>No reviews yet — be the first to review this product!</p>
                </div>
              }

              @for (r of displayReviews(); track $index) {
                <div class="review-item">
                  <div class="review-header">
                    <div class="reviewer-info">
                      <div class="reviewer-avatar">{{ r.initials }}</div>
                      <div>
                        <h5 class="reviewer-name">{{ r.name }}</h5>
                        @if (r.verified) {
                          <p class="verified-badge">VERIFIED PURCHASE</p>
                        }
                      </div>
                    </div>
                    <span class="review-date">{{ r.dateLabel }}</span>
                  </div>
                  <div class="stars small">
                    @for (star of [1,2,3,4,5]; track star) {
                      <i class="bi" [class.bi-star-fill]="star <= r.rating" [class.bi-star]="star > r.rating"></i>
                    }
                  </div>
                  <p class="review-text">{{ r.text }}</p>
                </div>
              }
            </div>
          </div>
        </section>
      } @else {
        <div class="error-state">
          <i class="bi bi-exclamation-circle"></i>
          <h3>Product Not Found</h3>
          <p>The product you're looking for doesn't exist or has been removed.</p>
          <button class="back-btn" [routerLink]="['/shop/products']">
            <i class="bi bi-arrow-left"></i>
            Back to Shop
          </button>
        </div>
      }
    </div>

    <!-- Zoom Modal -->
    @if (showZoom()) {
      <div class="zoom-modal" (click)="toggleZoom()">
        <button class="close-zoom" (click)="toggleZoom()">
          <i class="bi bi-x-lg"></i>
        </button>
        @if (selectedImage()) {
          <img [src]="selectedImage()!.imageUrl"
               [alt]="selectedImage()!.altText || product()?.name"
               class="zoomed-image">
        }
      </div>
    }

    <!-- Size Guide Modal -->
    @if (showSizeGuide() && sizeChart()) {
      <div class="size-guide-modal" (click)="closeSizeGuide()" role="dialog" aria-modal="true" aria-labelledby="size-guide-title">
        <div class="size-guide-card" (click)="$event.stopPropagation()">
          <header class="size-guide-header">
            <div>
              <h2 id="size-guide-title">Size Guide</h2>
              <p class="size-guide-sub">{{ sizeChart()!.name }} · all measurements in {{ sizeChart()!.unit === 'cm' ? 'centimeters' : 'inches' }}</p>
            </div>
            <button class="close-size-guide" (click)="closeSizeGuide()" aria-label="Close">
              <i class="bi bi-x-lg"></i>
            </button>
          </header>

          @if (sizeChart()!.description) {
            <p class="size-guide-description">{{ sizeChart()!.description }}</p>
          }

          @if (sizeChart()!.rows.length === 0) {
            <p class="size-guide-empty">No measurements have been entered for this chart yet.</p>
          } @else {
            <div class="size-table-wrap">
              <table class="size-table">
                <thead>
                  <tr>
                    <th>Size</th>
                    <th>Chest</th>
                    <th>Waist</th>
                    <th>Hip</th>
                    <th>Length</th>
                    <th>Sleeve</th>
                  </tr>
                </thead>
                <tbody>
                  @for (row of sizeChart()!.rows; track row.id || row.sizeLabel) {
                    <tr>
                      <td class="size-label">{{ row.sizeLabel }}</td>
                      <td>{{ formatMeasurement(row.chest) }}</td>
                      <td>{{ formatMeasurement(row.waist) }}</td>
                      <td>{{ formatMeasurement(row.hip) }}</td>
                      <td>{{ formatMeasurement(row.length) }}</td>
                      <td>{{ formatMeasurement(row.sleeve) }}</td>
                    </tr>
                  }
                </tbody>
              </table>
            </div>
            <p class="size-guide-note">
              <i class="bi bi-info-circle"></i>
              Measurements are approximate. Refer to the
              <em>how to measure</em> guide for accurate sizing.
            </p>
          }
        </div>
      </div>
    }
  `,
  styles: [`
    /* Base Styles */
    .product-detail-page {
      background: var(--go-bg, #0f0f0e);
      color: var(--go-on-surface, #e5e2e1);
      min-height: calc(100vh - 200px);
      padding: 1rem;
    }

    @media (min-width: 768px) {
      .product-detail-page {
        padding: 1.5rem;
      }
    }

    @media (min-width: 1024px) {
      .product-detail-page {
        padding: 2rem 1rem;
      }
    }

    /* Product Grid */
    .product-grid {
      display: grid;
      /* minmax(0, 1fr) stops a wide child (image/thumbnails) from forcing the
         track wider than the viewport on mobile (horizontal-overflow bug). */
      grid-template-columns: minmax(0, 1fr);
      gap: 1.5rem;
      max-width: 1280px;
      width: 100%;
      margin: 0 auto;
    }

    @media (min-width: 768px) {
      .product-grid {
        gap: 2rem;
      }
    }

    @media (min-width: 1024px) {
      .product-grid {
        grid-template-columns: minmax(0, 7fr) minmax(0, 5fr);
        align-items: start;
        gap: 3rem;
      }
    }

    /* Image Gallery */
    .image-gallery-section {
      width: 100%;
      min-width: 0;
    }

    .gallery-container {
      display: flex;
      flex-direction: column-reverse;
      gap: 1rem;
      min-width: 0;
    }

    @media (min-width: 1024px) {
      .gallery-container {
        flex-direction: row;
      }
    }

    .thumbnails-column {
      display: flex;
      gap: 0.75rem;
      overflow-x: auto;
      -ms-overflow-style: none;
      scrollbar-width: none;
      min-width: 0;
      max-width: 100%;
    }

    .thumbnails-column::-webkit-scrollbar {
      display: none;
    }

    @media (min-width: 1024px) {
      .thumbnails-column {
        flex-direction: column;
        width: 80px;
        flex-shrink: 0;
        overflow-y: auto;
      }
    }

    .thumbnail-button {
      flex-shrink: 0;
      width: 80px;
      height: 80px;
      border-radius: 0.5rem;
      border: 2px solid transparent;
      overflow: hidden;
      cursor: pointer;
      background: none;
      padding: 0;
      transition: border-color 0.2s;
    }

    .thumbnail-button:hover {
      border-color: var(--go-outline, #99907c);
    }

    .thumbnail-button.active {
      border-color: var(--go-gold, #f2ca50);
    }

    .thumbnail-image {
      width: 100%;
      height: 100%;
      background-size: cover;
      background-position: center;
    }

    .main-image-wrapper {
      flex: 1;
      background: var(--go-surface-low, #1c1b1b);
      border: 1px solid var(--go-outline-variant, #4d4635);
      border-radius: 0.5rem;
      overflow: hidden;
      aspect-ratio: auto;
      position: relative;
      box-shadow: 0 20px 60px rgba(0, 0, 0, 0.5);
      width: 100%;
      max-width: 100%;
    }

    /* Mobile Image Sizing */
    @media (max-width: 640px) {
      .main-image-wrapper {
        /* Defined ratio so the image sizes by width and never stretches tall
           or overflows; flex:none stops it growing in the column flex. */
        flex: none;
        aspect-ratio: 3 / 4;
        width: 100%;
        max-width: 100%;
      }
    }

    /* Tablet Image Sizing */
    @media (min-width: 641px) and (max-width: 1023px) {
      .main-image-wrapper {
        aspect-ratio: 1/1.2;
      }
    }

    /* Desktop Image Sizing */
    @media (min-width: 1024px) {
      .main-image-wrapper {
        aspect-ratio: 3/4;
      }
    }

    .main-image-container {
      width: 100%;
      height: 100%;
      position: relative;
      cursor: zoom-in;
      overflow: hidden;
    }

    .main-image {
      width: 100%;
      height: 100%;
      background-size: cover;
      background-position: center;
      background-repeat: no-repeat;
      transition: transform 0.6s cubic-bezier(0.4, 0, 0.2, 1);
    }

    .main-image-container:hover .main-image {
      transform: scale(1.08);
    }

    .zoom-button-container {
      position: absolute;
      top: 1rem;
      right: 1rem;
      display: flex;
      flex-direction: column;
      gap: 0.5rem;
    }

    .zoom-button {
      width: 48px;
      height: 48px;
      background: rgba(15, 15, 14, 0.7);
      backdrop-filter: blur(6px);
      border: 1px solid var(--go-hairline, rgba(242,202,80,.12));
      border-radius: 50%;
      display: flex;
      align-items: center;
      justify-content: center;
      cursor: pointer;
      box-shadow: 0 4px 12px rgba(0, 0, 0, 0.4);
      font-size: 1.25rem;
      color: var(--go-gold, #f2ca50);
      transition: all 0.2s;
    }

    .zoom-button:hover {
      transform: scale(1.1);
      background: var(--go-gold, #f2ca50);
      color: var(--go-on-gold, #3c2f00);
    }

    .no-image {
      width: 100%;
      height: 100%;
      display: flex;
      flex-direction: column;
      align-items: center;
      justify-content: center;
      color: var(--go-on-surface-faint, rgba(208,197,175,.6));
    }

    .no-image i {
      font-size: 4rem;
      margin-bottom: 1rem;
    }

    /* Product Info Section */
    .product-info-section {
      width: 100%;
      min-width: 0;
    }

    @media (min-width: 1024px) {
      .product-info-sticky {
        position: sticky;
        top: 6rem;
      }
    }

    .product-header {
      margin-bottom: 2rem;
    }

    .rating-section {
      display: flex;
      align-items: center;
      gap: 0.5rem;
      margin-bottom: 0.5rem;
    }

    .stars {
      display: flex;
      gap: 2px;
      color: var(--go-gold, #f2ca50);
    }

    .stars.small i {
      font-size: 1rem;
    }

    .stars.large i {
      font-size: 1.25rem;
    }

    .review-count {
      font-size: 0.75rem;
      color: var(--go-on-surface-variant, #d0c5af);
      font-weight: 600;
      letter-spacing: 0.05em;
    }

    .product-title {
      font-size: 2rem;
      font-weight: 700;
      font-style: italic;
      color: var(--go-on-surface, #e5e2e1);
      line-height: 1.15;
      letter-spacing: -0.02em;
      margin-bottom: 0.75rem;
      font-family: var(--go-font-display, 'Playfair Display', Georgia, serif);
      word-break: break-word;
      overflow-wrap: break-word;
    }

    @media (min-width: 768px) {
      .product-title {
        font-size: 2rem;
      }
    }

    @media (min-width: 1024px) {
      .product-title {
        font-size: 2.5rem;
        letter-spacing: -0.03em;
      }
    }

    .pricing {
      display: flex;
      align-items: baseline;
      gap: 0.75rem;
      flex-wrap: wrap;
    }

    .current-price {
      font-size: 1.75rem;
      font-weight: 700;
      color: var(--go-gold, #f2ca50);
      font-family: var(--go-font-display, 'Playfair Display', Georgia, serif);
    }

    .original-price {
      font-size: 1.125rem;
      color: var(--go-on-surface-faint, rgba(208,197,175,.6));
      text-decoration: line-through;
    }

    .save-badge {
      background: var(--go-gold-soft, rgba(242,202,80,.1));
      color: var(--go-gold, #f2ca50);
      border: 1px solid var(--go-hairline, rgba(242,202,80,.12));
      font-size: 0.75rem;
      font-weight: 700;
      text-transform: uppercase;
      letter-spacing: 0.05em;
      padding: 0.25rem 0.5rem;
      border-radius: 0.25rem;
    }

    .promo-badge {
      display: inline-flex;
      align-items: center;
      gap: 0.5rem;
      margin-bottom: 1.25rem;
      padding: 0.5rem 0.85rem;
      background: var(--go-surface-container, #1a1918);
      border: 1px dashed var(--go-outline, #99907c);
      border-radius: 0.5rem;
      color: var(--go-gold, #f2ca50);
      font-size: 0.875rem;
    }

    .promo-badge strong { color: var(--go-primary-fixed, #ffe088); }

    .promo-badge i { font-size: 1rem; }

    .product-description {
      color: var(--go-on-surface-variant, #d0c5af);
      line-height: 1.6;
      margin-bottom: 2rem;
      font-style: italic;
      font-weight: 300;
    }

    /* Selection Sections */
    .selection-section {
      margin-bottom: 2rem;
    }

    .section-header {
      display: flex;
      justify-content: space-between;
      align-items: center;
      margin-bottom: 1rem;
    }

    .section-label {
      font-size: 0.75rem;
      font-weight: 700;
      text-transform: uppercase;
      letter-spacing: 0.15em;
      color: var(--go-on-surface-variant, #d0c5af);
    }

    .size-guide-link {
      background: none;
      border: none;
      color: var(--go-gold, #f2ca50);
      font-size: 0.75rem;
      font-weight: 600;
      text-transform: uppercase;
      letter-spacing: 0.08em;
      cursor: pointer;
    }

    .size-guide-link:hover {
      text-decoration: underline;
    }

    /* Color Options */
    .color-options {
      display: flex;
      gap: 0.75rem;
    }

    .color-swatch {
      width: 36px;
      height: 36px;
      border-radius: 50%;
      border: 2px solid transparent;
      cursor: pointer;
      transition: all 0.2s;
      position: relative;
    }

    .color-swatch:hover {
      transform: scale(1.1);
    }

    .color-swatch.active {
      border-color: var(--go-gold, #f2ca50);
      box-shadow: 0 0 0 2px var(--go-bg, #0f0f0e), 0 0 0 4px var(--go-gold, #f2ca50);
    }

    /* Size Options */
    .size-options {
      display: grid;
      grid-template-columns: repeat(auto-fill, minmax(88px, 1fr));
      gap: 0.5rem;
    }

    .size-button {
      min-height: 56px;
      display: flex;
      flex-direction: column;
      align-items: center;
      justify-content: center;
      gap: 0.15rem;
      padding: 0.4rem 0.5rem;
      border-radius: 0.25rem;
      border: 1px solid var(--go-outline-variant, #4d4635);
      background: var(--go-surface-container, #1a1918);
      font-size: 0.875rem;
      font-weight: 600;
      color: var(--go-on-surface, #e5e2e1);
      cursor: pointer;
      transition: all 0.2s;
      position: relative;
      overflow: hidden;
    }

    .size-button .pack-name { line-height: 1; }
    .size-button .pack-price {
      font-size: 0.75rem;
      font-weight: 700;
      color: var(--go-gold, #f2ca50);
      line-height: 1;
    }
    .size-button.active .pack-price { color: var(--go-gold, #f2ca50); }

    .price-unit {
      font-size: 0.95rem;
      color: var(--go-on-surface-variant, #d0c5af);
      font-weight: 500;
    }

    .size-button:hover:not(.disabled) {
      border-color: var(--go-gold, #f2ca50);
      color: var(--go-gold, #f2ca50);
    }

    .size-button.active {
      border: 1px solid var(--go-gold, #f2ca50);
      background: var(--go-gold-soft, rgba(242,202,80,.1));
      color: var(--go-gold, #f2ca50);
      font-weight: 700;
    }

    .size-button.disabled {
      background: var(--go-surface-dim, #0c0c0b);
      color: var(--go-on-surface-faint, rgba(208,197,175,.6));
      cursor: not-allowed;
      opacity: 0.5;
    }

    .strikethrough {
      position: absolute;
      top: 50%;
      left: 0;
      right: 0;
      height: 1px;
      background: var(--go-outline, #99907c);
      transform: rotate(-45deg);
    }

    /* Stock & Quantity */
    .stock-quantity-section {
      display: flex;
      flex-direction: column;
      gap: 1rem;
      margin-bottom: 2rem;
    }

    .stock-status {
      display: flex;
      align-items: center;
      gap: 0.5rem;
      font-size: 0.875rem;
      font-weight: 500;
      color: var(--go-success, #7fce8c);
    }

    .stock-status i {
      font-size: 1rem;
    }

    .quantity-selector {
      display: flex;
      align-items: center;
      gap: 0.5rem;
      width: fit-content;
    }

    .qty-btn {
      width: 40px;
      height: 40px;
      border: 1px solid var(--go-outline-variant, #4d4635);
      background: var(--go-surface-container, #1a1918);
      border-radius: 0.25rem;
      display: flex;
      align-items: center;
      justify-content: center;
      cursor: pointer;
      transition: all 0.2s;
      font-size: 1.125rem;
      color: var(--go-on-surface-variant, #d0c5af);
    }

    .qty-btn:hover:not(:disabled) {
      background: var(--go-surface-high, #242321);
      border-color: var(--go-gold, #f2ca50);
      color: var(--go-gold, #f2ca50);
    }

    .qty-btn:disabled {
      opacity: 0.4;
      cursor: not-allowed;
    }

    .qty-input {
      width: 60px;
      height: 40px;
      border: 1px solid var(--go-outline-variant, #4d4635);
      background: var(--go-surface-container, #1a1918);
      border-radius: 0.25rem;
      text-align: center;
      font-size: 1rem;
      font-weight: 600;
      color: var(--go-on-surface, #e5e2e1);
    }

    .qty-input:focus {
      outline: none;
      border-color: var(--go-gold, #f2ca50);
      box-shadow: 0 0 0 3px var(--go-gold-soft, rgba(242,202,80,.1));
    }

    /* Action Buttons */
    .action-buttons {
      display: flex;
      gap: 1rem;
      margin-bottom: 2rem;
    }

    .add-to-cart-btn {
      flex: 1;
      height: 56px;
      background: var(--go-gold, #f2ca50);
      color: var(--go-on-gold, #3c2f00);
      border: none;
      border-radius: 0.25rem;
      font-size: 0.8125rem;
      font-weight: 700;
      text-transform: uppercase;
      letter-spacing: 0.15em;
      display: flex;
      align-items: center;
      justify-content: center;
      gap: 0.5rem;
      cursor: pointer;
      transition: all 0.3s cubic-bezier(0.4, 0, 0.2, 1);
      box-shadow: 0 8px 24px rgba(0, 0, 0, 0.4);
    }

    .add-to-cart-btn:hover:not(:disabled) {
      filter: brightness(1.1);
      transform: translateY(-2px);
      box-shadow: 0 12px 32px rgba(242, 202, 80, 0.2);
    }

    .add-to-cart-btn:disabled {
      opacity: 0.5;
      cursor: not-allowed;
    }

    /* Notify Me (replaces Add to Cart when out of stock) */
    .notify-me-btn {
      flex: 1;
      height: 56px;
      background: transparent;
      color: var(--go-gold, #f2ca50);
      border: 1px solid var(--go-gold, #f2ca50);
      border-radius: 0.25rem;
      font-size: 0.8125rem;
      font-weight: 700;
      text-transform: uppercase;
      letter-spacing: 0.15em;
      display: flex;
      align-items: center;
      justify-content: center;
      gap: 0.5rem;
      cursor: pointer;
      transition: all 0.3s cubic-bezier(0.4, 0, 0.2, 1);
    }

    .notify-me-btn:hover:not(:disabled) {
      background: var(--go-gold, #f2ca50);
      color: var(--go-on-gold, #3c2f00);
      transform: translateY(-2px);
    }

    .notify-me-btn:disabled {
      background: var(--go-surface-container, #1a1918);
      border-color: var(--go-outline-variant, #4d4635);
      color: var(--go-success, #7fce8c);
      opacity: 1;
      cursor: default;
    }

    .notify-me-btn i {
      font-size: 1.125rem;
    }

    /* Notify Me Modal */
    .notify-modal-overlay {
      position: fixed;
      inset: 0;
      background: rgba(8, 8, 7, 0.75);
      backdrop-filter: blur(4px);
      display: flex;
      align-items: center;
      justify-content: center;
      padding: 1rem;
      z-index: 2000;
      animation: notify-fade-in 0.2s ease-out;
    }

    @keyframes notify-fade-in {
      from { opacity: 0; }
      to   { opacity: 1; }
    }

    .notify-modal {
      position: relative;
      background: var(--go-surface-container, #1a1918);
      border: 1px solid var(--go-outline-variant, #4d4635);
      border-radius: 0.5rem;
      padding: 2rem 1.75rem 1.75rem;
      max-width: 420px;
      width: 100%;
      box-shadow: 0 24px 64px rgba(0, 0, 0, 0.6);
      text-align: center;
      animation: notify-slide-in 0.25s cubic-bezier(0.4, 0, 0.2, 1);
    }

    @keyframes notify-slide-in {
      from { opacity: 0; transform: translateY(20px) scale(0.96); }
      to   { opacity: 1; transform: translateY(0) scale(1); }
    }

    .notify-close {
      position: absolute;
      top: 0.75rem;
      right: 0.75rem;
      width: 36px;
      height: 36px;
      background: var(--go-surface-high, #242321);
      border: none;
      border-radius: 50%;
      color: var(--go-on-surface-variant, #d0c5af);
      cursor: pointer;
      display: flex;
      align-items: center;
      justify-content: center;
      transition: all 0.15s ease;
    }

    .notify-close:hover {
      background: var(--go-surface-highest, #353534);
      color: var(--go-gold, #f2ca50);
    }

    .notify-icon {
      width: 64px;
      height: 64px;
      margin: 0 auto 1rem;
      background: var(--go-gold-soft, rgba(242,202,80,.1));
      border: 1px solid var(--go-hairline, rgba(242,202,80,.12));
      color: var(--go-gold, #f2ca50);
      border-radius: 50%;
      display: flex;
      align-items: center;
      justify-content: center;
      font-size: 1.75rem;
    }

    .notify-modal h3 {
      margin: 0 0 0.5rem;
      font-size: 1.375rem;
      font-weight: 700;
      font-family: var(--go-font-display, 'Playfair Display', Georgia, serif);
      font-style: italic;
      color: var(--go-on-surface, #e5e2e1);
    }

    .notify-subtitle {
      margin: 0 0 1.5rem;
      font-size: 0.9375rem;
      color: var(--go-on-surface-variant, #d0c5af);
      line-height: 1.5;
    }

    .notify-subtitle strong { color: var(--go-gold, #f2ca50); }

    .notify-input {
      width: 100%;
      height: 48px;
      padding: 0 1rem;
      background: var(--go-surface-low, #1c1b1b);
      border: 1px solid var(--go-outline-variant, #4d4635);
      border-radius: 0.25rem;
      font-size: 0.9375rem;
      color: var(--go-on-surface, #e5e2e1);
      transition: border-color 0.15s ease, box-shadow 0.15s ease;
      margin-bottom: 0.875rem;
      outline: none;
    }

    .notify-input:focus {
      border-color: var(--go-gold, #f2ca50);
      box-shadow: 0 0 0 4px var(--go-gold-soft, rgba(242,202,80,.1));
    }

    .notify-submit {
      width: 100%;
      height: 48px;
      background: var(--go-gold, #f2ca50);
      color: var(--go-on-gold, #3c2f00);
      border: none;
      border-radius: 0.25rem;
      font-size: 0.8125rem;
      font-weight: 700;
      text-transform: uppercase;
      letter-spacing: 0.12em;
      cursor: pointer;
      display: flex;
      align-items: center;
      justify-content: center;
      gap: 0.5rem;
      transition: all 0.2s ease;
    }

    .notify-submit:hover:not(:disabled) {
      transform: translateY(-1px);
      filter: brightness(1.1);
    }

    .notify-submit:disabled {
      opacity: 0.6;
      cursor: not-allowed;
    }

    .wishlist-btn {
      width: 56px;
      height: 56px;
      background: var(--go-surface-container, #1a1918);
      color: var(--go-on-surface, #e5e2e1);
      border: 1px solid var(--go-outline-variant, #4d4635);
      border-radius: 0.25rem;
      display: flex;
      align-items: center;
      justify-content: center;
      font-size: 1.5rem;
      cursor: pointer;
      transition: all 0.2s;
    }

    .wishlist-btn:hover {
      border-color: var(--go-gold, #f2ca50);
      color: var(--go-gold, #f2ca50);
    }

    .wishlist-btn .bi-heart-fill {
      color: var(--go-gold, #f2ca50);
    }

    /* Expandable Sections */
    .expandable-sections {
      border-top: 1px solid var(--go-outline-variant, #4d4635);
      padding-top: 1.5rem;
    }

    .expandable-section {
      border-bottom: 1px solid var(--go-hairline, rgba(242,202,80,.12));
      padding-bottom: 1rem;
      margin-bottom: 1rem;
    }

    .section-toggle {
      width: 100%;
      display: flex;
      justify-content: space-between;
      align-items: center;
      background: none;
      border: none;
      padding: 0;
      cursor: pointer;
      color: var(--go-on-surface, #e5e2e1);
    }

    .section-toggle:hover .toggle-title,
    .section-toggle:hover i {
      color: var(--go-gold, #f2ca50);
    }

    .toggle-title {
      font-size: 1rem;
      font-weight: 700;
      font-family: var(--go-font-display, 'Playfair Display', Georgia, serif);
      transition: color 0.2s;
    }

    .section-toggle i {
      font-size: 1.25rem;
      color: var(--go-gold, #f2ca50);
      transition: color 0.2s;
    }

    .section-content {
      margin-top: 1rem;
      color: var(--go-on-surface-variant, #d0c5af);
      font-size: 0.875rem;
      line-height: 1.6;
    }

    .content-subtitle {
      font-weight: 600;
      color: var(--go-on-surface, #e5e2e1);
      margin-top: 1rem;
      margin-bottom: 0.5rem;
    }

    .feature-list {
      list-style: none;
      padding: 0;
      margin: 0;
    }

    .feature-list li {
      padding: 0.25rem 0;
      padding-left: 1rem;
      position: relative;
    }

    .feature-list li::before {
      content: "•";
      position: absolute;
      left: 0;
      color: var(--go-gold, #f2ca50);
      font-weight: 700;
    }

    /* Complete the Look */
    .complete-look-section {
      max-width: 1280px;
      margin: 6rem auto 0;
    }

    .section-header-row {
      display: flex;
      justify-content: space-between;
      align-items: flex-end;
      margin-bottom: 2rem;
    }

    .section-title {
      font-size: 1.875rem;
      font-weight: 700;
      font-style: italic;
      font-family: var(--go-font-display, 'Playfair Display', Georgia, serif);
      color: var(--go-on-surface, #e5e2e1);
      letter-spacing: 0.01em;
      margin-bottom: 0.5rem;
    }

    .section-subtitle {
      color: var(--go-on-surface-variant, #d0c5af);
      font-size: 0.875rem;
      font-style: italic;
    }

    .carousel-controls {
      display: flex;
      gap: 0.5rem;
    }

    .carousel-btn {
      width: 40px;
      height: 40px;
      border-radius: 50%;
      border: 1px solid var(--go-outline-variant, #4d4635);
      background: var(--go-surface-container, #1a1918);
      color: var(--go-on-surface, #e5e2e1);
      display: flex;
      align-items: center;
      justify-content: center;
      cursor: pointer;
      transition: all 0.2s;
    }

    .carousel-btn:hover {
      background: var(--go-surface-high, #242321);
      border-color: var(--go-gold, #f2ca50);
      color: var(--go-gold, #f2ca50);
    }

    .related-products-grid {
      display: grid;
      grid-template-columns: repeat(2, 1fr);
      gap: 1.5rem;
    }

    @media (min-width: 768px) {
      .related-products-grid {
        grid-template-columns: repeat(4, 1fr);
      }
    }

    .related-product-card {
      position: relative;
    }

    .related-image-wrapper {
      position: relative;
      aspect-ratio: 3/4;
      border-radius: 0.5rem;
      overflow: hidden;
      background: var(--go-surface-low, #1c1b1b);
      border: 1px solid var(--go-outline-variant, #4d4635);
      margin-bottom: 1rem;
      cursor: pointer;
      box-shadow: 0 2px 8px rgba(0, 0, 0, 0.3);
      transition: box-shadow 0.3s cubic-bezier(0.4, 0, 0.2, 1), border-color 0.3s;
    }

    .related-image-wrapper:hover {
      box-shadow: 0 20px 60px rgba(0, 0, 0, 0.5);
      border-color: var(--go-hairline, rgba(242,202,80,.12));
    }

    .related-image {
      width: 100%;
      height: 100%;
      background-size: cover;
      background-position: center;
      transition: transform 0.6s cubic-bezier(0.4, 0, 0.2, 1);
    }

    .related-product-card:hover .related-image {
      transform: scale(1.06);
    }

    .quick-add-btn {
      position: absolute;
      bottom: 1rem;
      right: 1rem;
      width: 40px;
      height: 40px;
      background: var(--go-gold, #f2ca50);
      color: var(--go-on-gold, #3c2f00);
      border: none;
      border-radius: 0.25rem;
      display: flex;
      align-items: center;
      justify-content: center;
      opacity: 0;
      transform: translateY(0.5rem);
      transition: all 0.3s;
      box-shadow: 0 8px 24px rgba(0, 0, 0, 0.4);
      cursor: pointer;
    }

    .related-product-card:hover .quick-add-btn {
      opacity: 1;
      transform: translateY(0);
    }

    .related-no-image {
      width: 100%;
      height: 100%;
      display: flex;
      align-items: center;
      justify-content: center;
      color: var(--go-on-surface-faint, rgba(208,197,175,.6));
      font-size: 2rem;
    }

    .related-name {
      font-size: 1.125rem;
      font-weight: 600;
      font-family: var(--go-font-display, 'Playfair Display', Georgia, serif);
      color: var(--go-on-surface, #e5e2e1);
      margin-bottom: 0.25rem;
      cursor: pointer;
      transition: color 0.2s;
    }

    .related-name:hover {
      color: var(--go-gold, #f2ca50);
    }

    .related-price {
      color: var(--go-gold, #f2ca50);
      font-family: var(--go-font-display, 'Playfair Display', Georgia, serif);
      font-size: 1rem;
      margin: 0;
    }

    /* Reviews Section */
    .reviews-section {
      max-width: 1280px;
      margin: 6rem auto 0;
      padding-top: 6rem;
      border-top: 1px solid var(--go-outline-variant, #4d4635);
    }

    .reviews-grid {
      display: grid;
      grid-template-columns: 1fr;
      gap: 4rem;
    }

    @media (min-width: 1024px) {
      .reviews-grid {
        grid-template-columns: 1fr 2fr;
      }
    }

    .review-summary {
      display: flex;
      flex-direction: column;
      gap: 1.5rem;
    }

    .summary-title {
      font-size: 1.875rem;
      font-weight: 700;
      font-style: italic;
      font-family: var(--go-font-display, 'Playfair Display', Georgia, serif);
      color: var(--go-on-surface, #e5e2e1);
      letter-spacing: 0.01em;
    }

    .rating-display {
      display: flex;
      align-items: center;
      gap: 1rem;
    }

    .rating-number {
      font-size: 3rem;
      font-weight: 700;
      font-family: var(--go-font-display, 'Playfair Display', Georgia, serif);
      color: var(--go-gold, #f2ca50);
      line-height: 1;
    }

    .review-count-text {
      color: var(--go-on-surface-variant, #d0c5af);
      font-size: 0.875rem;
      font-weight: 500;
      margin-top: 0.25rem;
    }

    .rating-breakdown {
      display: flex;
      flex-direction: column;
      gap: 0.75rem;
    }

    .rating-bar-row {
      display: flex;
      align-items: center;
      gap: 0.75rem;
    }

    .rating-num {
      font-size: 0.875rem;
      color: var(--go-on-surface-variant, #d0c5af);
      width: 8px;
    }

    .bar-bg {
      flex: 1;
      height: 8px;
      background: var(--go-surface-high, #242321);
      border-radius: 9999px;
      overflow: hidden;
    }

    .bar-fill {
      height: 100%;
      background: var(--go-gold, #f2ca50);
      border-radius: 9999px;
      transition: width 0.3s;
    }

    .rating-percent {
      font-size: 0.875rem;
      color: var(--go-on-surface-variant, #d0c5af);
      width: 32px;
      text-align: right;
    }

    .write-review-btn {
      width: 100%;
      height: 48px;
      border: 1px solid var(--go-gold, #f2ca50);
      background: transparent;
      border-radius: 0.25rem;
      font-weight: 700;
      text-transform: uppercase;
      letter-spacing: 0.12em;
      font-size: 0.8125rem;
      color: var(--go-gold, #f2ca50);
      cursor: pointer;
      transition: all 0.2s;
    }

    .write-review-btn:hover {
      background: var(--go-gold, #f2ca50);
      color: var(--go-on-gold, #3c2f00);
    }

    .review-login-hint {
      margin: 0.75rem 0 0;
      font-size: 0.8125rem;
      color: var(--go-on-surface-variant, #d0c5af);
      text-align: center;
    }

    .review-login-hint a {
      color: var(--go-gold, #f2ca50);
      font-weight: 600;
      text-decoration: none;
    }

    .no-reviews {
      display: flex;
      flex-direction: column;
      align-items: center;
      gap: 0.5rem;
      padding: 2.5rem 1rem;
      background: var(--go-surface-container, #1a1918);
      border: 1px dashed var(--go-outline-variant, #4d4635);
      border-radius: 0.5rem;
      color: var(--go-on-surface-variant, #d0c5af);
      text-align: center;
    }

    .no-reviews i {
      font-size: 1.75rem;
      color: var(--go-gold, #f2ca50);
      opacity: 0.7;
    }

    .no-reviews p {
      margin: 0;
      font-size: 0.9375rem;
    }

    /* Review submission form */
    .review-form {
      background: var(--go-surface-container, #1a1918);
      border: 1px solid var(--go-outline-variant, #4d4635);
      border-radius: 0.5rem;
      padding: 1.25rem;
    }

    .review-form-title {
      margin: 0 0 0.75rem;
      font-weight: 700;
      font-family: var(--go-font-display, 'Playfair Display', Georgia, serif);
      font-style: italic;
      font-size: 1.125rem;
      color: var(--go-on-surface, #e5e2e1);
    }

    .rating-picker {
      display: flex;
      gap: 0.375rem;
      margin-bottom: 0.875rem;
    }

    .star-pick {
      background: none;
      border: none;
      padding: 0;
      cursor: pointer;
      font-size: 1.5rem;
      line-height: 1;
      color: var(--go-gold, #f2ca50);
    }

    .review-textarea {
      width: 100%;
      background: var(--go-surface-low, #1c1b1b);
      color: var(--go-on-surface, #e5e2e1);
      border: 1px solid var(--go-outline-variant, #4d4635);
      border-radius: 0.25rem;
      padding: 0.75rem;
      font-size: 0.9375rem;
      resize: vertical;
      font-family: inherit;
    }

    .review-textarea::placeholder {
      color: var(--go-on-surface-faint, rgba(208,197,175,.6));
    }

    .review-textarea:focus {
      outline: none;
      border-color: var(--go-gold, #f2ca50);
      box-shadow: 0 0 0 3px var(--go-gold-soft, rgba(242,202,80,.1));
    }

    .review-form-actions {
      display: flex;
      justify-content: flex-end;
      margin-top: 0.875rem;
    }

    .submit-review-btn {
      height: 44px;
      padding: 0 1.5rem;
      border: none;
      border-radius: 0.25rem;
      background: var(--go-gold, #f2ca50);
      color: var(--go-on-gold, #3c2f00);
      font-weight: 700;
      text-transform: uppercase;
      letter-spacing: 0.1em;
      font-size: 0.8125rem;
      cursor: pointer;
      transition: opacity 0.2s;
    }

    .submit-review-btn:disabled {
      opacity: 0.6;
      cursor: not-allowed;
    }

    .reviews-list {
      display: flex;
      flex-direction: column;
      gap: 2.5rem;
    }

    .review-item {
      display: flex;
      flex-direction: column;
      gap: 1rem;
    }

    .review-header {
      display: flex;
      justify-content: space-between;
      align-items: flex-start;
    }

    .reviewer-info {
      display: flex;
      gap: 0.75rem;
      align-items: center;
    }

    .reviewer-avatar {
      width: 40px;
      height: 40px;
      border-radius: 50%;
      background: var(--go-gold-soft, rgba(242,202,80,.1));
      border: 1px solid var(--go-hairline, rgba(242,202,80,.12));
      color: var(--go-gold, #f2ca50);
      display: flex;
      align-items: center;
      justify-content: center;
      font-weight: 700;
      font-size: 0.875rem;
    }

    .reviewer-name {
      font-size: 0.875rem;
      font-weight: 700;
      color: var(--go-on-surface, #e5e2e1);
      margin: 0;
    }

    .verified-badge {
      font-size: 0.75rem;
      color: var(--go-gold, #f2ca50);
      font-weight: 600;
      letter-spacing: 0.05em;
      margin: 0;
    }

    .review-date {
      font-size: 0.75rem;
      color: var(--go-on-surface-faint, rgba(208,197,175,.6));
    }

    .review-text {
      color: var(--go-on-surface-variant, #d0c5af);
      line-height: 1.6;
      margin: 0;
    }

    .helpful-btn {
      display: flex;
      align-items: center;
      gap: 0.375rem;
      background: none;
      border: none;
      font-size: 0.75rem;
      font-weight: 700;
      color: var(--go-on-surface-faint, rgba(208,197,175,.6));
      cursor: pointer;
      transition: color 0.2s;
    }

    .helpful-btn:hover {
      color: var(--go-gold, #f2ca50);
    }

    .view-all-btn {
      background: none;
      border: none;
      color: var(--go-gold, #f2ca50);
      font-weight: 700;
      display: flex;
      align-items: center;
      gap: 0.5rem;
      cursor: pointer;
      padding: 0;
      font-size: 1rem;
    }

    .view-all-btn:hover {
      text-decoration: underline;
    }

    /* Loading & Error States */
    .loading-container,
    .error-state {
      display: flex;
      flex-direction: column;
      align-items: center;
      justify-content: center;
      min-height: 400px;
      text-align: center;
      padding: 2rem;
    }

    .spinner {
      width: 48px;
      height: 48px;
      border: 4px solid var(--go-surface-high, #242321);
      border-top-color: var(--go-gold, #f2ca50);
      border-radius: 50%;
      animation: spin 0.8s linear infinite;
    }

    .spinner-sm {
      width: 16px;
      height: 16px;
      border: 2px solid rgba(60,47,0,0.3);
      border-top-color: var(--go-on-gold, #3c2f00);
      border-radius: 50%;
      animation: spin 0.6s linear infinite;
    }

    @keyframes spin {
      to { transform: rotate(360deg); }
    }

    .error-state i {
      font-size: 4rem;
      color: var(--go-gold, #f2ca50);
      opacity: 0.7;
      margin-bottom: 1rem;
    }

    .error-state h3 {
      color: var(--go-on-surface, #e5e2e1);
      font-weight: 700;
      font-family: var(--go-font-display, 'Playfair Display', Georgia, serif);
      font-style: italic;
      margin-bottom: 0.5rem;
    }

    .error-state p {
      color: var(--go-on-surface-variant, #d0c5af);
      margin-bottom: 1.5rem;
    }

    .back-btn {
      display: flex;
      align-items: center;
      gap: 0.5rem;
      background: var(--go-gold, #f2ca50);
      color: var(--go-on-gold, #3c2f00);
      border: none;
      padding: 0.75rem 1.5rem;
      border-radius: 0.25rem;
      font-weight: 700;
      text-transform: uppercase;
      letter-spacing: 0.1em;
      font-size: 0.8125rem;
      cursor: pointer;
      transition: all 0.2s;
    }

    .back-btn:hover {
      filter: brightness(1.1);
    }

    /* Zoom Modal */
    .zoom-modal {
      position: fixed;
      top: 0;
      left: 0;
      right: 0;
      bottom: 0;
      background: rgba(0, 0, 0, 0.95);
      z-index: 2000;
      display: flex;
      align-items: center;
      justify-content: center;
      padding: 2rem;
      animation: fadeIn 0.3s ease;
    }

    .close-zoom {
      position: absolute;
      top: 2rem;
      right: 2rem;
      width: 48px;
      height: 48px;
      background: var(--go-gold, #f2ca50);
      border: none;
      border-radius: 50%;
      display: flex;
      align-items: center;
      justify-content: center;
      cursor: pointer;
      font-size: 1.5rem;
      color: var(--go-on-gold, #3c2f00);
      transition: all 0.2s;
      z-index: 2001;
    }

    .close-zoom:hover {
      transform: scale(1.1);
    }

    .zoomed-image {
      max-width: 90vw;
      max-height: 90vh;
      object-fit: contain;
    }

    @keyframes fadeIn {
      from { opacity: 0; }
      to { opacity: 1; }
    }

    /* Responsive */
    @media (max-width: 1023px) {
      .product-detail-page {
        padding: 1rem;
      }

      .product-title {
        font-size: 1.75rem;
      }

      .section-title {
        font-size: 1.25rem;
      }
    }

    /* Size Guide Modal */
    .size-guide-modal {
      position: fixed;
      inset: 0;
      background: rgba(8, 8, 7, 0.8);
      display: flex;
      align-items: center;
      justify-content: center;
      z-index: 1500;
      padding: 1rem;
      animation: fadeIn 0.2s ease;
    }
    .size-guide-card {
      background: var(--go-surface-container, #1a1918);
      border: 1px solid var(--go-outline-variant, #4d4635);
      border-radius: 8px;
      max-width: 720px;
      width: 100%;
      max-height: 90vh;
      overflow-y: auto;
      box-shadow: 0 25px 80px rgba(0, 0, 0, 0.6);
      animation: fadeIn 0.2s ease;
    }
    .size-guide-header {
      display: flex;
      justify-content: space-between;
      align-items: flex-start;
      padding: 1.25rem 1.5rem 0.875rem;
      border-bottom: 1px solid var(--go-outline-variant, #4d4635);
      gap: 1rem;
    }
    .size-guide-header h2 {
      margin: 0 0 0.25rem;
      font-size: 1.375rem;
      font-family: var(--go-font-display, 'Playfair Display', Georgia, serif);
      font-style: italic;
      color: var(--go-on-surface, #e5e2e1);
    }
    .size-guide-sub {
      margin: 0;
      font-size: 0.8125rem;
      color: var(--go-on-surface-variant, #d0c5af);
    }
    .close-size-guide {
      width: 36px; height: 36px;
      border: none; background: transparent;
      color: var(--go-on-surface-variant, #d0c5af);
      border-radius: 4px;
      cursor: pointer;
      display: flex; align-items: center; justify-content: center;
      transition: all 0.15s ease;
    }
    .close-size-guide:hover { background: var(--go-surface-high, #242321); color: var(--go-gold, #f2ca50); }
    .close-size-guide i { font-size: 1rem; }

    .size-guide-description {
      margin: 1rem 1.5rem 0;
      padding: 0.75rem 1rem;
      background: var(--go-surface-low, #1c1b1b);
      border-left: 3px solid var(--go-gold, #f2ca50);
      border-radius: 0 4px 4px 0;
      font-size: 0.875rem;
      color: var(--go-on-surface-variant, #d0c5af);
      line-height: 1.55;
      white-space: pre-wrap;
    }

    .size-guide-empty {
      margin: 1.5rem;
      padding: 1.25rem;
      background: var(--go-surface-low, #1c1b1b);
      border-radius: 6px;
      color: var(--go-on-surface-faint, rgba(208,197,175,.6));
      text-align: center;
      font-size: 0.9375rem;
    }

    .size-table-wrap {
      margin: 1rem 1.5rem 0;
      overflow-x: auto;
      border: 1px solid var(--go-outline-variant, #4d4635);
      border-radius: 6px;
    }
    .size-table {
      width: 100%;
      border-collapse: separate;
      border-spacing: 0;
      font-size: 0.9375rem;
    }
    .size-table thead th {
      background: var(--go-surface-high, #242321);
      color: var(--go-on-surface-variant, #d0c5af);
      font-weight: 600;
      padding: 0.75rem 0.875rem;
      text-align: left;
      border-bottom: 1px solid var(--go-outline-variant, #4d4635);
      font-size: 0.8125rem;
      text-transform: uppercase;
      letter-spacing: 0.08em;
    }
    .size-table tbody td {
      padding: 0.75rem 0.875rem;
      border-bottom: 1px solid var(--go-hairline, rgba(242,202,80,.12));
      color: var(--go-on-surface-variant, #d0c5af);
      font-variant-numeric: tabular-nums;
    }
    .size-table tbody tr:last-child td { border-bottom: none; }
    .size-table tbody tr:hover td { background: var(--go-surface-low, #1c1b1b); }
    .size-table .size-label {
      font-weight: 700;
      color: var(--go-gold, #f2ca50);
    }

    .size-guide-note {
      margin: 0.875rem 1.5rem 1.5rem;
      padding: 0.75rem 1rem;
      background: var(--go-gold-soft, rgba(242,202,80,.1));
      border: 1px solid var(--go-hairline, rgba(242,202,80,.12));
      border-radius: 4px;
      font-size: 0.8125rem;
      color: var(--go-on-surface-variant, #d0c5af);
      display: flex;
      align-items: flex-start;
      gap: 0.5rem;
      line-height: 1.5;
    }
    .size-guide-note i { color: var(--go-gold, #f2ca50); }
    .size-guide-note i { flex-shrink: 0; margin-top: 0.0625rem; }

    @media (max-width: 480px) {
      .size-guide-header { padding: 1rem 1rem 0.75rem; }
      .size-guide-description, .size-table-wrap, .size-guide-note,
      .size-guide-empty { margin-left: 1rem; margin-right: 1rem; }
      .size-table thead th, .size-table tbody td {
        padding: 0.625rem 0.625rem;
        font-size: 0.875rem;
      }
    }
  `]
})
export class ProductDetailComponent implements OnInit {
  private productService = inject(ProductService);
  private cartService = inject(CartService);
  private authService = inject(AuthService);
  private sizeChartService = inject(SizeChartService);
  private stockNotificationService = inject(StockNotificationService);
  private reviewService = inject(ReviewService);
  private promoCodeService = inject(PromoCodeService);
  private dialog = inject(MatDialog);
  private route = inject(ActivatedRoute);
  private router = inject(Router);
  private snackBar = inject(MatSnackBar);

  loading = signal(true);
  product = signal<ProductDto | null>(null);
  selectedImageIndex = signal(0);
  selectedSize = signal<string>('');
  selectedColor = signal<string>('');
  quantity = signal(1);
  addingToCart = signal(false);
  isInWishlist = signal(false);
  expandedSection = signal<string | null>('details');
  showZoom = signal(false);

  // Notify-me-when-back-in-stock state
  showNotifyModal = signal(false);
  notifyEmail = '';
  submittingNotify = signal(false);
  notifyRegistered = signal(false);

  // Size chart for the current product (null if the product isn't linked to one).
  sizeChart = signal<SizeChart | null>(null);
  showSizeGuide = signal(false);
  relatedProducts = signal<ProductDto[]>([]);

  // Active product-level promo (shown as a customer badge; null when none active).
  activePromo = signal<PromoCode | null>(null);

  // ---- Reviews ----
  reviews = signal<ReviewDto[]>([]);
  showReviewForm = signal(false);
  submittingReview = signal(false);
  newRating = signal(0);
  newReviewText = '';

  isLoggedIn = computed(() => !!this.authService.user());

  // Reviews come from the backend only — no static placeholders.
  displayReviews = computed<ReviewVm[]>(() => this.reviews().map(r => this.toReviewVm(r)));

  reviewCount = computed(() => this.displayReviews().length);

  averageRating = computed(() => {
    const list = this.displayReviews();
    if (list.length === 0) return 0;
    const sum = list.reduce((s, r) => s + (r.rating || 0), 0);
    return Math.round((sum / list.length) * 10) / 10;
  });

  selectedImage = computed(() => {
    const prod = this.product();
    const index = this.selectedImageIndex();
    if (prod && prod.images && prod.images.length > 0) {
      return prod.images[index];
    }
    return null;
  });

  ngOnInit(): void {
    this.route.params.subscribe(params => {
      const slug = params['slug'];
      if (slug) {
        this.loadProduct(slug);
      }
    });
  }

  loadProduct(slug: string): void {
    this.loading.set(true);
    this.notifyRegistered.set(false);
    this.productService.getAll().subscribe({
      next: (response) => {
        if (response.success && response.data) {
          const product = response.data.products.find((p: ProductDto) => p.slug === slug);
          if (product) {
            this.product.set(product);
            // Initialize selected color and size from product data
            if (product.colors && product.colors.length > 0) {
              this.selectedColor.set(product.colors[0].name);
            }
            if (product.sizes && product.sizes.length > 0) {
              // Default to the first size that actually has stock.
              const firstAvailable = product.sizes.find(s => (s.stock ?? 0) > 0) || product.sizes[0];
              this.selectedSize.set(firstAvailable.name);
            }
            this.loadSizeChart(product.id);
            this.loadRelatedProducts(product.categoryId, product.id);
            this.loadReviews(product.id);
            this.loadActivePromo(product.id);
          } else {
            this.product.set(null);
          }
        }
        this.loading.set(false);
      },
      error: (error) => {
        console.error('Error loading product:', error);
        this.loading.set(false);
        this.snackBar.open('Failed to load product', 'Close', {
          duration: 3000,
          horizontalPosition: 'end',
          verticalPosition: 'top'
        });
      }
    });
  }

  loadRelatedProducts(categoryId: string, excludeProductId: string): void {
    this.productService.getAll().subscribe({
      next: (response) => {
        if (response.success && response.data) {
          const related = response.data.products
            .filter((p: ProductDto) =>
              p.categoryId === categoryId &&
              p.id !== excludeProductId &&
              p.isActive
            )
            .slice(0, 4);
          this.relatedProducts.set(related);
        }
      }
    });
  }

  selectImage(index: number): void {
    this.selectedImageIndex.set(index);
  }

  toggleZoom(): void {
    this.showZoom.update(v => !v);
  }

  increaseQuantity(): void {
    const max = this.availableStock() || 1;
    if (this.quantity() < max) {
      this.quantity.update(v => v + 1);
    }
  }

  /** Unit price for the current selection: the chosen pack's price when the
   *  product is sold in priced weight packs, otherwise the product base price. */
  currentPrice(): number {
    const p = this.product();
    if (!p) return 0;
    if (p.sizes && p.sizes.length > 0) {
      const sel = this.selectedSize();
      const s = sel ? p.sizes.find(x => x.name === sel) : undefined;
      if (s && (s.price ?? 0) > 0) return s.price;
      // No pack chosen yet — show the cheapest pack as a "from" price.
      const priced = p.sizes.filter(x => (x.price ?? 0) > 0);
      if (priced.length > 0) return Math.min(...priced.map(x => x.price));
    }
    return p.price;
  }

  /** Product attributes to show on the storefront (defs with showOnStorefront + a value). */
  attributeSpecs(): { name: string; value: string }[] {
    const p = this.product();
    if (!p) return [];
    let defs: any[] = [];
    let values: Record<string, any> = {};
    try { defs = p.categoryAttributes ? JSON.parse(p.categoryAttributes) : []; } catch { defs = []; }
    try { values = (p as any).attributeValues ? JSON.parse((p as any).attributeValues) : {}; } catch { values = {}; }
    return defs
      .filter(d => d.showOnStorefront !== false)
      .map(d => {
        const raw = values[d.name];
        let value: string;
        if (d.dataType === 'bool') value = raw ? 'Yes' : 'No';
        else value = (raw === undefined || raw === null || raw === '') ? '' : String(raw);
        return { name: d.name, value };
      })
      .filter(s => s.value !== '');
  }

  /** For per-measure categories, the implied per-unit rate of the current selection. */
  impliedUnitRate(): number | null {
    const p = this.product();
    if (!p || p.categoryPricingMode !== 'per_measure') return null;
    const qty = this.measureQty(this.selectedSize());
    if (qty <= 0) return null;
    return Math.round((this.currentPrice() / qty) * 100) / 100;
  }

  /** Parse a pack label into the category's rate unit (weight/volume aware). */
  private measureQty(name: string): number {
    if (!name) return 0;
    const m = name.trim().toLowerCase().match(/([\d.]+)\s*(kg|kgs|g|gm|gms|gram|grams|l|ltr|litre|litres|liter|liters|ml)?/);
    if (!m) return 0;
    const val = parseFloat(m[1]);
    if (isNaN(val)) return 0;
    const u = m[2] || '';
    const unit = (this.product()?.categoryUnitLabel || 'kg').toLowerCase();
    if (unit === 'kg') return (u === 'g' || u === 'gm' || u === 'gms' || u === 'gram' || u === 'grams') ? val / 1000 : val;
    if (unit === 'g') return u.startsWith('k') ? val * 1000 : val;
    if (unit === 'litre' || unit === 'l') return (u === 'ml') ? val / 1000 : val;
    if (unit === 'ml') return (u === 'l' || u.startsWith('lit') || u.startsWith('liter')) ? val * 1000 : val;
    return val;
  }

  /** Stock available for the current selection: the chosen size's stock when the
   *  product has sizes, otherwise the product's overall stock. */
  availableStock(): number {
    const p = this.product();
    if (!p) return 0;
    if (p.sizes && p.sizes.length > 0) {
      const sel = this.selectedSize();
      if (!sel) return 0;
      const s = p.sizes.find(x => x.name === sel);
      return s ? (s.stock ?? 0) : 0;
    }
    return p.stockQuantity ?? 0;
  }

  decreaseQuantity(): void {
    if (this.quantity() > 1) {
      this.quantity.update(v => v - 1);
    }
  }

  updateQuantity(event: Event): void {
    const input = event.target as HTMLInputElement;
    const value = parseInt(input.value) || 1;
    const max = this.availableStock() || 1;
    this.quantity.set(Math.min(Math.max(value, 1), max));
  }

  addToCart(): void {
    const prod = this.product();
    if (!prod) return;

    if (this.hasSizes() && !this.selectedSize()) {
      this.snackBar.open('Please select a size', 'Close', { duration: 3000, horizontalPosition: 'end', verticalPosition: 'top' });
      return;
    }
    if (this.availableStock() === 0) {
      this.snackBar.open(this.hasSizes() ? 'Selected size is out of stock' : 'This product is out of stock', 'Close', { duration: 3000, horizontalPosition: 'end', verticalPosition: 'top' });
      return;
    }

    // Allow both authenticated users and guests to add to cart
    // Cart service handles localStorage for guests and server cart for authenticated users
    this.proceedAddToCart(prod);
  }

  openNotifyMe(): void {
    if (this.notifyRegistered()) return;
    // Prefill the logged-in user's email so they don't have to retype it.
    const user = this.authService.user();
    this.notifyEmail = user?.email ?? '';
    this.showNotifyModal.set(true);
  }

  closeNotifyMe(): void {
    if (this.submittingNotify()) return;
    this.showNotifyModal.set(false);
  }

  submitNotifyMe(): void {
    const prod = this.product();
    const email = this.notifyEmail?.trim();
    if (!prod || !email) return;

    this.submittingNotify.set(true);
    this.stockNotificationService.register(prod.id, email).subscribe({
      next: (res) => {
        this.submittingNotify.set(false);
        this.showNotifyModal.set(false);

        // The backend differentiates Registered / AlreadyRegistered / ProductInStock
        // so we can pick a snackbar tone that matches reality.
        const isPositive =
          res.status === 'Registered' || res.status === 'AlreadyRegistered';

        if (isPositive) {
          this.notifyRegistered.set(true);
        }

        this.snackBar.open(res.message || "We'll let you know when it's back.", 'Close', {
          duration: 4000,
          horizontalPosition: 'end',
          verticalPosition: 'top'
        });
      },
      error: (err) => {
        this.submittingNotify.set(false);
        const msg = err?.error?.message ?? 'Could not register. Please try again.';
        this.snackBar.open(msg, 'Close', {
          duration: 4000,
          horizontalPosition: 'end',
          verticalPosition: 'top'
        });
      }
    });
  }

  private proceedAddToCart(prod: ProductDto): void {
    this.addingToCart.set(true);
    const size = this.selectedSize() || undefined;
    const color = this.selectedColor() || undefined;
    this.cartService.addToCart(prod.id, this.quantity(), size, color).subscribe({
      next: (success) => {
        this.addingToCart.set(false);
        if (success) {
          const snackBarRef = this.snackBar.open(
            `${prod.name} added to cart!`,
            'Go to Cart',
            {
              duration: 5000,
              horizontalPosition: 'end',
              verticalPosition: 'top'
            }
          );

          // Navigate to cart when "Go to Cart" is clicked
          snackBarRef.onAction().subscribe(() => {
            this.router.navigate(['/shop/cart']);
          });

          // Auto-navigate to cart after 2 seconds
          setTimeout(() => {
            this.router.navigate(['/shop/cart']);
          }, 2000);

          this.quantity.set(1);
        }
      },
      error: () => {
        this.addingToCart.set(false);
        this.snackBar.open('Failed to add to cart', 'Close', {
          duration: 3000,
          horizontalPosition: 'end',
          verticalPosition: 'top'
        });
      }
    });
  }

  private showQuickAuthDialog(prod: ProductDto): void {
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
        // Now add to cart
        setTimeout(() => this.proceedAddToCart(prod), 500);
      } else if (result?.redirectToLogin) {
        this.router.navigate(['/auth/login'], {
          queryParams: { returnUrl: this.router.url }
        });
      }
    });
  }

  toggleWishlist(): void {
    this.isInWishlist.update(v => !v);
    const message = this.isInWishlist() ? 'Added to wishlist' : 'Removed from wishlist';
    this.snackBar.open(message, 'Close', {
      duration: 2000,
      horizontalPosition: 'end',
      verticalPosition: 'top'
    });
  }

  toggleSection(section: string): void {
    this.expandedSection.update(current => current === section ? null : section);
  }

  calculateDiscount(currentPrice: number, originalPrice: number): number {
    return Math.round(((originalPrice - currentPrice) / originalPrice) * 100);
  }

  /** Percentage of reviews that gave exactly `star` stars (for the breakdown bars). */
  getRatingPercentage(star: number): number {
    const list = this.displayReviews();
    if (list.length === 0) return 0;
    const count = list.filter(r => Math.round(r.rating) === star).length;
    return Math.round((count / list.length) * 100);
  }

  loadReviews(productId: string): void {
    this.reviewService.getProductReviews(productId).subscribe({
      next: (reviews) => this.reviews.set(reviews || []),
      error: () => this.reviews.set([])
    });
  }

  loadActivePromo(productId: string): void {
    this.activePromo.set(null);
    this.promoCodeService.getActiveForProduct(productId).subscribe({
      next: (resp) => {
        const promo = resp?.success && resp.data?.length ? resp.data[0] : null;
        this.activePromo.set(promo);
      },
      error: () => this.activePromo.set(null)
    });
  }

  promoBadgeText(promo: PromoCode): string {
    return promo.discountType === 'percent'
      ? `${promo.discountValue}% off`
      : `₹${promo.discountValue} off`;
  }

  private toReviewVm(r: ReviewDto): ReviewVm {
    const name = (r.userName || 'Customer').trim();
    return {
      name,
      initials: this.initialsOf(name),
      rating: r.rating || 0,
      dateLabel: this.formatReviewDate(r.createdAt),
      text: r.comment || r.reviewText || '',
      verified: r.isVerifiedPurchase
    };
  }

  private initialsOf(name: string): string {
    const parts = name.split(/\s+/).filter(Boolean);
    if (parts.length === 0) return 'U';
    if (parts.length === 1) return parts[0].substring(0, 2).toUpperCase();
    return (parts[0][0] + parts[parts.length - 1][0]).toUpperCase();
  }

  private formatReviewDate(iso?: string): string {
    if (!iso) return '';
    const d = new Date(iso);
    if (isNaN(d.getTime())) return '';
    return d.toLocaleDateString('en-IN', { day: 'numeric', month: 'short', year: 'numeric' });
  }

  toggleReviewForm(): void {
    // Writing a review requires being signed in.
    if (!this.authService.user()) {
      this.router.navigate(['/auth/login'], { queryParams: { returnUrl: this.router.url } });
      return;
    }
    this.showReviewForm.update(v => !v);
  }

  setNewRating(star: number): void {
    this.newRating.set(star);
  }

  submitReview(): void {
    const product = this.product();
    if (!product) return;
    if (this.newRating() < 1) {
      this.snack('Please select a star rating');
      return;
    }
    if (!this.newReviewText.trim()) {
      this.snack('Please write a few words about the product');
      return;
    }

    this.submittingReview.set(true);
    const dto: ReviewCreateDto = {
      productId: product.id,
      rating: this.newRating(),
      reviewText: this.newReviewText.trim()
    };

    this.reviewService.createReview(dto).subscribe({
      next: () => {
        this.submittingReview.set(false);
        this.showReviewForm.set(false);
        this.newRating.set(0);
        this.newReviewText = '';
        this.snack('Thanks! Your review was submitted and will appear once approved.');
      },
      error: (err) => {
        this.submittingReview.set(false);
        this.snack(err?.error?.message || 'Could not submit your review. Please try again.');
      }
    });
  }

  private snack(message: string): void {
    this.snackBar.open(message, 'Close', { duration: 3500, horizontalPosition: 'end', verticalPosition: 'top' });
  }

  scrollRelatedProducts(direction: 'left' | 'right'): void {
    console.log('Scroll:', direction);
  }

  selectSize(size: string): void {
    this.selectedSize.set(size);
    // Reset quantity since the available stock differs per size.
    this.quantity.set(1);
  }

  selectColor(color: string): void {
    this.selectedColor.set(color);
  }

  hasColors(): boolean {
    const prod = this.product();
    return prod !== null && Array.isArray(prod.colors) && prod.colors.length > 0;
  }

  hasSizes(): boolean {
    const prod = this.product();
    return prod !== null && Array.isArray(prod.sizes) && prod.sizes.length > 0;
  }

  /** Fetch the linked size chart for this product (anonymous endpoint). */
  loadSizeChart(productId: string): void {
    this.sizeChart.set(null);
    this.sizeChartService.getForProduct(productId).subscribe({
      next: chart => this.sizeChart.set(chart),
      error: () => this.sizeChart.set(null)
    });
  }

  openSizeGuide(): void {
    if (!this.sizeChart()) return;
    this.showSizeGuide.set(true);
  }

  closeSizeGuide(): void {
    this.showSizeGuide.set(false);
  }

  /** Pretty-print a measurement cell — strips trailing zeros, falls back to "—". */
  formatMeasurement(value: number | null | undefined): string {
    if (value === null || value === undefined) return '—';
    // Drop trailing zeros: 38.00 → "38", 38.50 → "38.5"
    return Number(value).toString();
  }
}
