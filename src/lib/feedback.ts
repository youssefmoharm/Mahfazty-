import type { Pair } from './i18n';

export const KINDS = { problem: ['حاجة مش شغالة', 'Something is broken'], number: ['رقم شكله غلط', 'A figure looks wrong'], idea: ['اقتراح', 'An idea'] } as const satisfies Record<string, Pair>;
export type FeedbackKind = keyof typeof KINDS;
/** Reports one person can send in a day. */
export const DAILY = 20;
export interface Report { id: string; kind: FeedbackKind; message: string; page: string; device: string; email: string | null; at: string; done: boolean }

export interface Draft { kind: FeedbackKind; message: string; page: string }
/** Reads what the browser sent. A record's id is taken out of the page's address, so a report never points at someone's asset. */
export function readDraft(x: Record<string, unknown>): Draft | null {
  const kind = Object.hasOwn(KINDS, String(x.kind)) ? (x.kind as FeedbackKind) : null, message = String(x.message ?? '').trim().slice(0, 2000);
  if (!kind || message.length < 3) return null;
  return { kind, message, page: String(x.page ?? '').split(/[?#]/)[0]!.replace(/[0-9a-f]{8}-[0-9a-f-]{27}/gi, '…').slice(0, 200) };
}
