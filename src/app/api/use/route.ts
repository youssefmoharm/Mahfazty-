import { FEATURES } from '@/lib/usage';
import { requirePerson } from '@/server/auth';
import { asPerson } from '@/server/db';
import { countUse } from '@/server/store/usage';

/** Adds one to a page's count for the day. Signing in is only checked, never written down with it. */
export async function POST(request: Request) {
  await requirePerson();
  const origin = request.headers.get('origin'); if (!origin || new URL(origin).host !== request.headers.get('host')) return new Response(null, { status: 403 });
  const x = (await request.json().catch(() => null)) as { feature?: unknown; first?: unknown } | null, feature = typeof x?.feature === 'string' && Object.hasOwn(FEATURES, x.feature) ? x.feature : null;
  if (!feature) return new Response(null, { status: 400 });
  await asPerson('', q => countUse(q, feature, x!.first === true)).catch(e => console.error('A page was not counted', e instanceof Error ? e.message : e));
  return new Response(null, { status: 204 });
}
