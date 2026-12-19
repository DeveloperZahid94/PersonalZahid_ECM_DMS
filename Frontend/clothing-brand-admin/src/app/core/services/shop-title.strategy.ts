import { Injectable, effect, inject, signal } from '@angular/core';
import { Title } from '@angular/platform-browser';
import { RouterStateSnapshot, TitleStrategy } from '@angular/router';
import { ThemeService } from './theme.service';

/**
 * Shop and sign-in routes declare a short title ("Cart"); the store name from
 * Brand Settings is added here. Titles that already name their area are left alone.
 */
@Injectable({ providedIn: 'root' })
export class ShopTitleStrategy extends TitleStrategy {
  private readonly title = inject(Title);
  private readonly theme = inject(ThemeService);
  private readonly page = signal<string | undefined>(undefined);

  constructor() {
    super();
    effect(() => {
      const page = this.page();
      this.theme.theme();
      const brand = this.theme.getBrandName();
      if (page === 'Home') this.title.setTitle(brand);
      else if (page) this.title.setTitle(page.includes(' - ') ? page : `${page} | ${brand}`);
    });
  }

  override updateTitle(snapshot: RouterStateSnapshot): void {
    this.page.set(this.buildTitle(snapshot));
  }

  /** For pages whose title depends on their data, such as a product. */
  use(page: string): void {
    this.page.set(page);
  }
}
