import type { JarFill } from '../../shared/components/nut-bowl/nut-shapes';

/** One product in the 3D opening. Empty `fill` or `color` means "work it out from the name". */
export interface OpeningProduct {
  id: string;
  show: boolean;
  fill: JarFill | '';
  color: string;
}
export interface TitledText { title: string; text: string }
export interface Picture extends TitledText { image: string }
export interface Faq { question: string; answer: string }

/** Everything an admin can change under Shop Design. Saved as one document. */
export interface StorefrontContent {
  announcement: { show: boolean; text: string };
  opening: { show: boolean; products: OpeningProduct[]; line: string; pickTitle: string; packTitle: string };
  shelf: { show: boolean; title: string };
  film: { show: boolean; title: string; text: string; image: string; buttonText: string; buttonLink: string };
  categories: { show: boolean };
  more: { show: boolean; title: string };
  facts: { show: boolean; auto: boolean; items: TitledText[] };
  picks: { intro: string };
  about: { storyTitle: string; showPoints: boolean; points: Picture[]; closing: string };
  contact: { title: string; intro: string; showFaqs: boolean; autoFaqs: boolean; faqs: Faq[] };
  /** The picture beside the sign-in form, and the words on it (wide screens). Empty image: the built-in photo. */
  signIn: Picture;
}

/** What the shop shows until an admin changes it. */
export const DEFAULT_STOREFRONT: StorefrontContent = {
  announcement: { show: true, text: '' },
  opening: { show: true, products: [], line: '', pickTitle: 'Pick your weight', packTitle: 'Boxed up' },
  shelf: { show: true, title: 'On the shelf' },
  film: {
    show: true, title: 'From the orchards of Kashmir', text: 'Picked by hand, cured with care, and graded for purity, aroma and freshness.',
    image: '', buttonText: 'Our story', buttonLink: '/shop/about',
  },
  categories: { show: true },
  more: { show: true, title: 'More to open' },
  facts: { show: true, auto: true, items: [{ title: 'Graded by hand', text: 'Sorted for size, colour and freshness before it is packed.' }] },
  picks: { intro: 'The ones we would put in our own bag.' },
  about: {
    storyTitle: 'Where it comes from',
    showPoints: true,
    points: [
      { title: 'Chosen at the source', text: 'We deal with growers directly, so we know the orchard behind the batch.', image: 'nuts/kashmiri-walnuts.webp' },
      { title: 'Nothing added', text: 'Cured naturally to keep the oils, the colour and the taste.', image: 'nuts/golden-raisins.webp' },
      { title: 'Graded by hand', text: 'Broken and undersized pieces are taken out before anything is packed.', image: 'nuts/california-almonds.webp' },
    ],
    closing: 'Come and taste the difference',
  },
  contact: { title: 'Talk to us', intro: 'About an order, a bulk purchase, or which almond to choose.', showFaqs: true, autoFaqs: true, faqs: [] },
  signIn: { title: 'Weighed, packed and sent to you', text: '', image: '' },
};

/** Saved content over the defaults, so a section added later still has something to show. */
export function withDefaults(saved: Partial<StorefrontContent> | null | undefined): StorefrontContent {
  const out = structuredClone(DEFAULT_STOREFRONT);
  for (const key of Object.keys(out) as (keyof StorefrontContent)[]) {
    const part = saved?.[key];
    if (part && typeof part === 'object') Object.assign(out[key], part);
  }
  return out;
}
