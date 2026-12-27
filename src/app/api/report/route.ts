import { requirePerson } from '@/server/auth';
import { reportPdf } from '@/server/report';

export async function GET(request: Request) {
  await requirePerson();
  const q = new URL(request.url).searchParams, month = q.get('month') ?? '', lang = q.get('lang') === 'en' ? 'en' : 'ar';
  const pdf = /^20\d\d-(0[1-9]|1[0-2])$/.test(month) ? await reportPdf(month, lang) : null;
  if (!pdf) return new Response('Not found', { status: 404 });
  return new Response(new Uint8Array(pdf), { headers: { 'content-type': 'application/pdf', 'content-disposition': `attachment; filename="mahfazty-${month}-${lang}.pdf"`, 'cache-control': 'no-store' } });
}
