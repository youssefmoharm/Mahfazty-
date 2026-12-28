import { preload } from 'react-dom';
import type { Lang } from '@/lib/i18n';

/** Asks for the type each language needs along with the page, before the browser finds it in the styles. */
export function Type({ lang }: { lang: Lang }) {
  for (const f of lang === 'ar' ? ['cairo-arabic-wght-normal', 'figtree-latin-wght-normal'] : ['figtree-latin-wght-normal']) preload(`/brand/fonts/${f}.woff2`, { as: 'font', type: 'font/woff2', crossOrigin: 'anonymous' });
  return null;
}
