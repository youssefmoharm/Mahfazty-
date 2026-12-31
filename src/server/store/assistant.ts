import 'server-only';
import type { Card, Said } from '@/lib/chat';
import { cairoDay } from '@/lib/i18n';
import type { Query } from '../db';

/** How much is kept for each person. */
export const MEMORIES = 40, CHATS = 200;

/** What someone agreed to, whether the assistant remembers, and how many questions they asked today. */
export interface Agreement { chatText: string; quickText: string; memory: boolean; used: number }
export async function loadAgreement(q: Query): Promise<Agreement | null> {
  const r = (await q("select agreed_text, quick_text, memory, case when used_on = (now() at time zone 'UTC')::date then used else 0 end as used from app.assistant")).rows[0];
  return r ? { chatText: r.agreed_text, quickText: r.quick_text, memory: r.memory, used: r.used } : null;
}
export const agreeToChat = (q: Query, userId: string, text: string) => q('insert into app.assistant (user_id, agreed_text) values ($1, $2) on conflict (user_id) do update set agreed_text = excluded.agreed_text, agreed_at = now()', [userId, text]);
export const agreeToQuick = (q: Query, userId: string, text: string) => q("insert into app.assistant (user_id, agreed_text, quick_text) values ($1, '', $2) on conflict (user_id) do update set quick_text = excluded.quick_text", [userId, text]);
export const endChat = (q: Query) => q("update app.assistant set agreed_text = ''");
export const endQuick = (q: Query) => q("update app.assistant set quick_text = ''");
export const setMemory = (q: Query, on: boolean) => q('update app.assistant set memory = $1', [on]);
/** Counts one question. False when the person's share, or everyone's, is used up. */
export const countQuestion = async (q: Query, mine: number, everyone: number) => (await q<{ ok: boolean }>('select app.count_question($1, $2) as ok', [mine, everyone])).rows[0]!.ok;

export interface Memory { id: string; note: string; date: string }
export const memoriesOf = async (q: Query): Promise<Memory[]> => (await q('select id, note, created_at from app.memories order by created_at, id')).rows.map(r => ({ id: r.id, note: r.note, date: cairoDay(r.created_at) }));
/** False when there is no room for another one. */
export async function addMemory(q: Query, userId: string, note: string): Promise<boolean> {
  const { rows } = await q<{ note: string }>('select note from app.memories'); if (rows.some(r => r.note === note)) return true;
  return rows.length < MEMORIES && !!(await q('insert into app.memories (id, user_id, note) values (gen_random_uuid(), $1, $2)', [userId, note])).rowCount;
}
export const changeMemory = (q: Query, id: string, note: string) => q('update app.memories set note = $2 where id = $1', [id, note]);
export const removeMemory = (q: Query, id: string) => q('delete from app.memories where id = $1', [id]);
export const removeMemories = (q: Query) => q('delete from app.memories');

export interface Chat { id: string; title: string; date: string }
export interface Message extends Said { id: string; cards: Card[] }
export const chatsOf = async (q: Query, limit = CHATS): Promise<Chat[]> => (await q('select id, title, updated_at from app.chats order by updated_at desc limit $1', [limit])).rows.map(r => ({ id: r.id, title: r.title, date: cairoDay(r.updated_at) }));
/** Null when there is no such conversation, or it is someone else's. */
export async function chatOf(q: Query, id: string): Promise<{ title: string; messages: Message[] } | null> {
  const chat = (await q('select title from app.chats where id = $1', [id])).rows[0]; if (!chat) return null;
  const { rows } = await q('select id, role, content, cards, created_at from app.chat_messages where chat_id = $1 order by id', [id]);
  return { title: chat.title, messages: rows.map((r): Message => ({ id: r.id, role: r.role, content: r.content, cards: r.cards, date: cairoDay(r.created_at) })) };
}
/** The latest messages of every other conversation, oldest first. */
export const saidElsewhere = async (q: Query, chatId: string | null): Promise<Said[]> => (await q('select role, content, created_at from (select * from app.chat_messages where chat_id is distinct from $1 order by id desc limit 600) x order by id', [chatId])).rows.map(r => ({ role: r.role, content: r.content, date: cairoDay(r.created_at) }));
/** Starts a conversation, and lets go of the oldest ones past the limit. */
export async function addChat(q: Query, userId: string, id: string, title: string) {
  await q('insert into app.chats (id, user_id, title) values ($1, $2, $3)', [id, userId, title]);
  await q('delete from app.chats where id in (select id from app.chats order by updated_at desc offset $1)', [CHATS]);
}
export const touchChat = (q: Query, id: string) => q('update app.chats set updated_at = now() where id = $1', [id]);
export const addMessage = (q: Query, userId: string, chatId: string, m: { role: Said['role']; content: string; cards: Card[] }) => q('insert into app.chat_messages (chat_id, user_id, role, content, cards) values ($1, $2, $3, $4, $5)', [chatId, userId, m.role, m.content, JSON.stringify(m.cards)]);
export const removeChat = (q: Query, id: string) => q('delete from app.chats where id = $1', [id]);
export const removeChats = (q: Query) => q('delete from app.chats');
