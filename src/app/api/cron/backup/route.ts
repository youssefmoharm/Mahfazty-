import { backUp } from '@/server/backup';
import { fromSchedule } from '@/server/cron';

export const maxDuration = 60;

/** Runs every six hours. Fails loudly, so a broken backup shows up in Vercel as a failed run. */
export async function GET(request: Request) {
  if (!fromSchedule(request)) return new Response('Not allowed', { status: 401 });
  try { return Response.json(await backUp()); } catch (e) {
    console.error('The backup failed:', e instanceof Error ? e.message : e);
    return Response.json({ failed: true }, { status: 500 });
  }
}
