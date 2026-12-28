import 'server-only';
import { createHash, randomBytes } from 'node:crypto';
import { tr, type Lang } from '@/lib/i18n';
import { asPerson } from '../db';
import { linkChat, linkedAt, personOfChat, saveCode, unlinkChat } from '../store/telegram';
import { canBot, say } from './api';

const MINUTES = 15, hashOf = (code: string) => createHash('sha256').update(code).digest('hex');

/** A link that connects one chat, once, within 15 minutes. Only its hash is kept. */
export async function newCode(userId: string, consent: string): Promise<string> {
  const code = randomBytes(24).toString('base64url');
  await asPerson(userId, q => saveCode(q, userId, { hash: hashOf(code), minutes: MINUTES, consent }));
  return code;
}
/** Who this chat belongs to from now on, or null when the code does not count any more. */
export const link = (code: string, chatId: number) => asPerson('', q => linkChat(q, hashOf(code), chatId));
export const personOf = (chatId: number) => asPerson('', q => personOfChat(q, chatId));
export const loadLink = (userId: string) => asPerson(userId, q => linkedAt(q, userId));
/** Forgets the chat, and tells it so. */
export async function unlink(userId: string, lang: Lang) {
  const chat = await asPerson(userId, q => unlinkChat(q, userId));
  if (chat && canBot()) await say(chat, tr(lang)(['البوت اتفصل عن حسابك. اللي اتكتب قبل كده فاضل في المحادثة دي لحد ما تمسحها.', 'The bot is disconnected from your account. What was written before stays in this chat until you delete it.']), { remove_keyboard: true });
}
