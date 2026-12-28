import { handle, isTelegram } from '@/server/telegram';

export const maxDuration = 30;
/** Messages people write to the bot. Telegram proves itself with the secret it was given; anyone else is told there is nothing here. */
export async function POST(request: Request) {
  if (!isTelegram(request.headers.get('x-telegram-bot-api-secret-token'))) return new Response(null, { status: 404 });
  const update = await request.json().catch(() => null);
  // What was written is never logged. Telegram gets a yes either way, or it would send the same message again and again.
  if (update) await handle(update).catch(e => console.error('A Telegram message was not answered', e instanceof Error ? e.message : 'unknown'));
  return new Response(null, { status: 200 });
}
