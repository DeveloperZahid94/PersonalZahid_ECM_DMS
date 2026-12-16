import { Component, inject, signal, computed, OnDestroy, OnInit } from '@angular/core';
import { CommonModule } from '@angular/common';
import { RouterOutlet, RouterLink, RouterLinkActive, Router } from '@angular/router';
import { MatProgressBarModule } from '@angular/material/progress-bar';
import { ImpersonationBannerComponent } from '../../shared/impersonation-banner/impersonation-banner.component';
import { AdminAlertsBannerComponent } from '../../shared/components/admin-alerts-banner/admin-alerts-banner.component';
import { AuthService } from '../../core/services/auth.service';
import { NotificationService } from '../../core/services/notification.service';
import { LoadingService } from '../../core/services/loading.service';
import { ThemeService } from '../../core/services/theme.service';
import { MenuAccessService } from '../../core/services/menu-access.service';
import { UserRole } from '../../core/models';

interface NavItem {
  label: string;
  icon: string;
  route: string;
  badge?: number;
}

@Component({
  selector: 'app-admin-layout',
  standalone: true,
  imports: [
    CommonModule,
    RouterOutlet,
    RouterLink,
    RouterLinkActive,
    MatProgressBarModule,
    ImpersonationBannerComponent,
    AdminAlertsBannerComponent
  ],
  template: `
    <!-- Sidebar -->
    <aside class="sidebar d-flex flex-column" [class.sidebar-collapsed]="sidebarCollapsed()" [class.show]="mobileMenuOpen()">
      <!-- Logo -->
      <div class="p-3 border-bottom border-secondary">
        <div class="d-flex align-items-center">
          @if (themeService.getLogoUrl()) {
            <img [src]="themeService.getLogoUrl()" alt="Logo" class="brand-logo" style="width: 40px; height: 40px; object-fit: contain;">
          } @else {
            <div class="bg-primary rounded d-flex align-items-center justify-content-center"
                 style="width: 40px; height: 40px;">
              <i class="bi bi-shop text-white fs-5"></i>
            </div>
          }
          @if (!sidebarCollapsed()) {
            <span class="ms-3 text-white fw-bold fs-5">{{ themeService.getBrandName() }}</span>
          }
        </div>
      </div>

      <!-- Navigation -->
      <nav class="flex-grow-1 overflow-auto py-3">
        @if (menusLoading()) {
          <div class="d-flex justify-content-center py-4">
            <div class="spinner-border spinner-border-sm text-secondary" role="status">
              <span class="visually-hidden">Loading...</span>
            </div>
          </div>
        } @else {
          <ul class="nav flex-column">
            @for (item of navItems(); track item.route) {
              <li class="nav-item">
                <a class="nav-link d-flex align-items-center"
                   [routerLink]="item.route"
                   routerLinkActive="active"
                   [routerLinkActiveOptions]="{ exact: item.route === '/dashboard' }"
                   (click)="closeMobileMenu()">
                  <i class="bi bi-{{ item.icon }}"></i>
                  @if (!sidebarCollapsed()) {
                    <span>{{ item.label }}</span>
                    @if (item.badge && item.badge > 0) {
                      <span class="badge bg-danger ms-auto">{{ item.badge }}</span>
                    }
                  }
                </a>
              </li>
            }
          </ul>
        }
      </nav>

      <!-- User Section -->
      <div class="p-3 border-top border-secondary">
        @if (!sidebarCollapsed()) {
          <div class="d-flex align-items-center mb-3">
            <div class="avatar bg-secondary text-white">
              {{ userInitials() }}
            </div>
            <div class="ms-3 overflow-hidden">
              <p class="mb-0 text-white small fw-medium text-truncate">{{ userName() }}</p>
              <p class="mb-0 text-muted small text-truncate">{{ userEmail() }}</p>
            </div>
          </div>
        }
        <button class="btn btn-outline-light btn-sm w-100" (click)="logout()">
          <i class="bi bi-box-arrow-right me-2"></i>
          @if (!sidebarCollapsed()) {
            <span>Logout</span>
          }
        </button>
      </div>
    </aside>

    <!-- Main Content -->
    <div class="main-content" [class.sidebar-collapsed-content]="sidebarCollapsed()">
      <app-impersonation-banner></app-impersonation-banner>
      <app-admin-alerts-banner></app-admin-alerts-banner>
      <!-- Top Navbar -->
      <nav class="navbar top-navbar px-4">
        <div class="d-flex align-items-center">
          <button class="btn btn-link text-dark p-0 me-3" (click)="toggleSidebar()">
            <i class="bi bi-list fs-4"></i>
          </button>
          <h5 class="mb-0 fw-semibold">{{ pageTitle() }}</h5>
        </div>

        <div class="d-flex align-items-center gap-3">
          <!-- Settings -->
          <a class="btn btn-link text-dark p-2"
             routerLink="/settings"
             routerLinkActive="text-primary"
             title="Settings">
            <i class="bi bi-gear fs-5"></i>
          </a>

          <!-- Notifications Dropdown -->
          <div class="dropdown">
            <button class="btn btn-link text-dark position-relative p-2"
                    data-bs-toggle="dropdown"
                    aria-expanded="false">
              <i class="bi bi-bell fs-5"></i>
              @if (notificationService.unreadCount() > 0) {
                <span class="position-absolute top-0 start-100 translate-middle badge rounded-pill bg-danger">
                  {{ notificationService.unreadCount() }}
                </span>
              }
            </button>
            <div class="dropdown-menu dropdown-menu-end" style="width: 300px;">
              <h6 class="dropdown-header">Notifications</h6>
              @if (notificationService.unreadCount() === 0) {
                <div class="text-center py-4 text-muted">
                  <i class="bi bi-bell-slash fs-1 d-block mb-2"></i>
                  <span>No new notifications</span>
                </div>
              } @else {
                <a class="dropdown-item" [routerLink]="notificationsRoute()">
                  <i class="bi bi-eye me-2"></i>View all notifications
                </a>
              }
            </div>
          </div>

          <!-- User Dropdown -->
          <div class="dropdown">
            <button class="btn btn-link p-0" data-bs-toggle="dropdown" aria-expanded="false">
              <div class="avatar bg-primary text-white">
                {{ userInitials() }}
              </div>
            </button>
            <div class="dropdown-menu dropdown-menu-end">
              <div class="px-3 py-2 border-bottom">
                <p class="mb-0 fw-medium">{{ userName() }}</p>
                <p class="mb-0 small text-muted">{{ userEmail() }}</p>
              </div>
              <a class="dropdown-item" href="javascript:void(0)" (click)="logout()">
                <i class="bi bi-box-arrow-right me-2"></i>Logout
              </a>
            </div>
          </div>
        </div>
      </nav>

      <!-- Loading Bar -->
      @if (loadingService.isLoading()) {
        <mat-progress-bar mode="indeterminate" class="position-absolute" style="top: 64px; left: 0; right: 0; z-index: 1000;"></mat-progress-bar>
      }

      <!-- Page Content -->
      <main class="page-container">
        <router-outlet></router-outlet>
      </main>
    </div>

    <!-- Mobile Overlay -->
    @if (mobileMenuOpen()) {
      <div class="position-fixed top-0 start-0 w-100 h-100 bg-dark bg-opacity-50"
           style="z-index: 999;"
           (click)="closeMobileMenu()"></div>
    }
  `,
  styles: [`
    :host {
      display: block;
    }

    .sidebar {
      position: fixed;
      left: 0;
      top: 0;
      bottom: 0;
      width: 260px;
      background-color: var(--sidebar-bg, #1e293b);
      z-index: 1000;
      transition: width 0.3s ease;
    }

    .sidebar-collapsed {
      width: 72px;
    }

    .sidebar .nav-link {
      color: var(--sidebar-text, #94a3b8);
      padding: 12px 20px;
      margin: 4px 12px;
      border-radius: 8px;
      transition: all 0.2s ease;
    }

    .sidebar .nav-link:hover {
      background-color: var(--sidebar-hover, #334155);
      color: #fff;
    }

    .sidebar .nav-link.active {
      background-color: var(--primary-color, #3b82f6);
      color: #fff;
    }

    .sidebar .nav-link i {
      font-size: 1.25rem;
      width: 24px;
      margin-right: 12px;
    }

    .sidebar-collapsed .nav-link {
      justify-content: center;
      padding: 12px;
      margin: 4px 8px;
    }

    .sidebar-collapsed .nav-link i {
      margin-right: 0;
    }

    .sidebar-collapsed .nav-link span,
    .sidebar-collapsed .nav-link .badge {
      display: none;
    }

    .main-content {
      margin-left: 260px;
      min-height: 100vh;
      background-color: var(--body-bg, #f5f5f5);
      transition: margin-left 0.3s ease;
    }

    .sidebar-collapsed-content {
      margin-left: 72px;
    }

    .top-navbar {
      height: 64px;
      background-color: var(--header-bg, #fff);
      box-shadow: 0 2px 4px rgba(0, 0, 0, 0.1);
      display: flex;
      align-items: center;
      justify-content: space-between;
      position: sticky;
      top: 0;
      z-index: 100;
    }

    .avatar {
      width: 40px;
      height: 40px;
      border-radius: 50%;
      display: flex;
      align-items: center;
      justify-content: center;
      font-weight: 600;
      font-size: 14px;
    }

    @media (max-width: 991.98px) {
      /* On mobile/tablet the sidebar is an off-canvas drawer: hidden off the
         left edge until it gets the "show" class. Force full width here so a
         lingering "sidebar-collapsed" class can't render it as a 72px rail. */
      .sidebar,
      .sidebar.sidebar-collapsed {
        width: 260px;
        transform: translateX(-100%);
      }

      .sidebar.show {
        transform: translateX(0);
      }

      .main-content,
      .sidebar-collapsed-content {
        margin-left: 0;
      }
    }
  `]
})
export class AdminLayoutComponent implements OnDestroy, OnInit {
  authService = inject(AuthService);
  notificationService = inject(NotificationService);
  loadingService = inject(LoadingService);
  themeService = inject(ThemeService);
  menuAccessService = inject(MenuAccessService);
  private router = inject(Router);

  sidebarCollapsed = signal(false);
  mobileMenuOpen = signal(false);
  menusLoading = signal(true);

  // Default fallback menus for Admin/SuperAdmin
  private defaultNavItems: NavItem[] = [
    { label: 'Dashboard', icon: 'speedometer2', route: '/dashboard' },
    { label: 'Categories', icon: 'grid', route: '/categories' },
    { label: 'Tax Classes', icon: 'percent', route: '/tax-classes' },
    { label: 'Products', icon: 'box-seam', route: '/products' },
    { label: 'Orders', icon: 'cart3', route: '/orders' },
    { label: 'Delivery', icon: 'truck', route: '/delivery-management' },
    { label: 'Reviews', icon: 'star', route: '/reviews' },
    { label: 'Returns', icon: 'arrow-return-left', route: '/returns' },
    { label: 'Banners', icon: 'images', route: '/banners' },
    { label: 'Reports', icon: 'graph-up', route: '/reports' },
    { label: 'Notifications', icon: 'bell', route: '/notifications' },
    { label: 'Stock Alerts', icon: 'bell-fill', route: '/stock-notifications' }
    // Settings lives in the top toolbar (gear icon), not the sidebar.
    // 'Chat' is intentionally NOT in the fallback list. It only appears in the sidebar
    // when SuperAdmin grants the 'chat' menu key under Menu Access; visibility is
    // driven by `userMenus` below (the dynamic, permission-aware path).
  ];

  // Nav items for Delivery Agents only
  private deliveryAgentNavItems: NavItem[] = [
    { label: 'My Dashboard', icon: 'speedometer2', route: '/delivery/dashboard' },
    { label: 'My Earnings', icon: 'wallet2', route: '/delivery/earnings' },
    { label: 'Notifications', icon: 'bell', route: '/delivery/notifications' }
  ];

  // Dynamic nav items based on user's role and menu access
  navItems = computed((): NavItem[] => {
    const user = this.authService.user();

    // If user is a Delivery Agent, only show delivery agent menus
    if (user?.role === UserRole.DeliveryAgent) {
      return this.deliveryAgentNavItems;
    }

    // For Admin/SuperAdmin, use menu access or fallback to defaults
    const userMenus = this.menuAccessService.userMenus();

    if (userMenus.length === 0) {
      return this.menusLoading() ? [] : this.defaultNavItems;
    }

    return userMenus
      // Settings now lives in the top toolbar, so keep it out of the sidebar.
      .filter(menu => menu.route !== '/settings')
      .map(menu => ({
        label: menu.label,
        icon: menu.icon,
        route: menu.route,
        badge: undefined
      }));
  });

  pageTitle = computed(() => {
    const url = this.router.url;
    if (url.includes('dashboard')) return 'Dashboard';
    if (url.includes('tax-classes')) return 'Tax Classes';
    if (url.includes('categories')) return 'Categories';
    if (url.includes('products')) return 'Products';
    if (url.includes('delivery-management')) return 'Delivery Management';
    if (url.includes('delivery')) return 'Delivery Dashboard';
    if (url.includes('orders')) return 'Orders';
    if (url.includes('reviews')) return 'Reviews';
    if (url.includes('returns')) return 'Returns';
    if (url.includes('reports')) return 'Reports';
    if (url.includes('stock-notifications')) return 'Stock Alerts';
    if (url.includes('notifications')) return 'Notifications';
    if (url.includes('banners')) return 'Banner Management';
    if (url.includes('settings')) return 'Settings';
    return 'Admin Portal';
  });

  userName = computed(() => {
    const user = this.authService.user();
    return user ? `${user.firstName} ${user.lastName}` : 'Admin User';
  });

  userEmail = computed(() => {
    return this.authService.user()?.email || '';
  });

  userInitials = computed(() => {
    const user = this.authService.user();
    if (user) {
      return `${user.firstName.charAt(0)}${user.lastName.charAt(0)}`.toUpperCase();
    }
    return 'AU';
  });

  notificationsRoute = computed(() => {
    const user = this.authService.user();
    return user?.role === UserRole.DeliveryAgent ? '/delivery/notifications' : '/notifications';
  });

  private notificationSubscription: any;
  private menuSubscription: any;

  constructor() {
    this.notificationSubscription = this.notificationService.startPolling().subscribe();
    this.checkScreenSize();
    window.addEventListener('resize', () => this.checkScreenSize());
  }

  ngOnInit(): void {
    // Load user's accessible menus
    this.menuSubscription = this.menuAccessService.loadMyMenus().subscribe({
      next: () => {
        this.menusLoading.set(false);
      },
      error: () => {
        this.menusLoading.set(false);
      }
    });
  }

  ngOnDestroy(): void {
    if (this.notificationSubscription) {
      this.notificationSubscription.unsubscribe();
    }
    if (this.menuSubscription) {
      this.menuSubscription.unsubscribe();
    }
  }

  private checkScreenSize(): void {
    if (window.innerWidth < 992) {
      // Mobile/tablet: the sidebar is an off-canvas drawer toggled via `.show`,
      // NOT the collapsible rail. Keep it un-collapsed so the drawer opens at
      // full width and the nav labels render (they're hidden when collapsed).
      this.sidebarCollapsed.set(false);
    } else {
      // Leaving mobile/tablet: ensure the off-canvas drawer state is cleared
      // so the overlay and `.show` class don't linger on desktop.
      this.mobileMenuOpen.set(false);
    }
  }

  toggleSidebar(): void {
    // On mobile/tablet the sidebar is an off-canvas drawer toggled via `.show`,
    // so the hamburger must open/close the mobile menu rather than collapse the rail.
    if (window.innerWidth < 992) {
      this.mobileMenuOpen.update(v => !v);
    } else {
      this.sidebarCollapsed.update(v => !v);
    }
  }

  closeMobileMenu(): void {
    this.mobileMenuOpen.set(false);
  }

  logout(): void {
    this.menuAccessService.clearState();
    this.authService.logout();
  }
}
