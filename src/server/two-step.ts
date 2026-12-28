import 'server-only';
import { hkdfSync } from 'node:crypto';
import { sealBytes, unsealBytes } from '@/lib/backup';
import { checkCode, hashRecovery, newRecoveryCodes, newSecret, readRecovery } from '@/lib/two-step';
import { asPerson, type Query } from './db';

/** After this many wrong codes in a row, none is accepted for a while. */
const TRIES = 5, WAIT = '30 minutes';
/** A key of its own, drawn from the backup key because that one is already kept safe for good. */
const key = () => Buffer.from(hkdfSync('sha256', Buffer.from(process.env.BACKUP_KEY ?? '', 'base64'), '', 'mahfazty two-step login', 32)).toString('base64');
export const canProtect = () => Buffer.from(process.env.BACKUP_KEY ?? '', 'base64').length === 32;

/** The secret being set up. Opening the page again shows the same one, so a code scanned a minute ago still works. */
export async function startSetup(userId: string): Promise<string | null> {
  const secret = newSecret(), sealed = sealBytes(Buffer.from(secret), key()).toString('base64');
  return asPerson(userId, async q => {
    await q("insert into app.second_factors (user_id, secret) values ($1, $2) on conflict (user_id) do update set secret = excluded.secret, created_at = now(), fails = 0, last_step = 0 where app.second_factors.enabled_at is null and app.second_factors.created_at < now() - interval '1 hour'", [userId, sealed]);
    const r = (await q('select secret, enabled_at from app.second_factors where user_id = $1', [userId])).rows[0]!;
    return r.enabled_at ? null : unsealBytes(Buffer.from(r.secret, 'base64'), key()).toString();
  });
}

export type Answer = 'ok' | 'wrong' | 'locked';
/** Checks a code from the app or, where allowed, a recovery code. The row is locked, so guesses made at the same time are still counted one by one. */
async function check(q: Query, userId: string, typed: string, recovery: boolean): Promise<Answer> {
  const r = (await q<{ secret: string; last_step: string; fails: number; locked: boolean }>('select secret, last_step, fails, coalesce(locked_until > now(), false) as locked from app.second_factors where user_id = $1 for update', [userId])).rows[0];
  if (!r) return 'wrong';
  if (r.locked) return 'locked';
  const step = checkCode(unsealBytes(Buffer.from(r.secret, 'base64'), key()).toString(), typed.replace(/\s/g, ''), Number(r.last_step)), spare = step === null && recovery ? readRecovery(typed) : null;
  if (step !== null || (spare && (await q('update app.recovery_codes set used_at = now() where user_id = $1 and hash = $2 and used_at is null', [userId, hashRecovery(spare, userId)])).rowCount)) {
    await q('update app.second_factors set fails = 0, locked_until = null, last_step = greatest(last_step, $2) where user_id = $1', [userId, step ?? 0]);
    return 'ok';
  }
  const last = r.fails + 1 >= TRIES;
  await q(`update app.second_factors set fails = $2, locked_until = case when $3 then now() + interval '${WAIT}' end where user_id = $1`, [userId, last ? 0 : r.fails + 1, last]);
  return last ? 'locked' : 'wrong';
}
const pass = (q: Query, userId: string, sessionId: string) => q('insert into app.sessions (user_id, session_id, passed_at) values ($1, $2, now()) on conflict (user_id, session_id) do update set passed_at = now()', [userId, sessionId]);

/** Turns it on once the app shows a right code. This device stays in; every other one is asked. */
export async function finishSetup(userId: string, sessionId: string, code: string): Promise<{ answer: Answer; codes?: string[] }> {
  return asPerson(userId, async q => {
    if ((await q('select 1 from app.second_factors where user_id = $1 and enabled_at is not null', [userId])).rowCount) return { answer: 'wrong' };
    const answer = await check(q, userId, code, false);
    if (answer !== 'ok') return { answer };
    await q('update app.second_factors set enabled_at = now() where user_id = $1', [userId]); await pass(q, userId, sessionId);
    return { answer, codes: await renew(q, userId) };
  });
}
async function renew(q: Query, userId: string) {
  const codes = newRecoveryCodes();
  await q('delete from app.recovery_codes where user_id = $1', [userId]);
  await q('insert into app.recovery_codes (user_id, hash) select $1, unnest($2::text[])', [userId, codes.map(c => hashRecovery(c, userId))]);
  return codes;
}
export const freshCodes = (userId: string, code: string): Promise<{ answer: Answer; codes?: string[] }> => asPerson(userId, async q => { const answer = await check(q, userId, code, false); return answer === 'ok' ? { answer, codes: await renew(q, userId) } : { answer }; });
export const turnOff = (userId: string, code: string) => asPerson(userId, async q => { const answer = await check(q, userId, code, true); if (answer === 'ok') await q('delete from app.second_factors where user_id = $1', [userId]); return answer; });
/** The second step itself: a right code lets this one session in. */
export const letIn = (userId: string, sessionId: string, code: string) => asPerson(userId, async q => { const answer = await check(q, userId, code, true); if (answer === 'ok') await pass(q, userId, sessionId); return answer; });

export const factorOf = (userId: string) => asPerson(userId, async q => {
  const r = (await q<{ enabled_at: Date | null; left: number }>('select enabled_at, (select count(*)::int from app.recovery_codes c where c.user_id = f.user_id and c.used_at is null) as left from app.second_factors f where user_id = $1', [userId])).rows[0];
  return r?.enabled_at ? { since: r.enabled_at, left: r.left } : null;
});
