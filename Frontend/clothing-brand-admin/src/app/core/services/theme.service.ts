import { Injectable, signal, PLATFORM_ID, Inject } from '@angular/core';
import { isPlatformBrowser } from '@angular/common';
import { HttpClient } from '@angular/common/http';
import { Observable, of } from 'rxjs';
import { map, catchError, tap } from 'rxjs/operators';
import { environment } from '../../../environments/environment';
import { BrandTheme, DEFAULT_BRAND_THEME, StoreInfo } from '../models/brand-settings.model';

const THEME_CACHE_KEY = 'brand_theme_cache';
const CACHE_DURATION = 5 * 60 * 1000; // 5 minutes

@Injectable({
  providedIn: 'root'
})
export class ThemeService {
  private baseUrl = environment.apiUrl;
  private _theme = signal<BrandTheme | null>(null);
  private _isLoaded = signal(false);
  private _storeInfo = signal<StoreInfo | null>(null);

  theme = this._theme.asReadonly();
  isLoaded = this._isLoaded.asReadonly();
  storeInfo = this._storeInfo.asReadonly();

  constructor(
    private http: HttpClient,
    @Inject(PLATFORM_ID) private platformId: Object
  ) {
    this.loadCachedTheme();
  }

  async initializeTheme(): Promise<void> {
    try {
      const response = await this.http.get<{ success: boolean; data: BrandTheme }>(
        `${this.baseUrl}/brand/theme`
      ).toPromise();

      if (response?.success && response.data) {
        this.setTheme(response.data);
        this.cacheTheme(response.data);
      }
    } catch (error) {
      console.warn('Failed to load theme from API, using cached/defaults');
      if (!this._theme()) {
        this.applyDefaultTheme();
      }
    }
    this._isLoaded.set(true);
  }

  setTheme(theme: BrandTheme): void {
    this._theme.set(theme);
    this.applyThemeToDom(theme);
  }

  refreshTheme(): void {
    this.initializeTheme();
  }

  private applyThemeToDom(theme: BrandTheme): void {
    if (!isPlatformBrowser(this.platformId)) return;

    const root = document.documentElement;

    // Brand colors
    root.style.setProperty('--primary-color', theme.primaryColor);
    root.style.setProperty('--primary-dark', theme.primaryDark);
    root.style.setProperty('--primary-light', theme.primaryLight);
    root.style.setProperty('--secondary-color', theme.secondaryColor);
    root.style.setProperty('--accent-color', theme.accentColor);

    // Button colors
    root.style.setProperty('--btn-primary-bg', theme.buttonPrimaryBg);
    root.style.setProperty('--btn-primary-text', theme.buttonPrimaryText);
    root.style.setProperty('--btn-secondary-bg', theme.buttonSecondaryBg);
    root.style.setProperty('--btn-secondary-text', theme.buttonSecondaryText);

    // UI colors
    root.style.setProperty('--success-color', theme.successColor);
    root.style.setProperty('--danger-color', theme.dangerColor);
    root.style.setProperty('--warning-color', theme.warningColor);
    root.style.setProperty('--info-color', theme.infoColor);

    // Layout colors
    root.style.setProperty('--sidebar-bg', theme.sidebarBgColor);
    root.style.setProperty('--sidebar-text', theme.sidebarTextColor);
    root.style.setProperty('--sidebar-hover', theme.sidebarHoverColor);
    root.style.setProperty('--header-bg', theme.headerBgColor);
    root.style.setProperty('--body-bg', theme.bodyBgColor);

    // Typography
    root.style.setProperty('--font-family', theme.fontFamily);

    // Update favicon — prefer explicit faviconUrl, fall back to the brand logo
    // so the browser tab stays in sync with the visible logo by default.
    const iconUrl = theme.faviconUrl || theme.logoUrl;
    if (iconUrl) {
      this.updateFavicon(iconUrl);
    }

    // Update document title with brand name
    if (theme.brandName) {
      const currentTitle = document.title;
      if (currentTitle.includes(' - ')) {
        document.title = currentTitle.replace(/^.*? - /, `${theme.brandName} - `);
      } else {
        document.title = `${theme.brandName} - ${currentTitle}`;
      }
    }
  }

  private updateFavicon(url: string): void {
    if (!isPlatformBrowser(this.platformId)) return;

    // Remove any existing icon links so the browser doesn't keep showing the
    // default favicon.ico alongside the brand one.
    const existing = document.querySelectorAll("link[rel*='icon']");
    existing.forEach(el => el.parentNode?.removeChild(el));

    const link = document.createElement('link');
    link.rel = 'icon';
    const lower = url.toLowerCase();
    if (lower.endsWith('.png')) link.type = 'image/png';
    else if (lower.endsWith('.svg')) link.type = 'image/svg+xml';
    else if (lower.endsWith('.jpg') || lower.endsWith('.jpeg')) link.type = 'image/jpeg';
    else if (lower.endsWith('.ico')) link.type = 'image/x-icon';
    link.href = url;
    document.getElementsByTagName('head')[0].appendChild(link);
  }

  private loadCachedTheme(): void {
    if (!isPlatformBrowser(this.platformId)) return;

    try {
      const cached = localStorage.getItem(THEME_CACHE_KEY);
      if (cached) {
        const { theme, timestamp } = JSON.parse(cached);
        if (Date.now() - timestamp < CACHE_DURATION) {
          this.setTheme(theme);
        }
      }
    } catch {
      // Ignore cache errors
    }
  }

  private cacheTheme(theme: BrandTheme): void {
    if (!isPlatformBrowser(this.platformId)) return;

    try {
      localStorage.setItem(THEME_CACHE_KEY, JSON.stringify({
        theme,
        timestamp: Date.now()
      }));
    } catch {
      // Ignore cache errors
    }
  }

  private applyDefaultTheme(): void {
    this.setTheme(DEFAULT_BRAND_THEME);
  }

  // Helper to get current brand name
  getBrandName(): string {
    return this._theme()?.brandName || DEFAULT_BRAND_THEME.brandName;
  }

  // Helper to get logo URL
  getLogoUrl(): string | undefined {
    return this._theme()?.logoUrl;
  }

  // Helper to check if delivery module is enabled
  isDeliveryModuleEnabled(): boolean {
    return this._theme()?.enableDeliveryModule ?? false;
  }

  // Get store info for About/Contact pages (public endpoint)
  getStoreInfo(): Observable<StoreInfo | null> {
    return this.http.get<{ success: boolean; data: StoreInfo }>(
      `${this.baseUrl}/brand/store-info`
    ).pipe(
      map(response => response?.success ? response.data : null),
      tap(info => {
        if (info) this._storeInfo.set(info);
      }),
      catchError(error => {
        console.warn('Failed to load store info:', error);
        return of(null);
      })
    );
  }

  /**
   * Build a https://wa.me/<number> link, stripping non-digits and prepending the
   * Indian country code (91) if the number doesn't already include one.
   * Returns null when no WhatsApp number is configured.
   */
  getWhatsappLink(prefilledMessage?: string): string | null {
    const raw = this._storeInfo()?.whatsappNumber?.trim();
    if (!raw) return null;

    let digits = raw.replace(/\D/g, '');
    if (!digits) return null;

    // If the configured number is exactly 10 digits, assume India and prepend 91.
    // If it already has a country code, leave it alone.
    if (digits.length === 10) {
      digits = '91' + digits;
    }

    const url = `https://wa.me/${digits}`;
    return prefilledMessage
      ? `${url}?text=${encodeURIComponent(prefilledMessage)}`
      : url;
  }
}
