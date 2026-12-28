import 'server-only';
import { cookies } from 'next/headers';
import { cache } from 'react';
import { tr, type Lang } from '@/lib/i18n';

const YEAR = 31536000;
export const locale = cache(async () => {
  const c = await cookies(), lang: Lang = c.get('lang')?.value === 'en' ? 'en' : 'ar', theme = c.get('theme')?.value;
  return { lang, t: tr(lang), theme: theme === 'light' || theme === 'dark' || theme === 'system' ? theme : null,
    /** Larger text and fewer things on each page. It belongs to the device, so a parent's phone can differ from the computer. */
    comfort: c.get('comfort')?.value === 'on', /** Forms with all their questions on one page. */ flat: c.get('forms')?.value === 'all' };
});
/** Language and theme are read before anyone is known, so they live in cookies as well as in the profile. */
export async function remember(x: { lang?: string; theme?: string; comfort?: string; forms?: string }) {
  const c = await cookies();
  for (const [k, v] of Object.entries(x)) if (v) c.set(k, v, { maxAge: YEAR, sameSite: 'lax', path: '/', httpOnly: true, secure: process.env.NODE_ENV === 'production' });
}
