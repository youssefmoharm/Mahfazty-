import { addMonths } from '@/lib/savings';
import { calendarFile } from '@/lib/schedule';
import { openSchedule } from '@/server/schedule';

export async function GET(request: Request) {
  const { until, today, view } = await openSchedule(), amounts = new URL(request.url).searchParams.get('amounts') === '1';
  return new Response(calendarFile(until(addMonths(today, 12)).filter(e => !e.late), view.lang, amounts), { headers: { 'content-type': 'text/calendar; charset=utf-8', 'content-disposition': 'attachment; filename="mahfazty.ics"', 'cache-control': 'no-store' } });
}
