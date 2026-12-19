import { BrandTheme } from './brand-settings.model';
import { BLACK, WHITE, mix, parseHex, toHex } from '../utils/color';

/** The colours a theme sets. Status colours (success, danger…) stay as they are. */
type ThemeColors = Pick<BrandTheme,
  'primaryColor' | 'primaryDark' | 'primaryLight' | 'secondaryColor' | 'accentColor' |
  'buttonPrimaryBg' | 'buttonPrimaryText' | 'buttonSecondaryBg' | 'buttonSecondaryText' |
  'sidebarBgColor' | 'sidebarTextColor' | 'sidebarHoverColor' | 'headerBgColor' | 'bodyBgColor'>;

export interface AdminTheme {
  id: string;
  name: string;
  mood: string;
  colors: ThemeColors;
}

function theme(id: string, name: string, mood: string, c: {
  primary: string; dark: string; light: string; secondary: string; accent: string;
  side: string; sideText: string; hover: string; body: string;
}): AdminTheme {
  return {
    id, name, mood,
    colors: {
      primaryColor: c.primary, primaryDark: c.dark, primaryLight: c.light, secondaryColor: c.secondary, accentColor: c.accent,
      buttonPrimaryBg: c.primary, buttonPrimaryText: '#ffffff', buttonSecondaryBg: c.secondary, buttonSecondaryText: '#ffffff',
      sidebarBgColor: c.side, sidebarTextColor: c.sideText, sidebarHoverColor: c.hover, headerBgColor: '#ffffff', bodyBgColor: c.body,
    },
  };
}

/**
 * Ready-made looks the Super Admin picks in Brand Settings. Each sets the admin panel's colours
 * (sidebar, buttons, background) and the shop's main colour in one go. "Crimson" is the house look.
 */
export const ADMIN_THEMES: AdminTheme[] = [
  theme('crimson', 'Crimson', 'Deep red and plum: rich, premium dry fruits', {
    primary: '#b8143c', dark: '#880f2c', light: '#c64363', secondary: '#45102a', accent: '#d9a45b',
    side: '#45102a', sideText: '#e2c3cd', hover: '#5e1838', body: '#f3f0f4' }),
  theme('saffron', 'Saffron', 'Warm kesar orange: spices, saffron, festive', {
    primary: '#c2410c', dark: '#9a330a', light: '#ea7a3f', secondary: '#3a1a0a', accent: '#e0a526',
    side: '#3a1a0a', sideText: '#f1d3bf', hover: '#55270f', body: '#f7f2ec' }),
  theme('pistachio', 'Pistachio', 'Fresh green: natural, healthy, organic', {
    primary: '#3d7f2a', dark: '#2c5f1d', light: '#6fae58', secondary: '#1b3216', accent: '#c9a227',
    side: '#19301a', sideText: '#cfe3c4', hover: '#24432a', body: '#f1f5ef' }),
  theme('almond', 'Almond', 'Warm brown: earthy, traditional, homely', {
    primary: '#8f5427', dark: '#6c3f1c', light: '#bf8556', secondary: '#3b2618', accent: '#d4a24c',
    side: '#3b2618', sideText: '#ecd9c6', hover: '#523625', body: '#f6f1ea' }),
  theme('honey', 'Honey', 'Golden amber: honey, ghee, sweets', {
    primary: '#a86c00', dark: '#7f5200', light: '#d9a43c', secondary: '#33260a', accent: '#8a4b08',
    side: '#2e2206', sideText: '#f0dfb0', hover: '#45340d', body: '#f8f4e8' }),
  theme('kashmir', 'Kashmir Blue', 'Cool blue: calm, clean, trusted', {
    primary: '#1f6fb2', dark: '#155287', light: '#5c9bd6', secondary: '#0e2a44', accent: '#2fb5a5',
    side: '#0f2740', sideText: '#c8dcf0', hover: '#18385a', body: '#eef3f8' }),
  theme('royal', 'Royal', 'Purple and gold: luxury gift hampers', {
    primary: '#6b3fa0', dark: '#50307a', light: '#9c78cc', secondary: '#251536', accent: '#d9a441',
    side: '#24163a', sideText: '#d9ccee', hover: '#352255', body: '#f3f0f8' }),
  theme('noir', 'Noir & Gold', 'Black and gold: premium, gifting', {
    primary: '#9c7208', dark: '#765605', light: '#cfa748', secondary: '#141210', accent: '#e8d9b0',
    side: '#141210', sideText: '#ddd3bb', hover: '#28241b', body: '#f4f2ed' }),
];

export const DEFAULT_ADMIN_THEME = 'crimson';

/** The colours a fresh install starts with; the admin shows the house look for them (see AdminSkinService). */
const FACTORY_PRIMARY = '#53d22d';
const FACTORY_SIDEBAR = '#1e293b';
const FACTORY_BODY = '#f5f5f5';

const same = (a: string | undefined, b: string) => (a ?? '').trim().toLowerCase() === b.toLowerCase();

/** The theme these settings are wearing, if they still match one (the main colour may differ: own accent). */
export function themeOf(s: Partial<BrandTheme>): AdminTheme | null {
  const house = ADMIN_THEMES[0].colors;
  const side = same(s.sidebarBgColor, FACTORY_SIDEBAR) ? house.sidebarBgColor : s.sidebarBgColor;
  const body = same(s.bodyBgColor, FACTORY_BODY) ? house.bodyBgColor : s.bodyBgColor;
  return ADMIN_THEMES.find(t => same(side, t.colors.sidebarBgColor) && same(body, t.colors.bodyBgColor)) ?? null;
}

/** Whether the main colour is the theme's own, or one the owner chose over it. */
export function hasOwnAccent(s: Partial<BrandTheme>, t: AdminTheme | null): boolean {
  return !!t && !same(s.primaryColor, FACTORY_PRIMARY) && !same(s.primaryColor, t.colors.primaryColor);
}

/** A main colour of the owner's own, with the shades and buttons that go with it. */
export function accentColors(hex: string): Pick<ThemeColors, 'primaryColor' | 'primaryDark' | 'primaryLight' | 'buttonPrimaryBg'> | null {
  const c = parseHex(hex);
  if (!c) return null;
  const v = toHex(c);
  return { primaryColor: v, primaryDark: toHex(mix(c, BLACK, 0.25)), primaryLight: toHex(mix(c, WHITE, 0.25)), buttonPrimaryBg: v };
}
