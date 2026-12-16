import { DOCUMENT } from '@angular/common';
import { Injectable, computed, effect, inject } from '@angular/core';
import { BrandTheme } from '../models/brand-settings.model';
import { ThemeService } from './theme.service';

type Rgb = [number, number, number];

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

const WHITE: Rgb = [255, 255, 255];
const BLACK: Rgb = [0, 0, 0];

function parseHex(hex: string): Rgb | null {
  const m = /^#?([0-9a-f]{3}|[0-9a-f]{6})$/i.exec(hex.trim());
  if (!m) return null;
  const h = m[1].length === 3 ? [...m[1]].map((c) => c + c).join('') : m[1];
  return [0, 2, 4].map((i) => parseInt(h.slice(i, i + 2), 16)) as Rgb;
}

const toHex = (c: Rgb) => '#' + c.map((v) => Math.round(v).toString(16).padStart(2, '0')).join('');
const mix = (a: Rgb, b: Rgb, t: number): Rgb => a.map((v, i) => v + (b[i] - v) * t) as Rgb;

function luminance(c: Rgb): number {
  const [r, g, b] = c.map((v) => {
    const s = v / 255;
    return s <= 0.03928 ? s / 12.92 : ((s + 0.055) / 1.055) ** 2.4;
  });
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
}

function contrast(a: Rgb, b: Rgb): number {
  const [hi, lo] = [luminance(a), luminance(b)].sort((x, y) => y - x);
  return (hi + 0.05) / (lo + 0.05);
}

/** Moves `color` toward black or white until it is readable against `against`. */
function readable(color: Rgb, against: Rgb, toward: Rgb, min = 4.5): Rgb {
  let out = color;
  for (let t = 0.04; contrast(out, against) < min && t <= 1; t += 0.04) out = mix(color, toward, t);
  return out;
}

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
