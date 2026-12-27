import 'server-only';
import { timingSafeEqual } from 'node:crypto';

/** Vercel sends CRON_SECRET with every scheduled request. Anyone else is turned away. */
export function fromSchedule(request: Request) {
  const secret = process.env.CRON_SECRET, sent = Buffer.from(request.headers.get('authorization') ?? ''), want = Buffer.from(`Bearer ${secret}`);
  return !!secret && sent.length === want.length && timingSafeEqual(sent, want);
}
