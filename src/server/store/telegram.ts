import 'server-only';
import type { Draft } from '@/lib/telegram';
import type { Query } from '../db';

/** A code that connects one chat. Only its hash is kept. */
export const saveCode = (q: Query, userId: string, x: { hash: string; minutes: number; consent: string }) => q('insert into app.telegram (user_id, code_hash, code_until, consent_text) values ($1, $2, now() + make_interval(mins => $4), $3) on conflict (user_id) do update set code_hash = $2, code_until = excluded.code_until, consent_text = $3', [userId, x.hash, x.consent, x.minutes]);
/** The person a code belongs to, now connected to this chat. Null when the code is old or used. */
export const linkChat = async (q: Query, hash: string, chatId: number) => (await q<{ id: string | null }>('select app.telegram_link($1, $2) as id', [hash, chatId])).rows[0]!.id;
export const personOfChat = async (q: Query, chatId: number) => (await q<{ id: string | null }>('select app.telegram_person($1) as id', [chatId])).rows[0]!.id;
export const linkedAt = async (q: Query, userId: string) => (await q<{ linked_at: Date | null }>('select linked_at from app.telegram where user_id = $1', [userId])).rows[0]?.linked_at ?? null;
/** Forgets the chat, and says which one it was. */
export const unlinkChat = async (q: Query, userId: string) => (await q<{ chat_id: string | null }>('delete from app.telegram where user_id = $1 returning chat_id', [userId])).rows[0]?.chat_id;

export const draftOf = async (q: Query, userId: string) => (await q<{ draft: Draft | null }>('select draft from app.telegram where user_id = $1', [userId])).rows[0]?.draft ?? null;
export const saveDraft = (q: Query, userId: string, draft: Draft | null) => q('update app.telegram set draft = $2 where user_id = $1', [userId, draft && JSON.stringify(draft)]);
