import { today, tr } from '@/lib/i18n';
import { requirePerson } from '@/server/auth';
import { Spent, canChat, count } from '@/server/chat';
import { listen, openQuick, understand } from '@/server/quick';

export const maxDuration = 60;
const SOUNDS: Record<string, string> = { 'audio/webm': 'webm', 'audio/mp4': 'mp4', 'audio/ogg': 'ogg', 'audio/wav': 'wav', 'audio/mpeg': 'mp3' }, MOST = 3_000_000;

/** A recording comes back as text, and a sentence comes back as an entry to check. Neither is kept. */
export async function POST(request: Request) {
  const { id, profile: { lang } } = await requirePerson(), t = tr(lang), no = (status: number, kind: string, ar: string, en: string) => Response.json({ kind, error: t([ar, en]) }, { status });
  const origin = request.headers.get('origin'); if (!origin || new URL(origin).host !== request.headers.get('host')) return no(403, 'bad', 'الطلب ده مش من محفظتى.', 'This request did not come from Mahfazty.');
  if (!canChat()) return no(503, 'off', 'الصوت لسه مش شغال. اكتب الجملة.', 'Voice is not turned on yet. Type the sentence.');
  if (!(await openQuick(id)).agreed) return no(403, 'consent', 'لازم توافق الأول.', 'You need to agree first.');
  const type = (request.headers.get('content-type') ?? '').split(';')[0]!.trim(), ending = SOUNDS[type];
  if (Number(request.headers.get('content-length') ?? 0) > MOST) return no(413, 'bad', 'التسجيل طويل. قول جملة واحدة.', 'That recording is too long. Say one sentence.');
  const sound = ending ? await request.blob() : null, text = sound ? '' : String(((await request.json().catch(() => null)) as { text?: unknown } | null)?.text ?? '').trim();
  if (sound ? !sound.size || sound.size > MOST : !text || text.length > 300) return no(400, 'bad', 'اكتب جملة لحد 300 حرف.', 'Write a sentence of up to 300 characters.');
  if (!(await count(id))) return no(429, 'limit', 'خلص الحد المجاني للنهارده. اكتب جملة بسيطة، أو ضيف من الصفحة العادية.', 'Today’s free allowance is used up. Type a simple sentence, or use the usual page.');
  try { return Response.json(sound ? { text: await listen(sound, `voice.${ending}`, lang) } : { heard: await understand(text, today()) }, { headers: { 'cache-control': 'no-store' } }); } catch (e) {
    // What was said is never logged.
    console.error('Fast entry did not answer:', e instanceof Error ? e.message : 'unknown');
    return e instanceof Spent ? no(429, 'limit', 'الخدمة المجانية وصلت لحدها دلوقتي. جرّب كمان دقيقة، أو اكتب الجملة.', 'The free service is at its limit right now. Try again in a minute, or type the sentence.') : no(503, 'down', 'الخدمة مش بترد دلوقتي. اكتب الجملة، أو جرّب كمان شوية.', 'The service is not answering right now. Type the sentence, or try again later.');
  }
}
