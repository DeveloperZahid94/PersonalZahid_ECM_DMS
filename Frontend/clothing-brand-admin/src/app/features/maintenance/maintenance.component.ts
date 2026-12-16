import { Component, OnInit, inject, computed } from '@angular/core';
import { Router } from '@angular/router';
import { ThemeService } from '../../core/services/theme.service';

/**
 * Public maintenance page. Shown to customers (via maintenanceGuard) when the
 * SuperAdmin enables maintenance mode. Uses the brand logo/name/colours and an
 * optional custom message. If maintenance is NOT on, it bounces back to the shop
 * so the URL isn't a dead end.
 */
@Component({
  selector: 'app-maintenance',
  template: `
    <main class="tint-raisin">
      <img src="nuts/golden-raisins.webp" alt="" aria-hidden="true">
      <div (dblclick)="goToLogin()">
        <p class="brand">@if (logoUrl(); as logo) { <img [src]="logo" alt=""> } {{ brandName() }}</p>
        <h1 class="sh-h1">We are restocking the shelves</h1>
        <p class="sh-lead">{{ message() }}</p>
        @if (supportEmail(); as email) { <a class="sh-btn" [href]="'mailto:' + email"><i class="bi bi-envelope" aria-hidden="true"></i> {{ email }}</a> }
      </div>
    </main>
  `,
  styles: `
    main { display: grid; min-height: 100dvh; background: var(--tint); }
    main > img { width: 100%; height: 42dvh; object-fit: cover; }
    div { display: grid; align-content: center; justify-items: start; gap: 1.25rem; padding: 2rem clamp(1.25rem, 6vw, 5rem) 3rem; min-width: 0; }
    .brand { display: flex; align-items: center; gap: 0.65rem; font-family: var(--sh-display); font-size: 2.2rem; text-transform: uppercase; font-weight: 800; letter-spacing: -0.035em; color: #fff; }
    .brand img { height: 44px; }
    .sh-btn { overflow-wrap: anywhere; }
    @media (min-width: 900px) { main { grid-template-columns: 1fr 1fr; } main > img { order: 1; height: 100dvh; } }
  `,
})
export class MaintenanceComponent implements OnInit {
  private themeService = inject(ThemeService);
  private router = inject(Router);

  brandName = computed(() => this.themeService.theme()?.brandName || this.themeService.getBrandName());
  logoUrl = computed(() => this.themeService.theme()?.logoUrl || this.themeService.getLogoUrl());
  supportEmail = computed(() => this.themeService.storeInfo()?.supportEmail || null);

  message = computed(() => {
    const custom = this.themeService.theme()?.maintenanceMessage?.trim();
    return custom && custom.length
      ? custom
      : "The shop is closed for a short while as we make some changes. Please look in again soon.";
  });

  /** Hidden admin access — double-click the text to reach the login page. */
  goToLogin(): void {
    this.router.navigate(['/auth/login']);
  }

  ngOnInit(): void {
    // Pull store info (support email) for the footer.
    this.themeService.getStoreInfo().subscribe();

    // If maintenance isn't actually on, don't strand the visitor here.
    if (this.themeService.theme()?.maintenanceMode !== true) {
      this.router.navigate(['/shop']);
    }
  }
}
