import 'server-only';
import { createNeonAuth } from '@neon/auth/next/server';
import { redirect } from 'next/navigation';
import { cache } from 'react';
import type { Currency } from '@/lib/types';
import type { Lang } from '@/lib/i18n';
import { asPerson } from './db';

let instance: ReturnType<typeof createNeonAuth> | undefined;
/** Created on first use, so the app can be built without secrets. */
export function auth() {
  const baseUrl = process.env.NEON_AUTH_BASE_URL, secret = process.env.NEON_AUTH_COOKIE_SECRET;
  if (!baseUrl || !secret) throw new Error('NEON_AUTH_BASE_URL and NEON_AUTH_COOKIE_SECRET must be set');
  return (instance ??= createNeonAuth({ baseUrl, cookies: { secret, sessionDataTtl: 300 } }));
}

/** During the private test only listed addresses can use the app. No list lets nobody in, and * lets everyone in. */
export function invited(email: string) {
  const list = (process.env.ALLOWED_EMAILS ?? '').split(',').map(x => x.trim().toLowerCase()).filter(Boolean);
  return list.includes('*') || list.includes(email.trim().toLowerCase());
}

/** Listed, or invited by someone to see what they share. */
export const mayEnter = async (email: string) => invited(email) || (await asPerson('', q => q<{ ok: boolean }>('select app.is_admitted($1) as ok', [email.trim()]))).rows[0]!.ok;

export interface Account { id: string; email: string }
export const currentAccount = cache(async (): Promise<Account | null> => {
  const { data } = await auth().getSession(), user = data?.user;
  return user?.emailVerified && (await mayEnter(user.email)) ? { id: user.id, email: user.email } : null;
});
export async function requireAccount(): Promise<Account> {
  return (await currentAccount()) ?? redirect('/sign-in');
}

export interface Profile { name: string; lang: Lang; theme: 'system' | 'light' | 'dark'; base: Currency; hide: boolean; consentText: string; consentAt: string }
export const profileOf = cache((id: string): Promise<Profile | null> => asPerson(id, async q => {
  const r = (await q('select * from app.profiles where user_id = $1', [id])).rows[0];
  return r ? { name: r.display_name, lang: r.language, theme: r.theme, base: r.base_currency, hide: r.hide_amounts, consentText: r.consent_text, consentAt: r.consent_at.toISOString() } : null;
}));
/** A signed-in person who has agreed to their records being stored. */
export async function requirePerson(): Promise<Account & { profile: Profile }> {
  const account = await requireAccount(), profile = await profileOf(account.id);
  return profile ? { ...account, profile } : redirect('/start');
}
