import { Component, OnInit, inject, computed } from '@angular/core';
import { CommonModule } from '@angular/common';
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
  standalone: true,
  imports: [CommonModule],
  template: `
    <div class="maint" [style.--accent]="accent()">
      <div class="maint-bg"></div>

      <div class="maint-card" (dblclick)="goToLogin()">
        <div class="maint-brand">
          @if (logoUrl()) {
            <img [src]="logoUrl()" [alt]="brandName()" class="maint-logo" />
          } @else {
            <div class="maint-brand-badge"><i class="bi bi-bag-heart-fill"></i></div>
          }
          <span class="maint-brand-name">{{ brandName() }}</span>
        </div>

        <div class="maint-icon">
          <i class="bi bi-cone-striped"></i>
        </div>

        <h1 class="maint-title">We&rsquo;ll be back soon</h1>
        <p class="maint-message">{{ message() }}</p>

        @if (supportEmail()) {
          <div class="maint-divider"></div>
          <div class="maint-footer">
            <a class="maint-contact" [href]="'mailto:' + supportEmail()">
              <i class="bi bi-envelope"></i> {{ supportEmail() }}
            </a>
          </div>
        }
      </div>
    </div>
  `,
  styles: [`
    :host { display: block; }

    .maint {
      --accent: #2563eb;
      position: relative;
      min-height: 100vh;
      display: flex;
      align-items: center;
      justify-content: center;
      padding: 1.5rem;
      background: #0f172a;
      overflow: hidden;
      font-family: 'Manrope', 'Inter', sans-serif;
    }

    .maint-bg {
      position: absolute;
      inset: 0;
      background:
        radial-gradient(900px circle at 15% 20%, color-mix(in srgb, var(--accent) 35%, transparent), transparent 45%),
        radial-gradient(700px circle at 85% 80%, rgba(99, 102, 241, 0.25), transparent 45%),
        linear-gradient(160deg, #0f172a 0%, #111827 100%);
    }

    .maint-card {
      position: relative;
      z-index: 1;
      width: 100%;
      max-width: 520px;
      text-align: center;
      padding: 3rem 2.25rem 2.25rem;
      background: rgba(255, 255, 255, 0.04);
      border: 1px solid rgba(255, 255, 255, 0.1);
      border-radius: 24px;
      backdrop-filter: blur(14px);
      -webkit-backdrop-filter: blur(14px);
      box-shadow: 0 30px 80px rgba(0, 0, 0, 0.45);
      animation: rise 0.5s cubic-bezier(0.4, 0, 0.2, 1);
      user-select: none;
    }

    @keyframes rise {
      from { opacity: 0; transform: translateY(16px); }
      to   { opacity: 1; transform: translateY(0); }
    }

    .maint-brand {
      display: inline-flex;
      align-items: center;
      gap: 0.625rem;
      margin-bottom: 2rem;
    }
    .maint-logo { max-height: 40px; max-width: 150px; object-fit: contain; }
    .maint-brand-badge {
      width: 40px; height: 40px;
      display: flex; align-items: center; justify-content: center;
      border-radius: 50%;
      background: var(--accent);
      color: #fff;
    }
    .maint-brand-name {
      font-size: 1.25rem; font-weight: 800; letter-spacing: 0.04em; color: #fff;
    }

    .maint-icon {
      width: 92px; height: 92px;
      margin: 0 auto 1.5rem;
      display: flex; align-items: center; justify-content: center;
      border-radius: 50%;
      background: color-mix(in srgb, var(--accent) 18%, transparent);
      color: var(--accent);
      font-size: 2.5rem;
      animation: pulse 2.4s ease-in-out infinite;
    }

    @keyframes pulse {
      0%, 100% { transform: scale(1); box-shadow: 0 0 0 0 color-mix(in srgb, var(--accent) 40%, transparent); }
      50%      { transform: scale(1.05); box-shadow: 0 0 0 14px transparent; }
    }

    .maint-title {
      margin: 0 0 0.75rem;
      font-size: 2rem;
      font-weight: 800;
      color: #fff;
    }

    .maint-message {
      margin: 0 auto;
      max-width: 400px;
      font-size: 1rem;
      line-height: 1.6;
      color: #cbd5e1;
    }

    .maint-divider {
      height: 1px;
      margin: 2rem 0 1.25rem;
      background: linear-gradient(to right, transparent, rgba(255,255,255,0.15), transparent);
    }

    .maint-footer {
      display: flex;
      align-items: center;
      justify-content: center;
      flex-wrap: wrap;
      gap: 1.25rem;
    }

    .maint-contact {
      display: inline-flex;
      align-items: center;
      gap: 0.4rem;
      font-size: 0.875rem;
      font-weight: 600;
      text-decoration: none;
      color: #94a3b8;
      transition: color 0.15s ease;
    }
    .maint-contact:hover { color: #e2e8f0; }
  `]
})
export class MaintenanceComponent implements OnInit {
  private themeService = inject(ThemeService);
  private router = inject(Router);

  brandName = computed(() => this.themeService.theme()?.brandName || this.themeService.getBrandName());
  logoUrl = computed(() => this.themeService.theme()?.logoUrl || this.themeService.getLogoUrl());
  accent = computed(() => this.themeService.theme()?.primaryColor || '#2563eb');
  supportEmail = computed(() => this.themeService.storeInfo()?.supportEmail || null);

  message = computed(() => {
    const custom = this.themeService.theme()?.maintenanceMessage?.trim();
    return custom && custom.length
      ? custom
      : "We're making some improvements to give you a better experience. We'll be back shortly — thanks for your patience!";
  });

  /** Hidden admin access — double-click the card to reach the login page. */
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
