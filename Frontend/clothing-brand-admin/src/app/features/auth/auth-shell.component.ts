import { ChangeDetectionStrategy, Component, OnInit, computed, inject, input } from '@angular/core';
import { RouterLink } from '@angular/router';
import { StorefrontService } from '../../core/services/storefront.service';
import { ThemeService } from '../../core/services/theme.service';

/**
 * Frame shared by the sign-in pages: a real photo, and the form on a sheet over it. The photo and
 * the words on it are set under Shop Design. Admins sign in here too, so the rest stays neutral.
 */
@Component({
  selector: 'app-auth-shell',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [RouterLink],
  template: `
    <div class="photo">
      @if (storefront.ready()) {
        <picture>
          @if (!look().image) { <source media="(min-width: 960px)" srcset="photos/sign-in.webp"> }
          <img [src]="look().image || 'photos/sign-in-phone.webp'" alt="" fetchpriority="high" decoding="async">
        </picture>
      }
      @if (look().title) { <p class="words"><strong>{{ look().title }}</strong>@if (look().text) { <span>{{ look().text }}</span> }</p> }
    </div>
    <a class="brand" routerLink="/shop" [attr.aria-label]="theme.getBrandName() + ', go to the shop'">@if (theme.getLogoUrl(); as logo) { <img [src]="logo" alt=""> } {{ theme.getBrandName() }}</a>
    <a class="leave" routerLink="/shop" aria-label="Back to the shop"><i class="bi bi-x-lg" aria-hidden="true"></i></a>
    <main>
      <div class="body">
        <div class="top"><h1>{{ heading() }}</h1>@if (text()) { <p>{{ text() }}</p> }</div>
        <ng-content />
      </div>
    </main>
  `,
  styles: `
    :host { --field: #2a1620; position: relative; display: grid; grid-template-rows: auto 1fr; min-height: 100dvh; background: var(--sh-bg); }

    .photo { position: relative; height: clamp(220px, 37dvh, 400px); overflow: hidden; background: #2b0d14; }
    .photo img { width: 100%; height: 100%; object-fit: cover; object-position: 50% 40%; }
    /* Dark at the top, for the name; at the foot it runs into the sheet. */
    .photo::after { content: ''; position: absolute; inset: 0; background: linear-gradient(rgb(16 6 11 / 0.72), transparent 42%, transparent 62%, rgb(16 6 11 / 0.55)); }
    .words { display: none; }
    .brand {
      position: absolute; z-index: 2; left: clamp(1.25rem, 5vw, 2rem); top: calc(0.8rem + env(safe-area-inset-top)); display: inline-flex; align-items: center; gap: 0.65rem; min-height: 48px; max-width: calc(100% - 6rem);
      font-family: var(--sh-display); font-size: 1.9rem; font-weight: 850; text-transform: uppercase; color: #fff; text-shadow: 0 1px 14px rgb(0 0 0 / 0.6);
    }
    .brand img { height: 40px; width: auto; }
    .leave { position: absolute; z-index: 2; right: clamp(1rem, 4vw, 2rem); top: calc(0.9rem + env(safe-area-inset-top)); display: grid; place-items: center; width: 44px; height: 44px; border-radius: 50%; background: rgb(16 6 11 / 0.6); color: #fff; font-size: 1.05rem; }
    .leave:hover { background: var(--sh-accent); }

    main { position: relative; z-index: 1; min-width: 0; margin-top: -30px; padding: 1.9rem clamp(1.25rem, 5vw, 2.5rem) calc(2rem + env(safe-area-inset-bottom)); border-radius: 30px 30px 0 0; background: var(--sh-bg); }
    .body { display: grid; gap: 1.35rem; width: 100%; max-width: 430px; margin-inline: auto; }
    .top { display: grid; gap: 0.45rem; }
    h1 { font-size: clamp(2.7rem, 2.1rem + 2.6vw, 3.9rem); font-weight: 900; line-height: 0.9; letter-spacing: -0.012em; text-transform: none; }
    .top p { color: var(--sh-ink-2); font-size: 1.02rem; }

    /* Fields that are easy to hit with a thumb, with a sign of what goes in. */
    :host ::ng-deep {
      .sh-form { gap: 1rem; }
      .sh-input { min-height: 58px; padding-inline: 1.15rem; border-radius: 17px; border-color: #57404a; background-color: var(--field); }
      .sh-input:focus { border-color: var(--sh-accent-text); background-color: #321b26; box-shadow: 0 0 0 4px rgba(var(--sh-accent-rgb), 0.3); }
      .sh-input[type='email'], .sh-input[type='tel'], .sh-reveal .sh-input { padding-left: 3.15rem; background-repeat: no-repeat; background-position: 1.1rem 50%; background-size: 20px; }
      .sh-input[type='email'] { background-image: url("data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 24 24' fill='none' stroke='%23cdb3bb' stroke-width='1.7' stroke-linecap='round' stroke-linejoin='round'%3E%3Crect x='2.5' y='4.5' width='19' height='15' rx='3'/%3E%3Cpath d='m3.5 7 8.5 6.2L20.5 7'/%3E%3C/svg%3E"); }
      .sh-input[type='tel'] { background-image: url("data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 24 24' fill='none' stroke='%23cdb3bb' stroke-width='1.7' stroke-linecap='round' stroke-linejoin='round'%3E%3Crect x='6.5' y='2' width='11' height='20' rx='3'/%3E%3Cpath d='M11 18.5h2'/%3E%3C/svg%3E"); }
      .sh-reveal .sh-input { background-image: url("data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 24 24' fill='none' stroke='%23cdb3bb' stroke-width='1.7' stroke-linecap='round' stroke-linejoin='round'%3E%3Crect x='4' y='10.5' width='16' height='11' rx='3'/%3E%3Cpath d='M7.5 10.5V7a4.5 4.5 0 0 1 9 0v3.5M12 15v2.5'/%3E%3C/svg%3E"); }
      /* Saved passwords: keep our colours instead of the browser's pale box. */
      .sh-input:-webkit-autofill { -webkit-text-fill-color: var(--sh-ink); caret-color: var(--sh-ink); transition: background-color 0s 99999s; }
      .sh-reveal .sh-icon { top: 50%; right: 8px; bottom: auto; transform: translateY(-50%); }
      .sh-btn--lg { min-height: 58px; }
      .forgot { display: block; width: fit-content; margin: 0.55rem 0 0 auto; }
      .swap { display: grid; gap: 0.9rem; margin: 0; text-align: center; color: var(--sh-ink-2); }
      .swap > span { display: flex; align-items: center; gap: 1rem; font-size: 0.95rem; }
      .swap > span::before, .swap > span::after { content: ''; flex: 1; height: 1px; background: var(--sh-line-2); }
    }

    @media (min-width: 960px) {
      :host { grid-template: 100dvh / minmax(0, 1.12fr) minmax(0, 1fr); align-items: stretch; }
      .photo { position: sticky; top: 0; height: auto; max-height: 100dvh; margin: 14px 0 14px 14px; border-radius: 34px; }
      .photo::after { background: linear-gradient(rgb(16 6 11 / 0.6), transparent 26%, transparent 48%, rgb(16 6 11 / 0.88)); }
      .words { position: absolute; z-index: 1; inset: auto 2.6rem 2.4rem; display: grid; gap: 0.7rem; margin: 0; color: #fff; }
      .words strong { max-width: 12ch; font-family: var(--sh-display); font-size: clamp(3.4rem, 5.6vw, 6.4rem); font-weight: 900; line-height: 0.84; letter-spacing: -0.015em; }
      .words span { max-width: 44ch; font-size: 1.1rem; }
      .brand { left: calc(14px + 2rem); top: calc(14px + 1.5rem); max-width: 45%; }
      .leave { right: 2rem; top: 2rem; background: var(--sh-raise); }
      main { display: grid; margin: 0; padding: 6rem clamp(2rem, 5vw, 5rem) 3rem; border-radius: 0; overflow-y: auto; }
      .body { margin: auto; max-width: 410px; }
    }
    @media (prefers-reduced-motion: no-preference) {
      .photo img { animation: near 16s ease-out both; }
      main { animation: rise 0.6s var(--sh-ease) both; }
      @keyframes near { from { transform: scale(1.09); } }
      @keyframes rise { from { transform: translateY(36px); opacity: 0; } }
    }
  `,
})
export class AuthShellComponent implements OnInit {
  readonly heading = input.required<string>();
  readonly text = input('');
  protected readonly theme = inject(ThemeService);
  protected readonly storefront = inject(StorefrontService);
  protected readonly look = computed(() => this.storefront.content().signIn);

  ngOnInit(): void { this.storefront.load(); }
}
