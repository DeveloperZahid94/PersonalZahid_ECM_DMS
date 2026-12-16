import { ChangeDetectionStrategy, Component, DestroyRef, computed, inject, input, linkedSignal, signal } from '@angular/core';
import { RouterLink } from '@angular/router';
import { BannerDto, BannerSettingsDto } from '../../../core/models';

/**
 * The banners from Admin > Banners, following its display settings: one banner, or up to
 * three that take turns, with or without arrows and dots.
 */
@Component({
  selector: 'app-offers',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [RouterLink],
  host: {
    role: 'region', 'aria-label': 'Offers',
    '(pointerenter)': 'paused.set(true)', '(pointerleave)': 'paused.set(false)', '(focusin)': 'paused.set(true)', '(focusout)': 'paused.set(false)',
  },
  template: `
    <div class="deck">
      @for (b of slides(); track b.id; let i = $index) {
        <article [class.on]="i === current()" [attr.inert]="i === current() ? null : ''">
          <img [src]="b.imageUrl" alt="" loading="lazy" decoding="async">
          <div class="words">
            @if (b.subtitle) { <p>{{ b.subtitle }}</p> }
            <h2>{{ b.title }}</h2>
            @if (b.description) { <p>{{ b.description }}</p> }
            <span class="go">
              <a class="sh-btn sh-btn--light sh-btn--lg" [routerLink]="b.buttonLink || '/shop/products'">{{ b.buttonText || 'Shop all' }}</a>
              @if (b.secondaryButtonText) { <a class="sh-btn sh-btn--clear sh-btn--lg" [routerLink]="b.secondaryButtonLink || '/shop/featured'">{{ b.secondaryButtonText }}</a> }
            </span>
          </div>
        </article>
      }
      @if (slides().length > 1) {
        <div class="nav">
          @if (settings()?.showIndicators) {
            @for (b of slides(); track b.id; let i = $index) { <button type="button" class="dot" [attr.aria-current]="i === current()" [attr.aria-label]="'Offer ' + (i + 1) + ': ' + b.title" (click)="go(i)"></button> }
          }
          @if (settings()?.showArrows) {
            <button type="button" class="arrow" (click)="go(current() - 1)" aria-label="Previous offer"><i class="bi bi-arrow-left" aria-hidden="true"></i></button>
            <button type="button" class="arrow" (click)="go(current() + 1)" aria-label="Next offer"><i class="bi bi-arrow-right" aria-hidden="true"></i></button>
          }
        </div>
      }
    </div>
  `,
  styles: `
    :host { display: block; }
    .deck { position: relative; display: grid; overflow: hidden; border-radius: clamp(22px, 3vw, 36px); background: var(--sh-accent); color: #fff; }
    article { grid-area: 1 / 1; display: grid; grid-template-rows: auto 1fr; overflow: hidden; opacity: 0; visibility: hidden; transition: opacity 0.6s ease, visibility 0s 0.6s; }
    article.on { opacity: 1; visibility: visible; transition: opacity 0.6s ease; }
    img { width: 100%; height: clamp(240px, 62vw, 420px); object-fit: cover; transform: scale(1.08); transition: transform 1.4s var(--sh-ease); }
    .on img { transform: none; }
    .words { z-index: 1; display: grid; align-content: center; justify-items: start; gap: 1.1rem; min-width: 0; padding: clamp(1.5rem, 5vw, 4rem); background: var(--sh-accent); }
    .deck:has(.nav) .words { padding-bottom: 5.5rem; }
    h2 { font-size: clamp(3.5rem, 2rem + 6vw, 8rem); font-weight: 900; line-height: 0.8; text-transform: uppercase; letter-spacing: -0.015em; overflow-wrap: anywhere; }
    p { max-width: 40ch; font-size: 1.1rem; }
    .go { display: flex; flex-wrap: wrap; gap: 0.75rem; margin-top: 0.4rem; }
    .nav { position: absolute; z-index: 2; right: clamp(1rem, 3vw, 2rem); bottom: 1.25rem; display: flex; align-items: center; gap: 0.4rem; }
    .dot { display: grid; place-items: center; width: 32px; height: 44px; padding: 0; border: 0; background: none; cursor: pointer; }
    .dot::after { content: ''; width: 10px; height: 10px; border-radius: 9px; background: rgb(255 255 255 / 0.5); transition: width 0.3s var(--sh-ease), background-color 0.3s; }
    .dot[aria-current='true']::after { width: 26px; background: #fff; }
    .arrow { width: 48px; height: 48px; border: 0; border-radius: 50%; background: #fff; color: #1c0d15; font-size: 1.15rem; cursor: pointer; }
    .arrow:hover { background: #ffe3c7; }
    @media (min-width: 900px) { article { grid-template: 1fr / 1fr 1fr; min-height: 540px; } img { height: 100%; } }
  `,
})
export class OffersComponent {
  readonly banners = input.required<BannerDto[]>();
  readonly settings = input<BannerSettingsDto | null>(null);

  protected readonly slides = computed(() => this.banners().slice(0, this.settings()?.useCarousel ? 3 : 1));
  protected readonly current = linkedSignal({ source: this.slides, computation: () => 0 });
  protected readonly paused = signal(false);

  constructor() {
    const calm = matchMedia('(prefers-reduced-motion: reduce)').matches;
    let waited = 0;
    const timer = setInterval(() => {
      if (calm || document.hidden || this.paused() || this.slides().length < 2) return;
      waited += 250;
      if (waited < Math.max(1000, this.settings()?.autoPlayInterval || 5000)) return;
      waited = 0;
      this.go(this.current() + 1);
    }, 250);
    inject(DestroyRef).onDestroy(() => clearInterval(timer));
  }

  protected go(index: number): void {
    const n = this.slides().length;
    this.current.set((index + n) % n);
  }
}
