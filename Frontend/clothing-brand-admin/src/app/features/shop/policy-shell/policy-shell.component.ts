import { ChangeDetectionStrategy, Component, ViewEncapsulation, input } from '@angular/core';
import { RouterLink, RouterLinkActive } from '@angular/router';

/** Frame for the policy pages. The text of each policy goes inside. */
@Component({
  selector: 'app-policy-shell',
  changeDetection: ChangeDetectionStrategy.OnPush,
  encapsulation: ViewEncapsulation.None,
  imports: [RouterLink, RouterLinkActive],
  template: `
    <div class="sh-wrap sh-page policy">
      <nav aria-label="Policies">
        <a routerLink="/shop/shipping-policy" routerLinkActive="on" ariaCurrentWhenActive="page">Delivery</a>
        <a routerLink="/shop/return-policy" routerLinkActive="on" ariaCurrentWhenActive="page">Returns</a>
        <a routerLink="/shop/privacy-policy" routerLinkActive="on" ariaCurrentWhenActive="page">Privacy</a>
        <a routerLink="/shop/terms" routerLinkActive="on" ariaCurrentWhenActive="page">Terms</a>
      </nav>
      <article>
        <h1 class="sh-h1">{{ title() }}</h1>
        @if (subtitle()) { <p class="sh-lead">{{ subtitle() }}</p> }
        <div class="policy-text"><ng-content /></div>
        @if (lastUpdated()) { <p class="sh-muted sh-small policy-date">Last updated: {{ lastUpdated() }}</p> }
        <p class="sh-panel sh-panel--wash policy-ask">
          <span><strong>A question about this?</strong> Ask us and a person will reply.</span>
          <a class="sh-btn sh-btn--line sh-btn--sm" routerLink="/shop/contact">Contact us</a>
        </p>
      </article>
    </div>
  `,
  styles: `
    .policy { display: grid; gap: 1.5rem; align-items: start; }
    .policy > nav { display: flex; gap: 0.5rem; overflow-x: auto; scrollbar-width: none; margin-inline: calc(-1 * clamp(1rem, 4vw, 2.5rem)); padding: 3px clamp(1rem, 4vw, 2.5rem); }
    .policy > nav a { flex: none; display: flex; align-items: center; min-height: 44px; padding: 0.4rem 1.15rem; border-radius: 99px; background: var(--sh-wash); font-weight: 600; }
    .policy > nav a:hover { color: var(--sh-accent-text); }
    .policy > nav a.on { background: var(--sh-ink); color: var(--sh-bg); }
    .policy article { min-width: 0; max-width: 720px; }
    .policy-text { margin-top: 2rem; color: var(--sh-ink-2); overflow-wrap: anywhere; }
    .policy-text h2 { margin: 2.25rem 0 0.75rem; font-size: 1.35rem; color: var(--sh-ink); }
    .policy-text h3 { margin: 1.5rem 0 0.5rem; font-size: 1.1rem; color: var(--sh-ink); }
    .policy-text p + p, .policy-text ul, .policy-text ol, .policy-text table { margin-top: 0.85rem; }
    .policy-text ul, .policy-text ol { padding-left: 1.25rem; list-style: disc; }
    .policy-text ol { list-style: decimal; }
    .policy-text li + li { margin-top: 0.5rem; }
    .policy-text li::marker { color: var(--sh-accent-text); }
    .policy-text strong { color: var(--sh-ink); }
    .policy-text a { color: var(--sh-accent-text); font-weight: 600; text-decoration: underline; text-underline-offset: 3px; }
    .policy-text table { width: 100%; border-collapse: collapse; }
    .policy-text th, .policy-text td { padding: 0.6rem 0.75rem 0.6rem 0; border-bottom: 1px solid var(--sh-line); text-align: left; }
    .policy-date { margin-top: 1.5rem; }
    .policy-ask { display: flex; flex-wrap: wrap; align-items: center; justify-content: space-between; gap: 1rem; margin-top: 2.5rem; }
    @media (min-width: 960px) {
      .policy { grid-template-columns: 200px minmax(0, 1fr); gap: 5rem; }
      .policy > nav { position: sticky; top: 112px; display: grid; gap: 0.25rem; margin: 0; padding: 0.5rem 0 0; overflow: visible; }
    }
  `,
})
export class PolicyShellComponent {
  readonly title = input.required<string>();
  readonly subtitle = input('');
  readonly lastUpdated = input('12 July 2026');
}
