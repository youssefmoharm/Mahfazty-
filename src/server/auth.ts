import 'server-only';
import { createNeonAuth } from '@neon/auth/next/server';
import { headers } from 'next/headers';
import { redirect } from 'next/navigation';
import { after } from 'next/server';
import type { QueryResultRow } from 'pg';
import { cache } from 'react';
import type { Currency } from '@/lib/types';
import type { Lang } from '@/lib/i18n';
import { deviceName } from '@/lib/two-step';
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

export interface Account { id: string; email: string; session: string }
export interface Profile { name: string; lang: Lang; theme: 'system' | 'light' | 'dark'; base: Currency; hide: boolean; home: unknown; consentText: string; consentAt: string }
const readProfile = (r: QueryResultRow | undefined): Profile | null => r ? { name: r.display_name, lang: r.language, theme: r.theme, base: r.base_currency, hide: r.hide_amounts, home: r.home, consentText: r.consent_text, consentAt: r.consent_at.toISOString() } : null;
export const profileOf = cache((id: string): Promise<Profile | null> => asPerson(id, async q => readProfile((await q('select * from app.profiles where user_id = $1', [id])).rows[0])));

/** Everything that decides whether this session may see anything, asked of the database once per request. */
const entry = cache(async (): Promise<{ account: Account; profile: Profile | null; waiting: boolean } | null> => {
  const { data } = await auth().getSession(), user = data?.user, session = data?.session?.id;
  if (!user?.emailVerified || !session) return null;
  const r = (await asPerson(user.id, q => q(`select p.*, a.admitted, coalesce(f.active, false) as second, s.passed_at, s.ended_at, s.seen_at from (select $3 or app.is_admitted($2) as admitted) a
    left join app.profiles p on p.user_id = $1 left join app.sessions s on s.user_id = $1 and s.session_id = $4 left join (select user_id, enabled_at is not null as active from app.second_factors) f on f.user_id = $1`, [user.id, user.email.trim(), invited(user.email), session]))).rows[0]!;
  // A device signed out from another one is out at once, even while its cookie still looks good.
  if (!r.admitted || r.ended_at) return null;
  const profile = readProfile(r.user_id ? r : undefined);
  if (profile && (!r.seen_at || Date.now() - r.seen_at.getTime() > 10 * 60_000)) await seen(user.id, session);
  return { account: { id: user.id, email: user.email, session }, profile, waiting: r.second && !r.passed_at };
});
/** Notes which device this is, for the list in Settings. Never a reason to turn anyone away. */
async function seen(id: string, session: string) {
  try {
    const h = await headers(), device = deviceName(h.get('user-agent') ?? '').slice(0, 60), where = h.get('x-vercel-ip-country') ?? '', country = /^[A-Z]{2}$/.test(where) ? where : null;
    after(() => asPerson(id, q => q('insert into app.sessions (user_id, session_id, device, country) values ($1, $2, $3, $4) on conflict (user_id, session_id) do update set seen_at = now(), device = excluded.device, country = excluded.country', [id, session, device, country])).catch(e => console.error('A device was not noted', e instanceof Error ? e.message : e)));
  } catch (e) { console.error('A device was not noted', e instanceof Error ? e.message : e); }
}

export const currentAccount = cache(async (): Promise<Account | null> => { const e = await entry(); return e && !e.waiting ? e.account : null; });
export async function requireAccount(): Promise<Account> {
  const e = await entry();
  return !e ? redirect('/sign-in') : e.waiting ? redirect('/second-step') : e.account;
}
/** Someone whose password was right and whose second code has not been given yet. */
export const waitingAccount = async (): Promise<Account | null> => { const e = await entry(); return e?.waiting ? e.account : null; };

/** A signed-in person who has agreed to their records being stored. */
export async function requirePerson(): Promise<Account & { profile: Profile }> {
  const account = await requireAccount(), profile = (await entry())!.profile;
  return profile ? { ...account, profile } : redirect('/start');
}
