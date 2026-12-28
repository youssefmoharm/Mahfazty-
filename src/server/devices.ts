import 'server-only';
import { deviceName } from '@/lib/two-step';
import { auth, type Account } from './auth';
import { asPerson } from './db';

export interface Device { id: string; name: string; country: string | null; seen: Date; here: boolean }
interface Listed { id: string; token: string; userAgent?: string | null; updatedAt: Date | string; expiresAt: Date | string }

const listed = async (): Promise<Listed[] | null> => {
  const { data, error } = await auth().listSessions();
  if (error || !Array.isArray(data)) { console.error('Signed-in devices could not be listed:', error?.code, error?.status); return null; }
  return data as Listed[];
};
/** Every device still signed in, this one first. Null when the sign-in service did not answer. */
export async function devicesOf(me: Account): Promise<Device[] | null> {
  const [all, known] = await Promise.all([listed(), asPerson(me.id, q => q<{ session_id: string; device: string; country: string | null; seen_at: Date; ended_at: Date | null }>('select session_id, device, country, seen_at, ended_at from app.sessions where user_id = $1', [me.id]))]);
  return all && all.flatMap((s): Device[] => {
    const k = known.rows.find(r => r.session_id === s.id);
    return k?.ended_at || new Date(s.expiresAt) < new Date() ? [] : [{ id: s.id, name: k?.device || deviceName(s.userAgent ?? ''), country: k?.country ?? null, seen: k?.seen_at ?? new Date(s.updatedAt), here: s.id === me.session }];
  }).sort((a, b) => Number(b.here) - Number(a.here) || b.seen.getTime() - a.seen.getTime());
}

/** Shuts the app to these sessions first, which works at once, and then ends them with the sign-in service. */
export async function endSessions(me: Account, which: string | 'others'): Promise<boolean> {
  const all = await listed();
  if (!all) return false;
  const gone = all.filter(s => s.id !== me.session && (which === 'others' || s.id === which));
  await asPerson(me.id, q => q('insert into app.sessions (user_id, session_id, ended_at) select $1, unnest($2::text[]), now() on conflict (user_id, session_id) do update set ended_at = now()', [me.id, gone.map(s => s.id)]));
  for (const s of gone) {
    const { error } = await auth().revokeSession({ token: s.token });
    if (error) console.error('A session is shut out of the app but was not ended:', error.code, error.status);
  }
  return true;
}
