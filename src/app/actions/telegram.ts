'use server';
import { revalidatePath } from 'next/cache';
import { TELEGRAM_CONSENT } from '@/lib/telegram';
import { tr } from '@/lib/i18n';
import { requirePerson } from '@/server/auth';
import { requireOwner } from '@/server/feedback';
import { botName, listen, newCode, unlink } from '@/server/telegram';

/** Agreeing makes the link; nothing is connected until it is opened in Telegram. */
export async function connectTelegram(): Promise<{ url?: string; error?: string }> {
  const { id, profile } = await requirePerson(), t = tr(profile.lang), bot = await botName();
  if (!bot) return { error: t(['البوت مش بيرد دلوقتي. جرّب كمان شوية.', 'The bot is not answering right now. Try again later.']) };
  return { url: `https://t.me/${bot}?start=${await newCode(id, t(TELEGRAM_CONSENT))}` };
}
export async function disconnectTelegram() { const { id, profile } = await requirePerson(); await unlink(id, profile.lang); revalidatePath('/telegram'); }
export async function turnOnBot(): Promise<{ error?: string }> {
  const me = await requireOwner(); if (!me) return { error: '—' };
  const ok = await listen(); revalidatePath('/telegram');
  return ok ? {} : { error: tr(me.profile.lang)(['تليجرام مارضيش. راجع التوكن في Vercel وجرّب تاني.', 'Telegram refused. Check the token in Vercel and try again.']) };
}
