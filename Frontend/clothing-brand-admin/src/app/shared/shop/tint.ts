import type { JarFill } from '../components/nut-bowl/nut-shapes';

export type Tint = 'almond' | 'cashew' | 'pistachio' | 'walnut' | 'raisin' | 'date' | 'mix' | 'saffron' | 'honey' | 'shilajit';

/** Flood colours. White text on each meets AA. Also in styles/_shop.scss as `.tint-*`. */
export const TINT_HEX: Record<Tint, string> = {
  almond: '#b5440c', cashew: '#8f6200', pistachio: '#4b760f', walnut: '#5a3ec8', raisin: '#1262a5', date: '#12704a', mix: '#bd1040', saffron: '#c93a04', honey: '#a95800', shilajit: '#6b4423',
};

const WORDS: [RegExp, Tint, JarFill | null][] = [
  [/honey|shahad|shehad|madhu/i, 'honey', 'honey'],
  [/gift|mix|hamper|combo|assort|panchmewa/i, 'mix', 'mix'],
  [/almond|badam|mamra/i, 'almond', 'almond'],
  [/cashew|kaju/i, 'cashew', 'cashew'],
  [/pista/i, 'pistachio', 'pistachio'],
  [/walnut|akhrot/i, 'walnut', 'walnut'],
  [/golden raisin|kishmish/i, 'raisin', 'golden-raisin'],
  [/raisin|munakka|currant|berr/i, 'raisin', 'raisin'],
  [/ajwa/i, 'date', 'dark-date'],
  [/date|khajoor|khajur|fig|anjeer|prune/i, 'date', 'date'],
  [/saffron|kesar|zafran/i, 'saffron', 'saffron'],
  [/shilaj(i|ee)t|salajeet|mumiyo/i, 'shilajit', 'shilajit'],
  [/apricot|spice/i, 'saffron', null],
];
const ANY = Object.keys(TINT_HEX) as Tint[];

/** Colour for a product or category. Unknown names still get the same colour every time. */
export function tintName(...names: (string | undefined)[]): Tint {
  const text = names.filter(Boolean).join(' ');
  const known = WORDS.find(([re]) => re.test(text));
  if (known) return known[1];
  let hash = 7;
  for (const ch of text) hash = (hash * 31 + ch.charCodeAt(0)) >>> 0;
  return ANY[hash % ANY.length];
}

export const tintOf = (...names: (string | undefined)[]): string => `tint-${tintName(...names)}`;

/** What the 3D jar should hold, or null when nothing we can draw matches. */
export function fillOf(...names: (string | undefined)[]): JarFill | null {
  const text = names.filter(Boolean).join(' ');
  return WORDS.find(([re]) => re.test(text))?.[2] ?? null;
}
