import { DOCUMENT } from '@angular/common';
import { Injectable, computed, effect, inject } from '@angular/core';
import { BrandTheme } from '../models/brand-settings.model';
import { BLACK, Rgb, WHITE, luminance, mix, parseHex, readable, toHex } from '../utils/color';
import { ThemeService } from './theme.service';

/**
 * The colours every install ships with. While Brand Settings still holds one of
 * these, the owner has not chosen a colour yet, so the admin uses the matching
 * HOUSE colour. As soon as they pick their own, theirs wins.
 */
const FACTORY = {
  primary: '#53d22d',
  sidebarBg: '#1e293b',
  sidebarText: '#94a3b8',
  bodyBg: '#f5f5f5',
} as const;

const HOUSE = {
  primary: '#b8143c',
  sidebarBg: '#45102a',
  sidebarText: '#e2c3cd',
  bodyBg: '#f3f0f4',
} as const;

/**
 * Turns Brand Settings into the `--adm-*` tokens the admin theme is built from.
 * Any brand colour is adjusted until white text on it, and it as text on white,
 * both meet the AA contrast ratio.
 */
@Injectable({ providedIn: 'root' })
export class AdminSkinService {
  private readonly theme = inject(ThemeService).theme;
  private readonly root = inject(DOCUMENT).documentElement;

  /** Resolved colours, for canvas charts and WebGL, which cannot read CSS variables. */
  readonly palette = computed(() => this.resolve(this.theme()));

  constructor() {
    effect(() => {
      for (const [name, value] of Object.entries(this.palette().css)) {
        this.root.style.setProperty(name, value);
      }
    });
  }

  private resolve(theme: BrandTheme | null) {
    const pick = (value: string | undefined, key: keyof typeof FACTORY): Rgb => {
      const chosen = value && value.toLowerCase() !== FACTORY[key] ? parseHex(value) : null;
      return chosen ?? parseHex(HOUSE[key])!;
    };
    const brand = pick(theme?.primaryColor, 'primary');
    const side = pick(theme?.sidebarBgColor, 'sidebarBg');
    const body = pick(theme?.bodyBgColor, 'bodyBg');

    const accent = readable(brand, WHITE, BLACK);
    const strong = mix(accent, BLACK, 0.26);
    const bright = readable(mix(brand, WHITE, 0.25), [26, 9, 17], WHITE, 5.5);
    const sideText = readable(
      pick(theme?.sidebarTextColor, 'sidebarText'),
      side,
      luminance(side) < 0.3 ? WHITE : BLACK,
    );

    return {
      accent: toHex(accent),
      bright: toHex(bright),
      deep: toHex(side),
      css: {
        '--adm-accent': toHex(accent),
        '--adm-accent-strong': toHex(strong),
        '--adm-accent-edge': toHex(mix(accent, BLACK, 0.42)),
        '--adm-accent-lit': toHex(mix(accent, WHITE, 0.2)),
        '--adm-accent-bright': toHex(bright),
        '--adm-accent-soft': toHex(mix(accent, WHITE, 0.91)),
        '--adm-accent-rgb': accent.map(Math.round).join(', '),
        '--adm-side': toHex(side),
        '--adm-side-lit': toHex(mix(side, accent, 0.3)),
        '--adm-side-deep': toHex(mix(side, BLACK, 0.42)),
        '--adm-side-text': toHex(sideText),
        '--adm-side-strong': luminance(side) < 0.3 ? '#ffffff' : '#1d1218',
        '--adm-bg': toHex(body),
      } as Record<string, string>,
    };
  }
}
