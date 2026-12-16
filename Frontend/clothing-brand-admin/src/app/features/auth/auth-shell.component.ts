import { ChangeDetectionStrategy, Component, inject, input } from '@angular/core';
import { RouterLink } from '@angular/router';
import { ThemeService } from '../../core/services/theme.service';

/** Frame shared by the sign-in pages. Admins sign in here too, so the words stay neutral. */
@Component({
  selector: 'app-auth-shell',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [RouterLink],
  host: { '[class]': "'tint-' + tint()" },
  template: `
    <div class="art" aria-hidden="true"><img [src]="'nuts/' + picture() + '.webp'" alt=""></div>
    <main>
      <a class="brand" routerLink="/shop" [attr.aria-label]="theme.getBrandName() + ', go to the shop'">@if (theme.getLogoUrl(); as logo) { <img [src]="logo" alt=""> } {{ theme.getBrandName() }}</a>
      <div class="body">
        <h1 class="sh-h1">{{ heading() }}</h1>
        @if (text()) { <p class="sh-lead">{{ text() }}</p> }
        <ng-content />
      </div>
    </main>
  `,
  styles: `
    :host { display: grid; min-height: 100dvh; background: var(--sh-bg); }
    .art { display: none; background: var(--tint); overflow: hidden; }
    .art img { width: 100%; height: 100%; object-fit: cover; animation: sh-fade 0.6s ease both; }
    main { display: grid; grid-template-rows: auto 1fr; padding: calc(0.75rem + env(safe-area-inset-top)) clamp(1.25rem, 5vw, 4rem) 2.5rem; min-width: 0; }
    .brand { display: inline-flex; align-items: center; gap: 0.65rem; min-height: 48px; justify-self: start; font-family: var(--sh-display); font-size: 1.9rem; text-transform: uppercase; font-weight: 850; letter-spacing: -0.005em; color: var(--sh-ink); }
    .brand img { height: 40px; width: auto; }
    .body { width: 100%; max-width: 440px; margin: clamp(1.5rem, 6vh, 4rem) auto auto; display: grid; gap: 1.5rem; align-content: start; }
    .sh-lead { margin-top: -0.75rem; }
    @media (min-width: 960px) { :host { grid-template-columns: 1fr 1fr; } .art { display: block; position: sticky; top: 0; height: 100dvh; } main { padding-top: 1.75rem; } }
  `,
})
export class AuthShellComponent {
  readonly heading = input.required<string>();
  readonly text = input('');
  readonly picture = input('trail-mix');
  readonly tint = input('mix');
  protected readonly theme = inject(ThemeService);
}
