import { Component, OnInit, OnDestroy, inject, signal, computed, HostListener, PLATFORM_ID } from '@angular/core';
import { CommonModule, isPlatformBrowser } from '@angular/common';
import { RouterModule, Router, NavigationEnd } from '@angular/router';
import { filter } from 'rxjs/operators';
import { Subscription } from 'rxjs';
import { FormsModule } from '@angular/forms';
import { MatBadgeModule } from '@angular/material/badge';
import { MatMenuModule } from '@angular/material/menu';
import { MatButtonModule } from '@angular/material/button';
import { MatDividerModule } from '@angular/material/divider';
import { AuthService, CartService } from '../../core/services';
import { ThemeService } from '../../core/services/theme.service';
import { toSignal } from '@angular/core/rxjs-interop';
import { ChatWidgetComponent } from '../../shared/chat-widget/chat-widget.component';
import { ImpersonationBannerComponent } from '../../shared/impersonation-banner/impersonation-banner.component';

@Component({
  selector: 'app-customer-layout',
  standalone: true,
  imports: [
    CommonModule,
    RouterModule,
    FormsModule,
    MatBadgeModule,
    MatMenuModule,
    MatButtonModule,
    MatDividerModule,
    ChatWidgetComponent,
    ImpersonationBannerComponent
  ],
  template: `
    <div class="customer-layout">
      <app-impersonation-banner></app-impersonation-banner>
      <!-- Modern Header -->
      <header class="header-main" [class.scrolled]="isScrolled()">
        <div class="header-container">
          <!-- Logo -->
          <a class="brand" [routerLink]="['/shop']">
            @if (themeService.getLogoUrl()) {
              <img [src]="themeService.getLogoUrl()" alt="Logo" class="brand-logo">
            } @else {
              <div class="brand-icon-wrapper">
                <i class="bi bi-bag-heart-fill"></i>
              </div>
            }
            <span class="brand-text">{{ themeService.getBrandName() }}</span>
          </a>

          <!-- Desktop Navigation -->
          <nav class="desktop-nav">
            <a class="nav-link" [routerLink]="['/shop']" routerLinkActive="active" [routerLinkActiveOptions]="{exact: true}">
              Home
            </a>
            <a class="nav-link" [routerLink]="['/shop/products']" routerLinkActive="active">
              Shop
            </a>
            <a class="nav-link" [routerLink]="['/shop/featured']" routerLinkActive="active">
              Featured
            </a>
            <a class="nav-link" [routerLink]="['/shop/about']" routerLinkActive="active">
              About
            </a>
            <a class="nav-link" [routerLink]="['/shop/contact']" routerLinkActive="active">
              Contact
            </a>
          </nav>

          <!-- Search Bar (Desktop) -->
          <div class="search-wrapper">
            <div class="search-bar" [class.expanded]="searchFocused()">
              <i class="bi bi-search search-icon"></i>
              <input type="text"
                     [(ngModel)]="searchTerm"
                     (keyup.enter)="performSearch()"
                     (focus)="searchFocused.set(true)"
                     (blur)="searchFocused.set(false)"
                     placeholder="Search products...">
            </div>
          </div>

          <!-- Right Actions -->
          <div class="header-actions">
            <!-- Track Order Icon (only for guests) -->
            @if (!isAuthenticated()) {
              <button class="action-btn track-btn" [routerLink]="['/shop/track-order']" title="Track Order">
                <i class="bi bi-truck"></i>
              </button>
            }

            <!-- Cart Icon -->
            <button class="action-btn cart-btn" [routerLink]="['/shop/cart']" title="Cart">
              <i class="bi bi-bag"></i>
              @if (cartItemCount() > 0) {
                <span class="cart-badge">{{ cartItemCount() }}</span>
              }
            </button>

            <!-- User Menu -->
            @if (isAuthenticated()) {
              <button [matMenuTriggerFor]="userMenu" class="user-menu-trigger">
                <div class="user-avatar-wrapper">
                  <span class="user-initials">{{ getUserInitials() }}</span>
                </div>
                <div class="user-info">
                  <span class="user-greeting">Hello,</span>
                  <span class="user-name">{{ currentUser()?.firstName || 'Account' }}</span>
                </div>
                <i class="bi bi-chevron-down dropdown-chevron"></i>
              </button>
              <mat-menu #userMenu="matMenu" class="user-dropdown-menu" xPosition="before">
                <div class="dropdown-header">
                  <div class="dropdown-avatar">
                    <span>{{ getUserInitials() }}</span>
                  </div>
                  <div class="dropdown-user-info">
                    <span class="dropdown-name">{{ currentUser()?.firstName }} {{ currentUser()?.lastName }}</span>
                    <span class="dropdown-email">{{ currentUser()?.email }}</span>
                  </div>
                </div>
                <div class="dropdown-divider"></div>
                <button mat-menu-item [routerLink]="['/shop/account']" class="dropdown-item">
                  <i class="bi bi-person"></i>
                  <span>My Account</span>
                </button>
                <button mat-menu-item [routerLink]="['/shop/orders']" class="dropdown-item">
                  <i class="bi bi-box-seam"></i>
                  <span>My Orders</span>
                </button>
                <div class="dropdown-divider"></div>
                <button mat-menu-item (click)="logout()" class="dropdown-item logout-item">
                  <i class="bi bi-box-arrow-right"></i>
                  <span>Sign Out</span>
                </button>
              </mat-menu>
            } @else {
              <a class="login-btn" [routerLink]="['/auth/login']">
                <i class="bi bi-person"></i>
                <span>Login</span>
              </a>
            }

            <!-- Mobile Menu Toggle -->
            <button class="mobile-toggle" (click)="toggleMobileMenu()">
              <span class="hamburger" [class.open]="mobileMenuOpen()">
                <span></span>
                <span></span>
                <span></span>
              </span>
            </button>
          </div>
        </div>

        <!-- Mobile Search Bar -->
        <div class="mobile-search">
          <div class="search-bar-mobile">
            <i class="bi bi-search"></i>
            <input type="text"
                   [(ngModel)]="searchTerm"
                   (keyup.enter)="performSearch()"
                   placeholder="Search products...">
          </div>
        </div>
      </header>

      <!-- Mobile Menu Overlay -->
      <div class="mobile-menu-overlay" [class.open]="mobileMenuOpen()" (click)="toggleMobileMenu()">
        <div class="mobile-menu" [class.open]="mobileMenuOpen()" (click)="$event.stopPropagation()">
          <!-- Mobile Menu Header -->
          <div class="mobile-menu-header">
            <a class="mobile-brand" [routerLink]="['/shop']" (click)="toggleMobileMenu()">
              @if (themeService.getLogoUrl()) {
                <img [src]="themeService.getLogoUrl()" alt="Logo" class="mobile-brand-logo">
              } @else {
                <div class="mobile-brand-icon">
                  <i class="bi bi-bag-heart-fill"></i>
                </div>
              }
              <span>{{ themeService.getBrandName() }}</span>
            </a>
            <button class="close-menu" (click)="toggleMobileMenu()">
              <i class="bi bi-x-lg"></i>
            </button>
          </div>

          <!-- Mobile Nav Links -->
          <nav class="mobile-nav">
            <a class="mobile-nav-link" [routerLink]="['/shop']" (click)="toggleMobileMenu()" routerLinkActive="active" [routerLinkActiveOptions]="{exact: true}">
              <i class="bi bi-house-door"></i>
              <span>Home</span>
              <i class="bi bi-chevron-right arrow"></i>
            </a>
            <a class="mobile-nav-link" [routerLink]="['/shop/products']" (click)="toggleMobileMenu()" routerLinkActive="active">
              <i class="bi bi-shop"></i>
              <span>Shop</span>
              <i class="bi bi-chevron-right arrow"></i>
            </a>
            <a class="mobile-nav-link" [routerLink]="['/shop/featured']" (click)="toggleMobileMenu()" routerLinkActive="active">
              <i class="bi bi-star"></i>
              <span>Featured</span>
              <i class="bi bi-chevron-right arrow"></i>
            </a>
            @if (!isAuthenticated()) {
              <a class="mobile-nav-link" [routerLink]="['/shop/track-order']" (click)="toggleMobileMenu()" routerLinkActive="active">
                <i class="bi bi-truck"></i>
                <span>Track Order</span>
                <i class="bi bi-chevron-right arrow"></i>
              </a>
            }
            <a class="mobile-nav-link" [routerLink]="['/shop/about']" (click)="toggleMobileMenu()" routerLinkActive="active">
              <i class="bi bi-info-circle"></i>
              <span>About</span>
              <i class="bi bi-chevron-right arrow"></i>
            </a>
            <a class="mobile-nav-link" [routerLink]="['/shop/contact']" (click)="toggleMobileMenu()" routerLinkActive="active">
              <i class="bi bi-envelope"></i>
              <span>Contact</span>
              <i class="bi bi-chevron-right arrow"></i>
            </a>
          </nav>

          <!-- Mobile Menu Divider -->
          <div class="mobile-divider"></div>

          <!-- Mobile Account Section -->
          @if (isAuthenticated()) {
            <div class="mobile-account">
              <div class="mobile-user-info">
                <div class="mobile-avatar">
                  <i class="bi bi-person-fill"></i>
                </div>
                <div class="mobile-user-details">
                  <span class="mobile-user-name">{{ currentUser()?.firstName || 'User' }}</span>
                  <span class="mobile-user-email">{{ currentUser()?.email || '' }}</span>
                </div>
              </div>
              <a class="mobile-nav-link" [routerLink]="['/shop/account']" (click)="toggleMobileMenu()" routerLinkActive="active">
                <i class="bi bi-person-gear"></i>
                <span>My Account</span>
                <i class="bi bi-chevron-right arrow"></i>
              </a>
              <a class="mobile-nav-link" [routerLink]="['/shop/orders']" (click)="toggleMobileMenu()" routerLinkActive="active">
                <i class="bi bi-box-seam"></i>
                <span>My Orders</span>
                <i class="bi bi-chevron-right arrow"></i>
              </a>
              <a class="mobile-nav-link logout" (click)="logout(); toggleMobileMenu()">
                <i class="bi bi-box-arrow-right"></i>
                <span>Logout</span>
              </a>
            </div>
          } @else {
            <div class="mobile-auth-buttons">
              <a class="mobile-login-btn" [routerLink]="['/auth/login']" (click)="toggleMobileMenu()">
                <i class="bi bi-box-arrow-in-right"></i>
                Login
              </a>
              <a class="mobile-register-btn" [routerLink]="['/auth/register']" (click)="toggleMobileMenu()">
                Create Account
              </a>
            </div>
          }
        </div>
      </div>

      <!-- Main Content -->
      <main class="main-content">
        <router-outlet></router-outlet>
      </main>

      <!-- Footer -->
      <footer class="footer-main">
        <div class="container-fluid">
          <div class="row g-4">
            <!-- About Section -->
            <div class="col-lg-4 col-md-6">
              <h5 class="footer-heading">
                @if (themeService.getLogoUrl()) {
                  <img [src]="themeService.getLogoUrl()" alt="Logo" style="height: 24px; margin-right: 8px; object-fit: contain;">
                } @else {
                  <i class="bi bi-shop-window me-2"></i>
                }
                {{ themeService.getBrandName() }}
              </h5>
              <p class="footer-text">
                {{ themeService.theme()?.brandTagline || 'Wholesale & retail dealers in premium Kashmiri dry fruits, 100% pure saffron and Shilajit. Purity you can taste, straight from the valley.' }}
              </p>
              @if (themeService.storeInfo()?.storeAddress) {
                <p class="footer-text mt-2">
                  <i class="bi bi-geo-alt me-1"></i>
                  {{ themeService.storeInfo()?.storeAddress }}
                </p>
              }
              <div class="social-links">
                @if (themeService.storeInfo()?.facebookUrl) {
                  <a [href]="themeService.storeInfo()?.facebookUrl" target="_blank" rel="noopener" class="social-link" title="Facebook">
                    <i class="bi bi-facebook"></i>
                  </a>
                }
                @if (themeService.storeInfo()?.instagramUrl) {
                  <a [href]="themeService.storeInfo()?.instagramUrl" target="_blank" rel="noopener" class="social-link" title="Instagram">
                    <i class="bi bi-instagram"></i>
                  </a>
                }
                @if (themeService.storeInfo()?.twitterUrl) {
                  <a [href]="themeService.storeInfo()?.twitterUrl" target="_blank" rel="noopener" class="social-link" title="X (Twitter)">
                    <i class="bi bi-twitter-x"></i>
                  </a>
                }
                @if (themeService.storeInfo()?.youtubeUrl) {
                  <a [href]="themeService.storeInfo()?.youtubeUrl" target="_blank" rel="noopener" class="social-link" title="YouTube">
                    <i class="bi bi-youtube"></i>
                  </a>
                }
                @if (themeService.storeInfo()?.linkedinUrl) {
                  <a [href]="themeService.storeInfo()?.linkedinUrl" target="_blank" rel="noopener" class="social-link" title="LinkedIn">
                    <i class="bi bi-linkedin"></i>
                  </a>
                }
                @if (themeService.storeInfo()?.pinterestUrl) {
                  <a [href]="themeService.storeInfo()?.pinterestUrl" target="_blank" rel="noopener" class="social-link" title="Pinterest">
                    <i class="bi bi-pinterest"></i>
                  </a>
                }
              </div>
            </div>

            <!-- Quick Links -->
            <div class="col-lg-2 col-md-6">
              <h5 class="footer-heading">Quick Links</h5>
              <ul class="footer-links">
                <li><a [routerLink]="['/shop']">Home</a></li>
                <li><a [routerLink]="['/shop/products']">Shop</a></li>
                <li><a [routerLink]="['/shop/featured']">Featured</a></li>
                @if (!isAuthenticated()) {
                  <li><a [routerLink]="['/shop/track-order']">Track Order</a></li>
                }
              </ul>
            </div>

            <!-- Customer Service -->
            <div class="col-lg-3 col-md-6">
              <h5 class="footer-heading">Customer Service</h5>
              <ul class="footer-links">
                <li><a [routerLink]="['/shop/about']">About Us</a></li>
                <li><a [routerLink]="['/shop/contact']">Contact Us</a></li>
                <li><a [routerLink]="['/shop/shipping-policy']">Shipping Policy</a></li>
                <li><a [routerLink]="['/shop/return-policy']">Returns & Exchanges</a></li>
                <li><a [routerLink]="['/shop/track-order']">Track Order</a></li>
              </ul>
            </div>

            <!-- Newsletter -->
            <div class="col-lg-3 col-md-6">
              <h5 class="footer-heading">Newsletter</h5>
              <p class="footer-text">Subscribe to get special offers and updates.</p>
              <div class="newsletter-form">
                <div class="input-group">
                  <input type="email"
                         class="form-control"
                         [(ngModel)]="newsletterEmail"
                         placeholder="Your email">
                  <button class="btn btn-primary" (click)="subscribeNewsletter()">
                    <i class="bi bi-send"></i>
                  </button>
                </div>
              </div>
            </div>
          </div>

          <!-- Copyright -->
          <div class="footer-bottom">
            <div class="row">
              <div class="col-md-6 text-center text-md-start">
                <p class="mb-0">&copy; {{ themeService.theme()?.copyrightText || (currentYear + ' ' + themeService.getBrandName() + '. All rights reserved.') }}</p>
              </div>
              <div class="col-md-6 text-center text-md-end">
                <a [routerLink]="['/shop/privacy-policy']" class="footer-link me-3">Privacy Policy</a>
                <a [routerLink]="['/shop/terms']" class="footer-link me-3">Terms &amp; Conditions</a>
                <a [routerLink]="['/shop/return-policy']" class="footer-link">Refund Policy</a>
              </div>
            </div>
          </div>
        </div>
      </footer>

      <!-- Floating WhatsApp Chat Button -->
      @if (whatsappLink()) {
        <a [href]="whatsappLink()"
           target="_blank"
           rel="noopener"
           class="whatsapp-fab"
           aria-label="Chat with us on WhatsApp"
           title="Chat with us on WhatsApp">
          <i class="bi bi-whatsapp"></i>
        </a>
      }

      <!-- In-app chat widget (stacked above the WhatsApp FAB). Shown only when the SuperAdmin enables live chat. -->
      @if (themeService.theme()?.enableLiveChat) {
        <app-chat-widget />
      }

      <!-- Scroll-to-top button -->
      <button type="button"
              class="scroll-top-fab"
              [class.visible]="showScrollTop()"
              (click)="scrollToTop()"
              aria-label="Scroll to top"
              title="Scroll to top">
        <i class="bi bi-arrow-up"></i>
      </button>
    </div>
  `,
  styles: [`
    .customer-layout {
      display: flex;
      flex-direction: column;
      min-height: 100vh;
      width: 100%;
      max-width: 100%;
      /* Never let a stray wide child make the storefront exceed the viewport
         (which triggers mobile shrink-to-fit / horizontal scroll). */
      overflow-x: clip;
    }

    /* ========================================
       MODERN HEADER STYLES
       ======================================== */
    .header-main {
      position: sticky;
      top: 0;
      left: 0;
      width: 100%;
      z-index: 1000;
      background: rgba(15, 15, 14, 0.9);
      backdrop-filter: blur(20px);
      -webkit-backdrop-filter: blur(20px);
      border-bottom: 1px solid rgba(77, 70, 53, 0.4);
      transition: all 0.3s cubic-bezier(0.4, 0, 0.2, 1);
    }

    .header-main.scrolled {
      background: rgba(15, 15, 14, 0.97);
      box-shadow: 0 4px 30px rgba(0, 0, 0, 0.5);
    }

    .header-container {
      display: flex;
      align-items: center;
      justify-content: space-between;
      gap: 0.5rem;
      max-width: 1400px;
      margin: 0 auto;
      padding: 0.875rem 1rem;
    }

    /* Brand/Logo */
    .brand {
      display: flex;
      align-items: center;
      gap: 0.625rem;
      text-decoration: none;
      transition: opacity 0.2s ease;
      min-width: 0;
      flex: 0 1 auto;
      overflow: hidden;
    }

    .brand:hover {
      opacity: 0.85;
    }

    .brand-logo {
      height: 36px;
      width: auto;
      object-fit: contain;
      flex-shrink: 0;
    }

    .brand-icon-wrapper {
      width: 38px;
      height: 38px;
      display: flex;
      align-items: center;
      justify-content: center;
      background: linear-gradient(135deg, var(--primary-color, #2563eb) 0%, var(--primary-dark, #1d4ed8) 100%);
      border-radius: 12px;
      color: white;
      font-size: 1.125rem;
      flex-shrink: 0;
    }

    .brand-text {
      font-family: 'Playfair Display', Georgia, serif;
      font-size: 1.1875rem;
      font-weight: 700;
      font-style: italic;
      letter-spacing: 0.06em;
      text-transform: uppercase;
      color: var(--go-gold, #f2ca50);
      min-width: 0;
      white-space: nowrap;
      overflow: hidden;
      text-overflow: ellipsis;
      max-width: 40vw;
    }

    /* Desktop Navigation */
    .desktop-nav {
      display: none;
      align-items: center;
      gap: 0.25rem;
    }

    .desktop-nav .nav-link {
      position: relative;
      padding: 0.625rem 1.125rem;
      font-size: 0.6875rem;
      font-weight: 600;
      text-transform: uppercase;
      letter-spacing: 0.15em;
      color: var(--go-on-surface-variant, #d0c5af);
      text-decoration: none;
      border-radius: 0;
      transition: all 0.4s ease;
    }

    .desktop-nav .nav-link::after {
      content: '';
      position: absolute;
      bottom: 4px;
      left: 50%;
      transform: translateX(-50%) scaleX(0);
      width: 20px;
      height: 2px;
      background: var(--primary-color, #2563eb);
      border-radius: 2px;
      transition: transform 0.2s ease;
    }

    .desktop-nav .nav-link:hover {
      color: var(--go-gold, #f2ca50);
      background: transparent;
    }

    .desktop-nav .nav-link.active {
      color: var(--primary-color, #2563eb);
      font-weight: 600;
    }

    .desktop-nav .nav-link.active::after {
      transform: translateX(-50%) scaleX(1);
    }

    /* Search Bar */
    .search-wrapper {
      display: none;
      flex: 1;
    }

    .search-bar {
      display: flex;
      align-items: center;
      gap: 0.75rem;
      background: var(--go-surface-low, #1c1b1b);
      border: 1px solid var(--go-outline-variant, #4d4635);
      border-radius: 2px;
      padding: 0 1.25rem;
      height: 44px;
      transition: all 0.3s cubic-bezier(0.4, 0, 0.2, 1);
    }

    .search-bar:hover {
      border-color: rgba(242, 202, 80, 0.4);
    }

    .search-bar.expanded {
      background: var(--go-surface, #131313);
      border-color: var(--go-gold, #f2ca50);
      box-shadow: 0 0 0 3px rgba(242, 202, 80, 0.12);
    }

    .search-bar .search-icon {
      color: var(--go-gold, #f2ca50);
      opacity: 0.8;
      font-size: 1rem;
      flex-shrink: 0;
    }

    .search-bar input {
      flex: 1;
      background: none;
      border: none;
      outline: none;
      font-size: 0.9375rem;
      color: var(--go-on-surface, #e5e2e1);
      min-width: 0;
    }

    .search-bar input::placeholder {
      color: var(--go-on-surface-faint, rgba(208,197,175,.6));
    }

    /* Header Actions */
    .header-actions {
      display: flex;
      align-items: center;
      gap: 0.25rem;
      flex-shrink: 0;
    }

    .action-btn {
      display: flex;
      align-items: center;
      justify-content: center;
      background: none;
      border: none;
      cursor: pointer;
      transition: all 0.2s ease;
    }

    .track-btn,
    .cart-btn {
      position: relative;
      width: 44px;
      height: 44px;
      border-radius: 2px;
      color: var(--go-on-surface-variant, #d0c5af);
    }

    .track-btn:hover,
    .cart-btn:hover {
      background: var(--go-gold-soft, rgba(242,202,80,.1));
      color: var(--go-gold, #f2ca50);
    }

    .track-btn i,
    .cart-btn i {
      font-size: 1.375rem;
    }

    .track-btn i {
      font-size: 1.25rem;
    }

    .cart-badge {
      position: absolute;
      top: 4px;
      right: 4px;
      min-width: 18px;
      height: 18px;
      padding: 0 5px;
      font-size: 0.6875rem;
      font-weight: 700;
      color: white;
      background: linear-gradient(135deg, #ef4444 0%, #dc2626 100%);
      border-radius: 20px;
      display: flex;
      align-items: center;
      justify-content: center;
      box-shadow: 0 2px 4px rgba(239, 68, 68, 0.4);
    }

    /* User Menu Trigger Button */
    .user-menu-trigger {
      display: none;
      align-items: center;
      gap: 0.625rem;
      padding: 0.375rem 0.875rem 0.375rem 0.375rem;
      background: var(--go-surface-container, #1a1918);
      border: 1px solid var(--go-outline-variant, #4d4635);
      border-radius: 2px;
      cursor: pointer;
      transition: all 0.2s ease;
    }

    .user-menu-trigger:hover {
      background: var(--go-surface-high, #242321);
      border-color: rgba(242, 202, 80, 0.4);
    }

    .user-avatar-wrapper {
      width: 34px;
      height: 34px;
      display: flex;
      align-items: center;
      justify-content: center;
      background: linear-gradient(135deg, var(--primary-color, #2563eb) 0%, var(--primary-dark, #1d4ed8) 100%);
      border-radius: 50%;
      flex-shrink: 0;
    }

    .user-initials {
      font-size: 0.8125rem;
      font-weight: 700;
      color: white;
      text-transform: uppercase;
      letter-spacing: 0.02em;
    }

    .user-info {
      display: flex;
      flex-direction: column;
      align-items: flex-start;
      line-height: 1.2;
    }

    .user-greeting {
      font-size: 0.6875rem;
      color: var(--go-on-surface-variant, #d0c5af);
      font-weight: 400;
    }

    .user-name {
      font-size: 0.8125rem;
      font-weight: 600;
      color: var(--go-on-surface, #e5e2e1);
    }

    .dropdown-chevron {
      font-size: 0.625rem;
      color: #94a3b8;
      margin-left: 0.125rem;
      transition: transform 0.2s ease;
    }

    .user-menu-trigger:hover .dropdown-chevron {
      color: #64748b;
    }

    /* User Dropdown Menu Styles */
    ::ng-deep .user-dropdown-menu .mat-mdc-menu-panel {
      min-width: 260px !important;
      max-width: 300px !important;
      border-radius: 2px !important;
      background: #131313 !important;
      box-shadow: 0 20px 60px rgba(0, 0, 0, 0.6) !important;
      border: 1px solid #4d4635 !important;
      overflow: hidden !important;
      margin-top: 8px !important;
    }

    ::ng-deep .user-dropdown-menu .mat-mdc-menu-content {
      padding: 0 !important;
    }

    ::ng-deep .user-dropdown-menu .dropdown-header {
      display: flex;
      align-items: center;
      gap: 0.875rem;
      padding: 1rem 1.25rem;
      background: linear-gradient(135deg, #1a1918 0%, #131313 100%);
      border-bottom: 1px solid #4d4635;
    }

    ::ng-deep .user-dropdown-menu .dropdown-avatar {
      width: 44px;
      height: 44px;
      display: flex;
      align-items: center;
      justify-content: center;
      background: linear-gradient(135deg, var(--primary-color, #2563eb) 0%, var(--primary-dark, #1d4ed8) 100%);
      border-radius: 50%;
      flex-shrink: 0;
      box-shadow: 0 2px 8px rgba(37, 99, 235, 0.3);
    }

    ::ng-deep .user-dropdown-menu .dropdown-avatar span {
      font-size: 1rem;
      font-weight: 700;
      color: white;
      text-transform: uppercase;
    }

    ::ng-deep .user-dropdown-menu .dropdown-user-info {
      display: flex;
      flex-direction: column;
      gap: 0.125rem;
      min-width: 0;
      flex: 1;
    }

    ::ng-deep .user-dropdown-menu .dropdown-name {
      font-size: 0.9375rem;
      font-weight: 600;
      color: #e5e2e1;
      white-space: nowrap;
      overflow: hidden;
      text-overflow: ellipsis;
    }

    ::ng-deep .user-dropdown-menu .dropdown-email {
      font-size: 0.8125rem;
      color: #d0c5af;
      white-space: nowrap;
      overflow: hidden;
      text-overflow: ellipsis;
    }

    ::ng-deep .user-dropdown-menu .dropdown-divider {
      height: 1px;
      background: #4d4635;
      margin: 0.5rem 0;
    }

    ::ng-deep .user-dropdown-menu .dropdown-item {
      display: flex !important;
      align-items: center !important;
      gap: 0.875rem !important;
      padding: 0.75rem 1.25rem !important;
      min-height: auto !important;
      transition: all 0.15s ease !important;
    }

    ::ng-deep .user-dropdown-menu .dropdown-item:hover {
      background: #242321 !important;
    }

    ::ng-deep .user-dropdown-menu .dropdown-item i {
      font-size: 1.125rem;
      color: #d0c5af;
      width: 20px;
      text-align: center;
      flex-shrink: 0;
    }

    ::ng-deep .user-dropdown-menu .dropdown-item span {
      font-size: 0.9375rem;
      font-weight: 500;
      color: #d0c5af;
    }

    ::ng-deep .user-dropdown-menu .dropdown-item:hover i {
      color: var(--primary-color, #f2ca50);
    }

    ::ng-deep .user-dropdown-menu .dropdown-item:hover span {
      color: #e5e2e1;
    }

    ::ng-deep .user-dropdown-menu .logout-item:hover {
      background: rgba(255, 180, 171, 0.08) !important;
    }

    ::ng-deep .user-dropdown-menu .logout-item i {
      color: #ffb4ab;
    }

    ::ng-deep .user-dropdown-menu .logout-item span {
      color: #ffb4ab;
    }

    ::ng-deep .user-dropdown-menu .logout-item:hover i,
    ::ng-deep .user-dropdown-menu .logout-item:hover span {
      color: #ffdad6;
    }

    /* Login Button */
    .login-btn {
      display: none;
      align-items: center;
      gap: 0.5rem;
      padding: 0.75rem 1.5rem;
      font-size: 0.6875rem;
      font-weight: 700;
      text-transform: uppercase;
      letter-spacing: 0.15em;
      color: var(--go-on-gold, #3c2f00);
      background: linear-gradient(135deg, var(--primary-color, #f2ca50) 0%, var(--primary-dark, #d4af37) 100%);
      border-radius: 2px;
      text-decoration: none;
      transition: all 0.3s ease;
      box-shadow: none;
    }

    .login-btn:hover {
      filter: brightness(1.1);
      color: var(--go-on-gold, #3c2f00);
    }

    .login-btn i {
      font-size: 1rem;
    }

    /* Mobile Toggle (Hamburger) */
    .mobile-toggle {
      display: flex;
      align-items: center;
      justify-content: center;
      width: 44px;
      height: 44px;
      background: none;
      border: none;
      cursor: pointer;
      border-radius: 12px;
      transition: background 0.2s ease;
    }

    .mobile-toggle:hover {
      background: rgba(0, 0, 0, 0.04);
    }

    .hamburger {
      width: 22px;
      height: 16px;
      position: relative;
      display: flex;
      flex-direction: column;
      justify-content: space-between;
    }

    .hamburger span {
      display: block;
      width: 100%;
      height: 2px;
      background: var(--go-gold, #f2ca50);
      border-radius: 2px;
      transition: all 0.3s cubic-bezier(0.4, 0, 0.2, 1);
      transform-origin: center;
    }

    .hamburger.open span:nth-child(1) {
      transform: translateY(7px) rotate(45deg);
    }

    .hamburger.open span:nth-child(2) {
      opacity: 0;
      transform: scaleX(0);
    }

    .hamburger.open span:nth-child(3) {
      transform: translateY(-7px) rotate(-45deg);
    }

    /* Mobile Search */
    .mobile-search {
      display: block;
      padding: 0 1rem 0.875rem;
    }

    .search-bar-mobile {
      display: flex;
      align-items: center;
      gap: 0.75rem;
      background: var(--go-surface-low, #1c1b1b);
      border: 1px solid var(--go-outline-variant, #4d4635);
      border-radius: 2px;
      padding: 0 1rem;
      height: 46px;
    }

    .search-bar-mobile i {
      color: var(--go-gold, #f2ca50);
      font-size: 1rem;
    }

    .search-bar-mobile input {
      flex: 1;
      background: none;
      border: none;
      outline: none;
      font-size: 0.9375rem;
      color: var(--go-on-surface, #e5e2e1);
    }

    .search-bar-mobile input::placeholder {
      color: var(--go-on-surface-faint, rgba(208,197,175,.6));
    }

    /* ========================================
       MOBILE MENU STYLES
       ======================================== */
    .mobile-menu-overlay {
      position: fixed;
      inset: 0;
      background: rgba(0, 0, 0, 0);
      z-index: 2000;
      pointer-events: none;
      transition: background 0.3s ease;
    }

    .mobile-menu-overlay.open {
      background: rgba(0, 0, 0, 0.5);
      pointer-events: auto;
    }

    .mobile-menu {
      position: fixed;
      top: 0;
      left: 0;
      width: min(320px, 85vw);
      height: 100vh;
      background: var(--go-surface, #131313);
      border-right: 1px solid var(--go-outline-variant, #4d4635);
      transform: translateX(-100%);
      transition: transform 0.35s cubic-bezier(0.4, 0, 0.2, 1);
      overflow-y: auto;
      display: flex;
      flex-direction: column;
    }

    .mobile-menu.open {
      transform: translateX(0);
      box-shadow: 4px 0 30px rgba(0, 0, 0, 0.15);
    }

    .mobile-menu-header {
      display: flex;
      align-items: center;
      justify-content: space-between;
      padding: 1.25rem 1.5rem;
      border-bottom: 1px solid var(--go-outline-variant, #4d4635);
    }

    .mobile-brand {
      display: flex;
      align-items: center;
      gap: 0.625rem;
      text-decoration: none;
    }

    .mobile-brand-logo {
      height: 32px;
      width: auto;
      object-fit: contain;
    }

    .mobile-brand-icon {
      width: 36px;
      height: 36px;
      display: flex;
      align-items: center;
      justify-content: center;
      background: linear-gradient(135deg, var(--primary-color, #2563eb) 0%, var(--primary-dark, #1d4ed8) 100%);
      border-radius: 10px;
      color: white;
      font-size: 1rem;
    }

    .mobile-brand span {
      font-family: 'Playfair Display', Georgia, serif;
      font-size: 1.125rem;
      font-weight: 700;
      font-style: italic;
      text-transform: uppercase;
      letter-spacing: 0.05em;
      color: var(--go-gold, #f2ca50);
    }

    .close-menu {
      width: 40px;
      height: 40px;
      display: flex;
      align-items: center;
      justify-content: center;
      background: var(--go-surface-container, #1a1918);
      border: 1px solid var(--go-outline-variant, #4d4635);
      border-radius: 2px;
      color: var(--go-on-surface-variant, #d0c5af);
      cursor: pointer;
      transition: all 0.2s ease;
    }

    .close-menu:hover {
      background: var(--go-gold-soft, rgba(242,202,80,.1));
      color: var(--go-gold, #f2ca50);
    }

    .close-menu i {
      font-size: 1.125rem;
    }

    /* Mobile Nav */
    .mobile-nav {
      padding: 1rem;
    }

    .mobile-nav-link {
      display: flex;
      align-items: center;
      gap: 0.875rem;
      padding: 0.875rem 1rem;
      font-size: 0.9375rem;
      font-weight: 500;
      color: var(--go-on-surface-variant, #d0c5af);
      text-decoration: none;
      border-radius: 2px;
      margin-bottom: 0.25rem;
      transition: all 0.2s ease;
      cursor: pointer;
    }

    .mobile-nav-link:hover {
      background: var(--go-gold-soft, rgba(242,202,80,.1));
      color: var(--go-gold, #f2ca50);
    }

    .mobile-nav-link.active {
      background: var(--go-gold-soft, rgba(242,202,80,.1));
      color: var(--go-gold, #f2ca50);
    }

    .mobile-nav-link i:first-child {
      font-size: 1.125rem;
      width: 24px;
      text-align: center;
    }

    .mobile-nav-link span {
      flex: 1;
    }

    .mobile-nav-link .arrow {
      font-size: 0.75rem;
      color: #94a3b8;
      transition: transform 0.2s ease;
    }

    .mobile-nav-link:hover .arrow {
      transform: translateX(3px);
    }

    .mobile-divider {
      height: 1px;
      background: var(--go-outline-variant, #4d4635);
      margin: 0.5rem 1.5rem;
    }

    /* Mobile Account Section */
    .mobile-account {
      padding: 0.5rem 1rem;
    }

    .mobile-user-info {
      display: flex;
      align-items: center;
      gap: 0.875rem;
      padding: 1rem;
      background: var(--go-surface-container, #1a1918);
      border: 1px solid var(--go-outline-variant, #4d4635);
      border-radius: 2px;
      margin-bottom: 0.75rem;
    }

    .mobile-avatar {
      width: 48px;
      height: 48px;
      display: flex;
      align-items: center;
      justify-content: center;
      background: linear-gradient(135deg, var(--primary-color, #2563eb) 0%, var(--primary-dark, #1d4ed8) 100%);
      border-radius: 50%;
      color: white;
      font-size: 1.25rem;
    }

    .mobile-user-details {
      display: flex;
      flex-direction: column;
      gap: 0.125rem;
    }

    .mobile-user-name {
      font-size: 0.9375rem;
      font-weight: 600;
      color: var(--go-on-surface, #e5e2e1);
    }

    .mobile-user-email {
      font-size: 0.8125rem;
      color: var(--go-on-surface-variant, #d0c5af);
    }

    .mobile-nav-link.logout {
      color: #dc2626;
    }

    .mobile-nav-link.logout:hover {
      background: rgba(220, 38, 38, 0.08);
    }

    /* Mobile Auth Buttons */
    .mobile-auth-buttons {
      padding: 1rem 1.5rem;
      display: flex;
      flex-direction: column;
      gap: 0.75rem;
    }

    .mobile-login-btn {
      display: flex;
      align-items: center;
      justify-content: center;
      gap: 0.5rem;
      padding: 0.875rem 1.5rem;
      font-size: 0.8125rem;
      font-weight: 700;
      text-transform: uppercase;
      letter-spacing: 0.12em;
      color: var(--go-on-gold, #3c2f00);
      background: linear-gradient(135deg, var(--primary-color, #f2ca50) 0%, var(--primary-dark, #d4af37) 100%);
      border-radius: 2px;
      text-decoration: none;
      transition: all 0.2s ease;
    }

    .mobile-login-btn:hover {
      filter: brightness(1.1);
      color: var(--go-on-gold, #3c2f00);
    }

    .mobile-register-btn {
      display: flex;
      align-items: center;
      justify-content: center;
      padding: 0.875rem 1.5rem;
      font-size: 0.8125rem;
      font-weight: 700;
      text-transform: uppercase;
      letter-spacing: 0.12em;
      color: var(--go-gold, #f2ca50);
      background: transparent;
      border: 1px solid rgba(242, 202, 80, 0.3);
      border-radius: 2px;
      text-decoration: none;
      transition: all 0.2s ease;
    }

    .mobile-register-btn:hover {
      background: var(--go-gold-soft, rgba(242,202,80,.1));
      color: var(--go-gold, #f2ca50);
    }

    /* Main Content */
    .main-content {
      flex: 1;
      padding: 0.25rem 0 2rem;
      background: var(--go-bg, #0f0f0e);
    }

    /* ========================================
       RESPONSIVE BREAKPOINTS
       ======================================== */

    /* Tablet and up */
    @media (min-width: 640px) {
      .header-container {
        padding: 1rem 2rem;
        gap: 1rem;
      }

      .brand {
        gap: 0.75rem;
      }

      .brand-logo {
        height: 38px;
      }

      .brand-icon-wrapper {
        width: 42px;
        height: 42px;
        font-size: 1.25rem;
      }

      .brand-text {
        font-size: 1.25rem;
        max-width: none;
      }

      .header-actions {
        gap: 0.5rem;
      }

      .mobile-search {
        padding: 0 2rem 1rem;
      }
    }

    /* Medium screens */
    @media (min-width: 768px) {
      .login-btn {
        display: flex;
      }

      .user-menu-trigger {
        display: flex;
      }
    }

    /* Large screens - Desktop */
    @media (min-width: 1024px) {
      .header-container {
        padding: 0.875rem 2.5rem;
        gap: 1.5rem;
      }

      .brand-text {
        font-size: 1.375rem;
      }

      .desktop-nav {
        display: flex;
      }

      .search-wrapper {
        display: flex;
      }

      .mobile-search {
        display: none;
      }

      .mobile-toggle {
        display: none;
      }
    }

    /* Extra large screens */
    @media (min-width: 1280px) {
      .header-container {
        padding: 0.875rem 3rem;
      }

      .desktop-nav {
        gap: 0.5rem;
      }

      .desktop-nav .nav-link {
        padding: 0.625rem 1.25rem;
      }
    }

    /* Footer Styles */
    .footer-main {
      background: var(--go-surface-lowest, #080807);
      color: var(--go-on-surface-variant, #d0c5af);
      padding: 4rem 0 1.5rem;
      margin-top: auto;
      border-top: 1px solid var(--go-outline-variant, #4d4635);
    }

    .footer-heading {
      color: var(--go-gold, #f2ca50);
      font-family: 'Hanken Grotesk', sans-serif;
      font-weight: 700;
      text-transform: uppercase;
      letter-spacing: 0.2em;
      margin-bottom: 1.5rem;
      font-size: 0.75rem;
    }

    .footer-text {
      color: #9ca3af;
      font-size: 0.875rem;
      line-height: 1.6;
    }

    .social-links {
      display: flex;
      gap: 1rem;
      margin-top: 1rem;
    }

    .social-link {
      width: 40px;
      height: 40px;
      border-radius: 50%;
      background: rgba(255, 255, 255, 0.1);
      display: flex;
      align-items: center;
      justify-content: center;
      color: white;
      text-decoration: none;
      transition: all 0.3s ease;
      font-size: 1.25rem;
    }

    .social-link:hover {
      background: var(--primary-color, #2563eb);
      color: white;
      transform: translateY(-3px);
    }

    .footer-links {
      list-style: none;
      padding: 0;
      margin: 0;
    }

    .footer-links li {
      margin-bottom: 0.75rem;
    }

    .footer-links a {
      color: #9ca3af;
      text-decoration: none;
      font-size: 0.875rem;
      transition: color 0.2s ease;
    }

    .footer-links a:hover {
      color: white;
    }

    .newsletter-form {
      margin-top: 1rem;
    }

    .newsletter-form .form-control {
      background: rgba(255, 255, 255, 0.1);
      border: 1px solid rgba(255, 255, 255, 0.2);
      color: white;
      font-size: 0.875rem;
    }

    .newsletter-form .form-control::placeholder {
      color: rgba(255, 255, 255, 0.5);
    }

    .newsletter-form .form-control:focus {
      background: rgba(255, 255, 255, 0.15);
      border-color: var(--primary-color, #2563eb);
      color: white;
      box-shadow: none;
    }

    .newsletter-form .btn-primary {
      background: var(--primary-color, #2563eb);
      border-color: var(--primary-color, #2563eb);
    }

    .newsletter-form .btn-primary:hover {
      background: var(--primary-dark, #1d4ed8);
      border-color: var(--primary-dark, #1d4ed8);
    }

    .footer-bottom {
      border-top: 1px solid rgba(255, 255, 255, 0.1);
      margin-top: 2rem;
      padding-top: 1.5rem;
      font-size: 0.875rem;
      color: #9ca3af;
    }

    .footer-link {
      color: #9ca3af;
      text-decoration: none;
      transition: color 0.2s ease;
    }

    .footer-link:hover {
      color: white;
    }

    /* Floating WhatsApp Button */
    .whatsapp-fab {
      position: fixed;
      bottom: 24px;
      right: 24px;
      width: 56px;
      height: 56px;
      border-radius: 50%;
      background: #25d366;
      color: white;
      display: flex;
      align-items: center;
      justify-content: center;
      font-size: 1.75rem;
      text-decoration: none;
      box-shadow: 0 6px 20px rgba(37, 211, 102, 0.45);
      z-index: 1500;
      transition: transform 0.2s ease, box-shadow 0.2s ease;
      animation: whatsapp-pulse 2.4s ease-in-out infinite;
    }

    .whatsapp-fab:hover {
      transform: scale(1.08);
      color: white;
      box-shadow: 0 8px 24px rgba(37, 211, 102, 0.6);
    }

    .whatsapp-fab:focus-visible {
      outline: 3px solid rgba(37, 211, 102, 0.4);
      outline-offset: 3px;
    }

    @keyframes whatsapp-pulse {
      0%, 100% { box-shadow: 0 6px 20px rgba(37, 211, 102, 0.45), 0 0 0 0 rgba(37, 211, 102, 0.5); }
      50%      { box-shadow: 0 6px 20px rgba(37, 211, 102, 0.45), 0 0 0 14px rgba(37, 211, 102, 0); }
    }

    @media (max-width: 480px) {
      .whatsapp-fab {
        bottom: 16px;
        right: 16px;
        width: 52px;
        height: 52px;
        font-size: 1.625rem;
      }
    }

    /* Scroll-to-top button (bottom-left to avoid the WhatsApp/chat FABs on the right) */
    .scroll-top-fab {
      position: fixed;
      bottom: 24px;
      left: 24px;
      width: 48px;
      height: 48px;
      border-radius: 50%;
      background: linear-gradient(135deg, var(--primary-color, #2563eb) 0%, var(--primary-dark, #1d4ed8) 100%);
      color: white;
      border: none;
      display: flex;
      align-items: center;
      justify-content: center;
      font-size: 1.25rem;
      cursor: pointer;
      box-shadow: 0 6px 20px rgba(37, 99, 235, 0.4);
      opacity: 0;
      visibility: hidden;
      transform: translateY(16px);
      transition: opacity 0.25s ease, transform 0.25s ease, visibility 0.25s ease, box-shadow 0.2s ease;
      z-index: 1500;
    }

    .scroll-top-fab.visible {
      opacity: 1;
      visibility: visible;
      transform: translateY(0);
    }

    .scroll-top-fab:hover {
      box-shadow: 0 8px 24px rgba(37, 99, 235, 0.55);
      transform: translateY(-2px);
    }

    .scroll-top-fab:focus-visible {
      outline: 3px solid rgba(37, 99, 235, 0.4);
      outline-offset: 3px;
    }

    @media (max-width: 480px) {
      .scroll-top-fab {
        bottom: 16px;
        left: 16px;
        width: 44px;
        height: 44px;
        font-size: 1.125rem;
      }
    }

    /* Responsive Styles */
    @media (max-width: 991px) {
      .navbar-collapse {
        display: none !important;
      }

      .search-bar {
        width: 100%;
      }
    }

    @media (max-width: 768px) {
      .main-content {
        padding: 1rem 0;
      }

      .footer-main {
        padding: 2rem 0 1rem;
      }

      .footer-heading {
        font-size: 1rem;
        margin-bottom: 1rem;
      }

      .footer-bottom {
        text-align: center;
      }

      .footer-bottom .col-md-6 {
        margin-bottom: 0.5rem;
      }
    }
  `]
})
export class CustomerLayoutComponent implements OnInit, OnDestroy {
  private authService = inject(AuthService);
  private cartService = inject(CartService);
  private router = inject(Router);
  private platformId = inject(PLATFORM_ID);
  themeService = inject(ThemeService);

  // Gilded Orchard scroll-reveal wiring.
  private revealObserver?: IntersectionObserver;
  private routerSub?: Subscription;

  mobileMenuOpen = signal(false);
  isScrolled = signal(false);
  showScrollTop = signal(false);
  searchFocused = signal(false);
  searchTerm = '';
  newsletterEmail = '';
  currentYear = new Date().getFullYear();

  cartItemCount = this.cartService.totalItems;
  isAuthenticated = this.authService.isAuthenticated;
  currentUser = toSignal(this.authService.currentUser$);

  // Re-derive the WhatsApp link whenever the cached store info updates.
  whatsappLink = computed(() => {
    // Touch the signal so this recomputes when store info refreshes.
    this.themeService.storeInfo();
    return this.themeService.getWhatsappLink(`Hi ${this.themeService.getBrandName()}, I have a question.`);
  });

  @HostListener('window:scroll')
  onScroll(): void {
    const scrollY = window.scrollY;
    this.isScrolled.set(scrollY > 20);
    this.showScrollTop.set(scrollY > 400);
  }

  scrollToTop(): void {
    window.scrollTo({ top: 0, behavior: 'smooth' });
  }

  ngOnInit(): void {
    // Load cart when layout initializes
    if (this.isAuthenticated()) {
      this.cartService.loadCart().subscribe();
    }

    // Load public store info (social URLs, WhatsApp number, address) so the
    // footer and floating WhatsApp button stay in sync with admin settings.
    this.themeService.getStoreInfo().subscribe();

    // Set up the storefront scroll-reveal animation. Only runs in the browser;
    // if IntersectionObserver is unavailable, content simply stays visible.
    this.initScrollReveal();
  }

  ngOnDestroy(): void {
    // Reset body overflow and close mobile menu when component is destroyed
    document.body.style.overflow = '';
    this.mobileMenuOpen.set(false);
    this.revealObserver?.disconnect();
    this.routerSub?.unsubscribe();
  }

  /**
   * Reveal-on-scroll for elements tagged `.go-reveal`. Adds `.go-reveal-ready` to
   * the layout root (which opts the CSS into the hidden->fade-up behaviour) and
   * re-scans the DOM on every navigation so newly rendered pages animate too.
   */
  private initScrollReveal(): void {
    if (!isPlatformBrowser(this.platformId) || typeof IntersectionObserver === 'undefined') {
      return;
    }
    const root = document.querySelector('.customer-layout');
    root?.classList.add('go-reveal-ready');

    this.revealObserver = new IntersectionObserver((entries) => {
      for (const entry of entries) {
        if (entry.isIntersecting) {
          entry.target.classList.add('active');
          this.revealObserver?.unobserve(entry.target);
        }
      }
    }, { threshold: 0.08, rootMargin: '0px 0px -80px 0px' });

    const scan = () => {
      // Defer so the newly navigated view is in the DOM before we observe it.
      setTimeout(() => {
        document.querySelectorAll('.go-reveal:not(.active)').forEach(el => this.revealObserver?.observe(el));
      }, 60);
    };
    scan();
    this.routerSub = this.router.events
      .pipe(filter(e => e instanceof NavigationEnd))
      .subscribe(() => scan());
  }

  toggleMobileMenu(): void {
    this.mobileMenuOpen.update(value => {
      const newValue = !value;
      // Prevent body scroll when mobile menu is open
      document.body.style.overflow = newValue ? 'hidden' : '';
      return newValue;
    });
  }

  performSearch(): void {
    if (this.searchTerm.trim()) {
      this.router.navigate(['/shop/products'], {
        queryParams: { search: this.searchTerm.trim() }
      });
      this.searchTerm = '';
      // Close mobile menu if open
      if (this.mobileMenuOpen()) {
        this.toggleMobileMenu();
      }
    }
  }

  subscribeNewsletter(): void {
    if (this.newsletterEmail.trim()) {
      // TODO: Implement newsletter subscription
      console.log('Subscribe to newsletter:', this.newsletterEmail);
      this.newsletterEmail = '';
    }
  }

  logout(): void {
    this.authService.logout();
    this.router.navigate(['/auth/login']);
  }

  getUserInitials(): string {
    const user = this.currentUser();
    if (!user) return 'U';

    const first = user.firstName?.charAt(0)?.toUpperCase() || '';
    const last = user.lastName?.charAt(0)?.toUpperCase() || '';

    return first + last || 'U';
  }
}
