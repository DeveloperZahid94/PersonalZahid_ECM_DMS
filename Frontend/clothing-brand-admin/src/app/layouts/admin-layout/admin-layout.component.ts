import { Component, ElementRef, HostListener, OnDestroy, OnInit, computed, effect, inject, signal, untracked, viewChild } from '@angular/core';
import { toSignal } from '@angular/core/rxjs-interop';
import { CommonModule } from '@angular/common';
import { NavigationEnd, Router, RouterLink, RouterLinkActive, RouterOutlet } from '@angular/router';
import { filter, map } from 'rxjs/operators';
import { ImpersonationBannerComponent } from '../../shared/impersonation-banner/impersonation-banner.component';
import { AdminAlertsBannerComponent } from '../../shared/components/admin-alerts-banner/admin-alerts-banner.component';
import { DepthStageDirective } from '../../shared/directives/depth-stage.directive';
import { AuthService } from '../../core/services/auth.service';
import { NotificationService } from '../../core/services/notification.service';
import { ChatService, OrderPlacedEvent } from '../../core/services/chat.service';
import { CounterSaleService } from '../../core/services/counter-sale.service';
import { LoadingService } from '../../core/services/loading.service';
import { DemoModeService } from '../../core/services/demo-mode.service';
import { ThemeService } from '../../core/services/theme.service';
import { MenuAccessService } from '../../core/services/menu-access.service';
import { NotificationDto, UserRole } from '../../core/models';

interface NavItem {
  label: string;
  icon: string;
  route: string;
  badge?: number;
}

/** Sidebar sections, in display order. Anything not listed lands in "More". */
const NAV_GROUPS: { label: string; routes: string[] }[] = [
  { label: 'Overview', routes: ['/dashboard', '/reports', '/expenses', '/delivery/dashboard', '/delivery/earnings'] },
  { label: 'Orders', routes: ['/orders', '/counter-sale', '/delivery-management', '/returns'] },
  { label: 'Catalogue', routes: ['/products', '/categories', '/stock-notifications', '/tax-classes', '/size-charts'] },
  { label: 'Customers', routes: ['/users', '/reviews', '/chat', '/contact-messages', '/notifications', '/delivery/notifications'] },
  { label: 'Storefront', routes: ['/shop-design', '/banners'] }
];

@Component({
  selector: 'app-admin-layout',
  standalone: true,
  imports: [
    CommonModule,
    RouterOutlet,
    RouterLink,
    RouterLinkActive,
    DepthStageDirective,
    ImpersonationBannerComponent,
    AdminAlertsBannerComponent
  ],
  template: `
    <aside class="sidebar" [class.sidebar-collapsed]="sidebarCollapsed()" [class.show]="mobileMenuOpen()" aria-label="Admin navigation">
      <a class="brand" [routerLink]="navItems()[0]?.route ?? '/dashboard'" [attr.aria-label]="themeService.getBrandName() + ' dashboard'">
        @if (themeService.getLogoUrl()) {
          <img [src]="themeService.getLogoUrl()" alt="" class="brand-logo">
        } @else {
          <span class="brand-mark" aria-hidden="true">{{ brandInitial() }}</span>
        }
        <span class="brand-name">{{ themeService.getBrandName() }}</span>
      </a>

      <nav class="nav-scroll">
        @if (menusLoading()) {
          @for (i of [1, 2, 3, 4, 5, 6]; track i) { <span class="nav-skeleton" [style.animation-delay.ms]="i * 90"></span> }
          <span class="visually-hidden" role="status">Loading menu</span>
        } @else {
          @for (group of navGroups(); track group.label) {
            <p class="nav-group">{{ group.label }}</p>
            @for (item of group.items; track item.route) {
              <a class="side-link"
                 [routerLink]="item.route"
                 routerLinkActive="active"
                 ariaCurrentWhenActive="page"
                 [routerLinkActiveOptions]="{ exact: item.route === '/dashboard' }"
                 [attr.title]="sidebarCollapsed() ? item.label : null"
                 (click)="closeMobileMenu()">
                <span class="side-icon"><i class="bi bi-{{ item.icon }}" aria-hidden="true"></i></span>
                <span class="side-label">{{ item.label }}</span>
                @if (item.badge && item.badge > 0) { <span class="side-badge">{{ item.badge }}</span> }
              </a>
            }
          }
        }
      </nav>

      <div class="me">
        <span class="me-avatar" aria-hidden="true">{{ userInitials() }}</span>
        <span class="me-text">
          <strong>{{ userName() }}</strong>
          <small>{{ userEmail() }}</small>
        </span>
        <button class="me-out" type="button" (click)="logout()" title="Log out" aria-label="Log out">
          <i class="bi bi-box-arrow-right"></i>
        </button>
      </div>
    </aside>

    <div class="main-content" [class.sidebar-collapsed-content]="sidebarCollapsed()">
      <app-impersonation-banner></app-impersonation-banner>
      <app-admin-alerts-banner></app-admin-alerts-banner>

      <header class="top-navbar" [class.demo-on]="demo.active()">
        <button class="top-btn" type="button" (click)="toggleSidebar()" aria-label="Toggle menu">
          <i class="bi bi-layout-sidebar"></i>
        </button>
        <p class="where">
          @if (current().group) { <span>{{ current().group }}</span><i class="bi bi-chevron-right" aria-hidden="true"></i> }
          <strong>{{ current().label }}</strong>
        </p>

        <button class="jump" type="button" (click)="openJump()" aria-keyshortcuts="Control+K">
          <i class="bi bi-search" aria-hidden="true"></i><span>Jump to a page</span><kbd>Ctrl K</kbd>
        </button>

        @if (demo.available()) {
          <button class="demo-switch" type="button" role="switch" [attr.aria-checked]="demo.active()" aria-label="Demo mode"
                  [disabled]="demo.busy()" (click)="demo.toggle(sectionPath())"
                  [title]="demo.active() ? 'Go back to your real store' : 'Try the admin with sample data'">
            <span class="demo-text">{{ demo.busy() ? 'Preparing…' : 'Demo' }}</span>
            <span class="demo-track" aria-hidden="true"><span class="demo-knob"></span></span>
          </button>
        }

        <a class="top-btn" routerLink="/settings" routerLinkActive="on" title="Settings" aria-label="Settings">
          <i class="bi bi-gear"></i>
        </a>

        <div class="dropdown">
          <button class="top-btn" type="button" data-bs-toggle="dropdown" aria-expanded="false" aria-label="Notifications"
                  [class.ringing]="bellRinging()" (click)="loadBell()">
            <i class="bi bi-bell"></i>
            @if (notificationService.unreadCount() > 0) {
              <span class="top-count">{{ notificationService.unreadCount() > 99 ? '99+' : notificationService.unreadCount() }}</span>
            }
          </button>
          <div class="dropdown-menu dropdown-menu-end bell-menu">
            @if (bellItems().length === 0) {
              <p class="bell-empty"><i class="bi bi-bell-slash" aria-hidden="true"></i>{{ bellLoading() ? 'Loading…' : "You're all caught up" }}</p>
            } @else {
              @for (n of bellItems(); track n.id) {
                <button type="button" class="dropdown-item bell-item" (click)="openNotification(n)">
                  <i class="bi" [class]="n.type === 'OrderCreated' ? 'bi-bag-check' : 'bi-bell'" aria-hidden="true"></i>
                  <span>
                    <strong>{{ n.title }}</strong>
                    <small>{{ n.message }}</small>
                    @if (n.timeAgo) { <em>{{ n.timeAgo }}</em> }
                  </span>
                </button>
              }
            }
            <a class="dropdown-item bell-all" [routerLink]="notificationsRoute()">
              <i class="bi bi-eye me-2"></i>See all notifications
            </a>
          </div>
        </div>

        <div class="dropdown">
          <button class="top-avatar" type="button" data-bs-toggle="dropdown" aria-expanded="false" aria-label="Account menu">
            {{ userInitials() }}
          </button>
          <div class="dropdown-menu dropdown-menu-end">
            <div class="px-3 py-2">
              <p class="mb-0 fw-bold">{{ userName() }}</p>
              <p class="mb-0 small text-muted">{{ userEmail() }}</p>
            </div>
            <button class="dropdown-item" type="button" (click)="logout()">
              <i class="bi bi-box-arrow-right me-2"></i>Log out
            </button>
          </div>
        </div>

        @if (loadingService.isLoading()) { <span class="top-progress" role="progressbar" aria-label="Loading"></span> }
      </header>

      @if (demo.active()) {
        <div class="demo-bar" role="status">
          <i class="bi bi-stars" aria-hidden="true"></i>
          <p><strong>You're in demo mode.</strong> Everything here is sample data. Your real store isn't affected.</p>
          <button type="button" (click)="demo.reset(sectionPath())" [disabled]="demo.busy()">Reset demo data</button>
          <button type="button" class="leave" (click)="demo.toggle(sectionPath())">Back to my store</button>
        </div>
      }
      @if (demo.error()) {
        <div class="demo-bar failed" role="alert">
          <i class="bi bi-exclamation-triangle" aria-hidden="true"></i>
          <p>{{ demo.error() }}</p>
          <button type="button" (click)="demo.error.set('')">Dismiss</button>
        </div>
      }

      @if (orderToasts().length) {
        <div class="order-toasts" role="status" aria-live="polite">
          @for (t of orderToasts(); track t.orderId) {
            <div class="order-toast">
              <i class="bi bi-bag-check-fill" aria-hidden="true"></i>
              <div class="order-toast-text">
                <strong>New order · {{ t.amount }}</strong>
                <span>{{ t.orderNumber }}</span>
                <small>{{ t.customer }} · {{ t.items }} item{{ t.items === 1 ? '' : 's' }} · {{ t.paymentMethod }}</small>
              </div>
              <div class="order-toast-actions">
                <button type="button" class="view" (click)="viewOrder(t)">View</button>
                <button type="button" class="close-toast" (click)="dismissToast(t)" aria-label="Dismiss"><i class="bi bi-x-lg"></i></button>
              </div>
            </div>
          }
        </div>
      }

      <main class="page-container" admDepthStage>
        <router-outlet></router-outlet>
      </main>
    </div>

    @if (mobileMenuOpen()) { <div class="scrim" (click)="closeMobileMenu()"></div> }

    <dialog #jumpDialog class="jump-dialog" aria-label="Jump to a page" (click)="onJumpBackdrop($event)" (close)="jumpQuery.set('')">
      <div class="jump-field">
        <i class="bi bi-search" aria-hidden="true"></i>
        <input #jumpInput type="text" placeholder="Where to?" autocomplete="off" spellcheck="false" aria-label="Page name"
               [value]="jumpQuery()"
               (input)="jumpQuery.set(jumpInput.value); jumpIndex.set(0)"
               (keydown)="onJumpKey($event)">
        <kbd>Esc</kbd>
      </div>
      <ul class="jump-list">
        @for (item of jumpResults(); track item.route; let i = $index) {
          <li>
            <button type="button" [class.on]="i === jumpIndex()" (mousemove)="jumpIndex.set(i)" (click)="go(item.route)">
              <i class="bi bi-{{ item.icon }}" aria-hidden="true"></i>{{ item.label }}
            </button>
          </li>
        } @empty { <li class="jump-none">No page called "{{ jumpQuery() }}"</li> }
      </ul>
    </dialog>
  `,
  styles: [`
    :host { display: block; --side-w: 264px; }

    /* ---- Sidebar ---- */
    .sidebar {
      position: fixed; inset: 0 auto 0 0; z-index: 1000;
      display: flex; flex-direction: column;
      width: var(--side-w);
      background:
        radial-gradient(120% 34% at 0% 0%, color-mix(in oklab, var(--adm-side-lit) 85%, transparent), transparent 70%),
        linear-gradient(180deg, var(--adm-side), var(--adm-side-deep));
      box-shadow: inset -1px 0 0 rgb(255 255 255 / 0.07), 18px 0 40px -30px rgb(30 5 16 / 0.8);
      transition: width 0.35s var(--adm-ease), transform 0.35s var(--adm-ease);
      view-transition-name: adm-side;
    }
    .brand {
      display: flex; align-items: center; gap: 12px; padding: 18px 18px 14px;
      color: var(--adm-side-strong); text-decoration: none;
    }
    .brand-logo { width: 42px; height: 42px; object-fit: contain; flex: none; }
    .brand-mark {
      display: grid; place-items: center; flex: none; width: 42px; height: 42px; border-radius: 13px;
      font-weight: 800; font-size: 1.2rem; color: #fff;
      background: linear-gradient(165deg, var(--adm-accent-lit), var(--adm-accent) 60%);
      box-shadow: inset 0 1px 0 rgb(255 255 255 / 0.4), 0 4px 0 var(--adm-accent-edge), 0 12px 18px -8px rgb(0 0 0 / 0.6);
    }
    .brand-name { font-weight: 800; font-size: 1rem; line-height: 1.2; letter-spacing: -0.01em; overflow-wrap: anywhere; }

    .nav-scroll { flex: 1; min-height: 0; overflow: hidden auto; padding: 4px 12px 16px; scrollbar-width: thin; scrollbar-color: rgb(255 255 255 / 0.18) transparent; }
    .nav-group { margin: 16px 10px 6px; font-size: 0.75rem; font-weight: 700; color: color-mix(in oklab, var(--adm-side-text) 72%, transparent); white-space: nowrap; }
    .side-link {
      position: relative; display: flex; align-items: center; gap: 12px; padding: 5px 10px 5px 5px; margin-bottom: 2px; border-radius: 13px;
      color: var(--adm-side-text); text-decoration: none; font-weight: 600; font-size: 0.92rem; white-space: nowrap;
      transition: background 0.2s ease, color 0.2s ease;
    }
    .side-icon {
      display: grid; place-items: center; flex: none; width: 36px; height: 36px; border-radius: 11px; font-size: 1.05rem;
      transition: transform 0.35s var(--adm-ease), background 0.2s ease, box-shadow 0.2s ease, color 0.2s ease;
    }
    .side-link:hover { color: var(--adm-side-strong); background: rgb(255 255 255 / 0.07); }
    .side-link:hover .side-icon { transform: perspective(260px) rotateY(-18deg) scale(1.08); }
    .side-link.active { color: var(--adm-side-strong); background: rgb(255 255 255 / 0.1); box-shadow: inset 0 1px 0 rgb(255 255 255 / 0.08); }
    .side-link.active .side-icon {
      color: #fff;
      background: linear-gradient(165deg, var(--adm-accent-lit), var(--adm-accent) 65%);
      box-shadow: inset 0 1px 0 rgb(255 255 255 / 0.4), 0 3px 0 var(--adm-accent-edge), 0 8px 14px -6px rgb(0 0 0 / 0.6);
      transform: translateY(-1px);
    }
    .side-badge { margin-left: auto; min-width: 22px; padding: 1px 7px; border-radius: 99px; text-align: center; font-size: 0.75rem; font-weight: 800; color: #fff; background: var(--adm-accent); }
    .side-link:focus-visible, .brand:focus-visible, .me-out:focus-visible { outline: 2px solid var(--adm-side-strong); outline-offset: -2px; }
    .nav-skeleton { display: block; height: 36px; margin: 8px 6px; border-radius: 11px; background: rgb(255 255 255 / 0.07); animation: pulse 1.2s ease-in-out infinite alternate; }
    @keyframes pulse { to { opacity: 0.35; } }

    .me { display: flex; align-items: center; gap: 11px; margin: 0 12px 14px; padding: 10px; border-radius: 16px; background: rgb(0 0 0 / 0.2); box-shadow: inset 0 1px 3px rgb(0 0 0 / 0.25); }
    .me-avatar, .top-avatar {
      display: grid; place-items: center; flex: none; width: 38px; height: 38px; border-radius: 12px; border: 0;
      font-weight: 800; font-size: 0.82rem; color: #fff;
      background: linear-gradient(165deg, var(--nut-cashew), var(--nut-almond));
      box-shadow: inset 0 1px 0 rgb(255 255 255 / 0.4), 0 3px 0 #6a3a18;
    }
    .me-text { flex: 1; min-width: 0; line-height: 1.25; }
    .me-text strong, .me-text small { display: block; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
    .me-text strong { color: var(--adm-side-strong); font-size: 0.86rem; }
    .me-text small { color: var(--adm-side-text); font-size: 0.75rem; }
    .me-out { display: grid; place-items: center; flex: none; width: 34px; height: 34px; border: 0; border-radius: 10px; background: transparent; color: var(--adm-side-text); transition: background 0.2s, color 0.2s; }
    .me-out:hover { background: rgb(255 255 255 / 0.12); color: var(--adm-side-strong); }

    .sidebar-collapsed { width: 76px; }
    .sidebar-collapsed :is(.brand-name, .side-label, .side-badge, .me-text) { display: none; }
    .sidebar-collapsed .brand { justify-content: center; padding-inline: 0; }
    .sidebar-collapsed .nav-scroll { padding-inline: 14px; }
    .sidebar-collapsed .side-link { justify-content: center; padding: 6px; }
    .sidebar-collapsed .nav-group { height: 1px; margin: 12px 8px; overflow: hidden; text-indent: -999px; background: rgb(255 255 255 / 0.12); }
    .sidebar-collapsed .me { flex-direction: column; margin-inline: 10px; padding: 9px 6px; }

    /* ---- Top bar ---- */
    .main-content { margin-left: var(--side-w); min-height: 100vh; background: var(--adm-bg); transition: margin-left 0.35s var(--adm-ease); }
    .sidebar-collapsed-content { margin-left: 76px; }
    .top-navbar {
      position: sticky; top: 0; z-index: 100;
      display: flex; align-items: center; gap: 10px;
      height: 68px; padding: 0 24px;
      background: color-mix(in oklab, var(--adm-bg) 86%, transparent);
      backdrop-filter: blur(16px) saturate(1.3);
      border-bottom: 1px solid var(--adm-line); box-shadow: none;
      view-transition-name: adm-top;
    }
    .where { display: flex; align-items: center; gap: 9px; margin: 0 auto 0 4px; min-width: 0; font-size: 0.95rem; white-space: nowrap; }
    .where span { color: var(--adm-muted); }
    .where i { font-size: 0.65rem; color: var(--adm-faint); }
    .where strong { font-weight: 800; overflow: hidden; text-overflow: ellipsis; }
    .top-btn, .top-avatar { position: relative; flex: none; width: 42px; height: 42px; border-radius: 13px; cursor: pointer; }
    .top-btn {
      display: grid; place-items: center; font-size: 1.08rem; color: var(--adm-ink-2); text-decoration: none;
      background: #fff; border: 1px solid var(--adm-line); box-shadow: 0 2px 0 var(--adm-edge);
      transition: transform 0.12s ease, box-shadow 0.12s ease, color 0.2s ease;
    }
    .top-btn:hover, .top-btn.on { color: var(--adm-accent); }
    .top-btn:active, .top-avatar:active { transform: translateY(2px); box-shadow: 0 0 0 var(--adm-edge); }
    .top-count { position: absolute; top: -6px; right: -6px; min-width: 20px; padding: 0 5px; border-radius: 99px; font-size: 0.7rem; line-height: 20px; font-weight: 800; color: #fff; background: var(--adm-accent); box-shadow: 0 0 0 2px var(--adm-bg); }
    .top-progress { position: absolute; inset: auto 0 -1px; height: 2px; overflow: hidden; }
    .top-progress::before { content: ''; position: absolute; inset: 0 70% 0 0; border-radius: 2px; background: var(--adm-accent); animation: slide 1s ease-in-out infinite; }
    @keyframes slide { from { transform: translateX(-100%); } to { transform: translateX(340%); } }
    .bell-menu { width: 340px; max-width: calc(100vw - 24px); padding: 6px; }
    .bell-item { display: flex; gap: 10px; align-items: flex-start; white-space: normal; border-radius: 10px; padding: 9px 10px; }
    .bell-item > i { margin-top: 2px; font-size: 1.1rem; color: var(--adm-accent); }
    .bell-item span { display: flex; flex-direction: column; min-width: 0; }
    .bell-item strong { font-size: 0.9rem; }
    .bell-item small { color: var(--adm-muted); line-height: 1.35; }
    .bell-item em { font-style: normal; font-size: 0.75rem; color: var(--adm-faint); margin-top: 2px; }
    .bell-all { border-top: 1px solid var(--adm-line); margin-top: 4px; padding-top: 9px; font-weight: 600; }
    .top-btn.ringing i { display: inline-block; animation: bell-ring 0.9s ease 2; transform-origin: 50% 0; }
    @keyframes bell-ring { 0%, 100% { transform: rotate(0); } 15% { transform: rotate(16deg); } 30% { transform: rotate(-14deg); } 45% { transform: rotate(10deg); } 60% { transform: rotate(-6deg); } 75% { transform: rotate(3deg); } }
    .order-toasts { position: fixed; bottom: calc(18px + env(safe-area-inset-bottom)); right: 18px; z-index: 1080; display: flex; flex-direction: column-reverse; gap: 10px; width: min(380px, calc(100vw - 24px)); }
    .order-toast { display: flex; align-items: center; gap: 12px; padding: 14px 14px 14px 16px; border-radius: 16px; background: var(--adm-surface, #fff); color: var(--adm-ink); border: 1px solid var(--adm-line); border-left: 5px solid var(--adm-accent); box-shadow: 0 18px 40px rgb(50 20 36 / 0.22); animation: toast-in 0.4s var(--adm-ease, ease); }
    .order-toast > i { font-size: 1.6rem; color: var(--adm-accent); }
    .order-toast-text { display: flex; flex-direction: column; flex: 1; min-width: 0; }
    .order-toast-text strong { font-size: 0.95rem; }
    .order-toast-text strong { color: var(--adm-accent); }
    .order-toast-text span { font-weight: 700; font-size: 0.85rem; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
    .order-toast-text small { color: var(--adm-muted); overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
    .order-toast-actions { display: flex; align-items: center; gap: 6px; }
    .order-toast .view { padding: 7px 14px; border: 0; border-radius: 10px; font-weight: 700; color: #fff; background: var(--adm-accent); }
    .order-toast .close-toast { width: 32px; height: 32px; border: 0; border-radius: 8px; background: transparent; color: var(--adm-muted); }
    .order-toast .close-toast:hover { background: var(--adm-line); }
    @keyframes toast-in { from { opacity: 0; transform: translateY(24px) scale(0.97); } to { opacity: 1; transform: none; } }
    @media (max-width: 575.98px) { .order-toasts { right: 12px; bottom: calc(12px + env(safe-area-inset-bottom)); } }
    @media (prefers-reduced-motion: reduce) { .order-toast, .top-btn.ringing i { animation: none; } }
    .bell-empty { display: flex; align-items: center; gap: 10px; margin: 0; padding: 12px; color: var(--adm-muted); font-weight: 600; }

    /* ---- Demo mode ---- */
    .demo-switch {
      display: flex; align-items: center; gap: 10px; flex: none; height: 42px; padding: 0 10px 0 14px; border-radius: 13px;
      font-size: 0.88rem; font-weight: 700; color: var(--adm-ink-2); background: #fff; border: 1px solid var(--adm-line); box-shadow: 0 2px 0 var(--adm-edge);
      transition: background 0.25s ease, color 0.25s ease, border-color 0.25s ease;
    }
    .demo-switch:disabled { opacity: 0.75; cursor: progress; }
    .demo-track { position: relative; width: 40px; height: 22px; border-radius: 99px; background: var(--adm-line-strong); box-shadow: inset 0 2px 4px rgb(50 20 36 / 0.25); transition: background 0.25s ease; }
    .demo-knob { position: absolute; top: 2px; left: 2px; width: 18px; height: 18px; border-radius: 50%; background: radial-gradient(circle at 35% 28%, #fff, #e8dfea); box-shadow: 0 2px 3px rgb(50 20 36 / 0.4); transition: transform 0.35s var(--adm-ease); }
    .demo-switch[aria-checked='true'] { color: #4a2c00; background: #ffe2a6; border-color: #e3ac3d; box-shadow: 0 2px 0 #b9811a; }
    .demo-switch[aria-checked='true'] .demo-track { background: var(--nut-raisin); }
    .demo-switch[aria-checked='true'] .demo-knob { transform: translateX(18px); }
    .top-navbar.demo-on { border-bottom: 2px solid var(--nut-raisin); }
    .demo-bar {
      display: flex; align-items: center; flex-wrap: wrap; gap: 10px 14px; margin: 18px 24px 0; padding: 12px 16px; border-radius: 16px;
      color: #4a2c00; background: linear-gradient(180deg, #fff0cf, #ffe2a6); border: 1px solid #e9bd62; box-shadow: inset 0 1px 0 #fff, 0 3px 0 #d9a544;
      animation: adm-enter 0.4s ease backwards;
    }
    .demo-bar i { font-size: 1.2rem; }
    .demo-bar p { flex: 1 1 260px; margin: 0; }
    .demo-bar button { padding: 7px 13px; border: 1px solid #d9a544; border-radius: 10px; background: rgb(255 255 255 / 0.6); color: inherit; font-weight: 700; font-size: 0.88rem; }
    .demo-bar button:hover:not(:disabled) { background: #fff; }
    .demo-bar button:disabled { opacity: 0.6; }
    .demo-bar .leave { color: #fff; background: #7a4a00; border-color: #7a4a00; }
    .demo-bar .leave:hover:not(:disabled) { background: #5e3900; }
    .demo-bar.failed { color: #6e1217; background: #fdecec; border-color: #eab0b3; box-shadow: none; }

    .jump {
      display: flex; align-items: center; gap: 10px; height: 42px; width: min(270px, 24vw); padding: 0 8px 0 14px; border-radius: 13px;
      color: var(--adm-muted); background: var(--adm-surface-3); border: 1px solid var(--adm-line-strong); box-shadow: inset 0 2px 3px rgb(50 20 36 / 0.06);
      font-size: 0.88rem; font-weight: 600; text-align: left; white-space: nowrap; transition: border-color 0.2s, background 0.2s;
    }
    .jump:hover { border-color: var(--adm-faint); background: #fff; }
    .jump span { flex: 1; overflow: hidden; text-overflow: ellipsis; }
    kbd { padding: 3px 7px; border-radius: 7px; font: 700 0.7rem/1.3 inherit; font-family: inherit; color: var(--adm-ink-2); background: #fff; border: 1px solid var(--adm-line-strong); box-shadow: 0 2px 0 var(--adm-edge); }

    .jump-dialog {
      width: min(520px, calc(100vw - 32px)); margin: 14vh auto auto; padding: 10px; border: 0; border-radius: 22px;
      color: var(--adm-ink); background: var(--adm-surface); box-shadow: var(--adm-float), 0 0 0 1px var(--adm-line);
    }
    .jump-dialog[open] { animation: adm-dialog 0.35s var(--adm-ease) backwards; }
    .jump-dialog::backdrop { background: rgb(36 10 22 / 0.5); backdrop-filter: blur(5px); }
    .jump-field { display: flex; align-items: center; gap: 12px; padding: 8px 10px 12px 12px; border-bottom: 1px solid var(--adm-line); color: var(--adm-muted); }
    .jump-field input { flex: 1; min-width: 0; border: 0; outline: 0; background: none; font-size: 1.1rem; font-weight: 600; color: var(--adm-ink); }
    .jump-list { list-style: none; margin: 8px 0 0; padding: 0; max-height: 46vh; overflow: auto; }
    .jump-list button { display: flex; align-items: center; gap: 13px; width: 100%; padding: 11px 13px; border: 0; border-radius: 12px; background: none; color: var(--adm-ink-2); font-weight: 600; text-align: left; }
    .jump-list button.on { background: var(--adm-accent-soft); color: var(--adm-accent-strong); }
    .jump-none { padding: 22px 13px; color: var(--adm-muted); }

    .scrim { position: fixed; inset: 0; z-index: 999; background: rgb(36 10 22 / 0.5); backdrop-filter: blur(3px); animation: adm-enter 0.25s ease; }

    @media (max-width: 991.98px) {
      .sidebar, .sidebar.sidebar-collapsed { width: var(--side-w); transform: translateX(-102%); box-shadow: none; }
      .sidebar.show { transform: none; }
      .main-content, .sidebar-collapsed-content { margin-left: 0; }
      .jump { width: 42px; padding: 0; justify-content: center; }
      .jump span, .jump kbd, .where span, .where i { display: none; }
      .top-navbar { padding: 0 14px; gap: 8px; }
      .demo-bar { margin: 14px 14px 0; }
    }
    @media (max-width: 575.98px) {
      .top-btn[routerLink='/settings'], .demo-text { display: none; }
      .demo-switch { padding: 0 9px; }
      .where strong { max-width: 22vw; }
    }
    @media (max-width: 991.98px) and (prefers-reduced-motion: reduce) { .sidebar { transition: none; } }
  `]
})
export class AdminLayoutComponent implements OnDestroy, OnInit {
  authService = inject(AuthService);
  notificationService = inject(NotificationService);
  loadingService = inject(LoadingService);
  themeService = inject(ThemeService);
  demo = inject(DemoModeService);
  menuAccessService = inject(MenuAccessService);
  private chat = inject(ChatService);
  private counterSales = inject(CounterSaleService);
  private router = inject(Router);

  /** New orders pushed live from the server, newest first, until the admin dismisses them. */
  orderToasts = signal<OrderPlacedEvent[]>([]);
  bellRinging = signal(false);
  bellItems = signal<NotificationDto[]>([]);
  bellLoading = signal(false);
  private isAdmin = computed(() => this.authService.user()?.role === UserRole.Admin);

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
    { label: 'Counter Sale', icon: 'shop-window', route: '/counter-sale' },
    { label: 'Delivery', icon: 'truck', route: '/delivery-management' },
    { label: 'Reviews', icon: 'star', route: '/reviews' },
    { label: 'Returns', icon: 'arrow-return-left', route: '/returns' },
    { label: 'Shop Design', icon: 'palette', route: '/shop-design' },
    { label: 'Banners', icon: 'images', route: '/banners' },
    { label: 'Reports', icon: 'graph-up', route: '/reports' },
    { label: 'Expenses', icon: 'wallet2', route: '/expenses' },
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

    // Counter Sale shows only when the Super Admin turned it on and this admin may use it.
    const counterSale = this.counterSales.usable();
    if (userMenus.length === 0) {
      return this.menusLoading() ? [] : this.defaultNavItems.filter(i => i.route !== '/counter-sale' || counterSale);
    }

    return userMenus
      .filter(menu => menu.route !== '/counter-sale' || counterSale)
      // Settings now lives in the top toolbar, so keep it out of the sidebar.
      .filter(menu => menu.route !== '/settings')
      .map(menu => ({
        label: menu.label,
        icon: menu.icon,
        route: menu.route,
        badge: undefined
      }));
  });

  navGroups = computed(() => {
    const items = this.navItems();
    const known = new Set(NAV_GROUPS.flatMap(g => g.routes));
    return [
      ...NAV_GROUPS.map(g => ({
        label: g.label,
        items: g.routes.map(r => items.find(i => i.route === r)).filter((i): i is NavItem => !!i)
      })),
      { label: 'More', items: items.filter(i => !known.has(i.route)) }
    ].filter(g => g.items.length > 0);
  });

  private url = toSignal(
    this.router.events.pipe(
      filter((e): e is NavigationEnd => e instanceof NavigationEnd),
      map(e => e.urlAfterRedirects)
    ),
    { initialValue: this.router.url }
  );

  /** Where the admin is now: the sidebar section and page for the current URL. */
  current = computed(() => {
    const path = this.url().split(/[?#]/)[0];
    for (const group of this.navGroups()) {
      const item = group.items.find(i => path === i.route || path.startsWith(i.route + '/'));
      if (item) return { group: group.label, label: item.label };
    }
    return { group: '', label: path.startsWith('/settings') ? 'Settings' : 'Admin' };
  });

  /** The list page of the current section. Records open now may not exist in the other store. */
  sectionPath = computed(() => {
    const path = this.url().split(/[?#]/)[0];
    const item = this.navItems().find(i => path === i.route || path.startsWith(i.route + '/'));
    return item?.route ?? (path.startsWith('/settings') ? '/settings' : '/dashboard');
  });

  // ---- Quick jump (Ctrl+K) ----
  private jumpDialog = viewChild.required<ElementRef<HTMLDialogElement>>('jumpDialog');
  jumpQuery = signal('');
  jumpIndex = signal(0);
  jumpResults = computed(() => {
    const agent = this.authService.user()?.role === UserRole.DeliveryAgent;
    const extra: NavItem[] = agent ? [] : [
      { label: 'Add a product', icon: 'plus-square', route: '/products/create' },
      { label: 'Settings', icon: 'gear', route: '/settings' }
    ];
    const query = this.jumpQuery().trim().toLowerCase();
    return [...this.navGroups().flatMap(g => g.items), ...extra].filter(i => i.label.toLowerCase().includes(query));
  });

  brandInitial = computed(() => (this.themeService.theme()?.brandName || this.themeService.getBrandName()).charAt(0).toUpperCase());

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
    // Every 30 seconds: refresh the bell, and reopen the live connection if it dropped
    // (for example while the server restarted), so new orders keep popping up.
    this.notificationSubscription = this.notificationService.startPolling().subscribe(() => this.keepLive());

    effect(() => {
      const order = this.chat.lastOrderPlaced();
      if (order) untracked(() => this.showNewOrder(order));
    });
    this.checkScreenSize();
    window.addEventListener('resize', () => this.checkScreenSize());
  }

  ngOnInit(): void {
    if (this.isAdmin()) this.counterSales.loadStatus().subscribe({ error: () => { /* the menu simply leaves it out */ } });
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
    this.chat.disconnect();
  }

  private keepLive(): void {
    if (this.isAdmin() && this.chat.connectionState() === 'Disconnected') {
      this.chat.connect().catch(() => { /* the bell still updates every 30 seconds */ });
    }
  }

  private showNewOrder(order: OrderPlacedEvent): void {
    this.orderToasts.update(list => [order, ...list.filter(t => t.orderId !== order.orderId)].slice(0, 3));
    this.notificationService.getUnreadCount().subscribe();
    this.bellRinging.set(false);
    setTimeout(() => this.bellRinging.set(true));
    setTimeout(() => this.bellRinging.set(false), 2000);
    this.playChime();
  }

  viewOrder(order: OrderPlacedEvent): void {
    this.dismissToast(order);
    this.router.navigate(['/orders', order.orderId]);
  }

  dismissToast(order: OrderPlacedEvent): void {
    this.orderToasts.update(list => list.filter(t => t.orderId !== order.orderId));
  }

  /** Fills the bell's menu with the latest unread notifications when it opens. */
  loadBell(): void {
    this.bellLoading.set(true);
    this.notificationService.getUnreadNotifications().subscribe({
      next: res => {
        this.bellItems.set((res.data ?? []).slice(0, 6));
        this.bellLoading.set(false);
      },
      error: () => this.bellLoading.set(false)
    });
  }

  openNotification(n: NotificationDto): void {
    this.bellItems.update(list => list.filter(x => x.id !== n.id));
    this.notificationService.markAsRead(n.id).subscribe();
    if (n.relatedEntityType === 'Order' && n.relatedEntityId) {
      this.router.navigate(['/orders', n.relatedEntityId]);
    } else {
      this.router.navigateByUrl(this.notificationsRoute());
    }
  }

  /** A short two-note chime. Browsers allow sound once the admin has clicked on the page. */
  private playChime(): void {
    try {
      const audio = new AudioContext();
      [880, 1318.5].forEach((pitch, i) => {
        const tone = audio.createOscillator();
        const volume = audio.createGain();
        const start = audio.currentTime + i * 0.18;
        tone.type = 'sine';
        tone.frequency.value = pitch;
        volume.gain.setValueAtTime(0.0001, start);
        volume.gain.exponentialRampToValueAtTime(0.25, start + 0.02);
        volume.gain.exponentialRampToValueAtTime(0.0001, start + 0.6);
        tone.connect(volume).connect(audio.destination);
        tone.start(start);
        tone.stop(start + 0.65);
      });
      setTimeout(() => audio.close(), 1500);
    } catch { /* no sound available */ }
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

  @HostListener('document:keydown', ['$event'])
  onShortcut(event: KeyboardEvent): void {
    if ((event.ctrlKey || event.metaKey) && event.key.toLowerCase() === 'k') {
      event.preventDefault();
      this.openJump();
    }
  }

  openJump(): void {
    const dialog = this.jumpDialog().nativeElement;
    if (dialog.open) return;
    this.jumpIndex.set(0);
    dialog.showModal();
  }

  onJumpBackdrop(event: MouseEvent): void {
    if (event.target === this.jumpDialog().nativeElement) this.jumpDialog().nativeElement.close();
  }

  onJumpKey(event: KeyboardEvent): void {
    const results = this.jumpResults();
    if (event.key === 'Enter' && results[this.jumpIndex()]) {
      event.preventDefault();
      this.go(results[this.jumpIndex()].route);
    } else if ((event.key === 'ArrowDown' || event.key === 'ArrowUp') && results.length) {
      event.preventDefault();
      const step = event.key === 'ArrowDown' ? 1 : -1;
      this.jumpIndex.update(i => (i + step + results.length) % results.length);
    }
  }

  go(route: string): void {
    this.jumpDialog().nativeElement.close();
    this.router.navigateByUrl(route);
  }

  closeMobileMenu(): void {
    this.mobileMenuOpen.set(false);
  }

  logout(): void {
    this.menuAccessService.clearState();
    this.authService.logout();
  }
}
