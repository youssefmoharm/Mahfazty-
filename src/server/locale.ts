import 'server-only';
import { cookies } from 'next/headers';
import { cache } from 'react';
import { tr, type Lang } from '@/lib/i18n';

const YEAR = 31536000;
export const locale = cache(async () => {
  const c = await cookies(), lang: Lang = c.get('lang')?.value === 'en' ? 'en' : 'ar', theme = c.get('theme')?.value;
  return { lang, t: tr(lang), theme: theme === 'light' || theme === 'dark' || theme === 'system' ? theme : null };
});
/** Language and theme are read before anyone is known, so they live in cookies as well as in the profile. */
export async function remember(x: { lang?: string; theme?: string }) {
  const c = await cookies();
  for (const [k, v] of Object.entries(x)) if (v) c.set(k, v, { maxAge: YEAR, sameSite: 'lax', path: '/', httpOnly: true, secure: process.env.NODE_ENV === 'production' });
}
