import { BrandTheme, StoreInfo } from '../../core/models/brand-settings.model';

/** Text a new install ships with. It describes the admin software, so shoppers never see it. */
const FACTORY_TAGLINE = 'The complete admin dashboard for modern clothing brands';
const SHOP_TAGLINE = 'Dry fruits, saffron and shilajit, sold by weight and packed fresh.';

export function taglineOf(source: Pick<BrandTheme | StoreInfo, 'brandTagline'> | null | undefined): string {
  const own = source?.brandTagline?.trim();
  return own && own !== FACTORY_TAGLINE ? own : SHOP_TAGLINE;
}

const FACTORY_FOOTER = 'Manage your store with elegance';

/** The footer text from Settings, unless it is still the one the software ships with. */
export function footerOf(source: Pick<StoreInfo, 'footerText'> | null | undefined): string {
  const own = source?.footerText?.trim() ?? '';
  return own === FACTORY_FOOTER ? '' : own;
}

/** Admin-written text to paragraphs: a blank line starts a new one. Angular sanitises the result. */
export function paragraphs(text: string | null | undefined): string {
  return (text ?? '')
    .split(/\n\s*\n/)
    .map((p) => p.trim())
    .filter(Boolean)
    .map((p) => `<p>${p.replace(/\n/g, '<br>')}</p>`)
    .join('');
}

/** First letters of a name, for avatars. */
export function initials(...names: (string | null | undefined)[]): string {
  const words = names.filter(Boolean).join(' ').trim().split(/\s+/).filter(Boolean);
  if (!words.length) return 'U';
  return (words[0][0] + (words.length > 1 ? words[words.length - 1][0] : '')).toUpperCase();
}
