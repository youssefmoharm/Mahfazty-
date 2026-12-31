import 'server-only';
import type { Query } from '../db';

export const addProfile = (q: Query, userId: string, p: { name: string; lang: string; theme: string; base: string; consent: string }) => q('insert into app.profiles (user_id, display_name, language, theme, base_currency, consent_text) values ($1, $2, $3, $4, $5, $6) on conflict do nothing',
  [userId, p.name, p.lang, p.theme, p.base, p.consent]);
/** What is left out stays as it was. */
export const saveLook = (q: Query, userId: string, p: { lang?: string; theme?: string; hide: boolean | null }) => q('update app.profiles set language = coalesce($1, language), theme = coalesce($2, theme), hide_amounts = coalesce($3, hide_amounts) where user_id = $4', [p.lang ?? null, p.theme ?? null, p.hide, userId]);
export const saveProfile = (q: Query, userId: string, p: { name: string; base: string; hide: boolean }) => q('update app.profiles set display_name = $1, base_currency = $2, hide_amounts = $3 where user_id = $4', [p.name, p.base, p.hide, userId]);
/** Null goes back to the order everyone starts with. */
export const saveHome = (q: Query, userId: string, home: unknown) => q('update app.profiles set home = $1 where user_id = $2', [home === null ? null : JSON.stringify(home), userId]);
/** Every record hangs on the profile, so this deletes all of them. */
export const removeProfile = (q: Query, userId: string) => q('delete from app.profiles where user_id = $1', [userId]);
