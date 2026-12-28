import { requirePerson } from '@/server/auth';
import { legacyPdf } from '@/server/legacy';

export async function GET(request: Request) {
  await requirePerson();
  const q = new URL(request.url).searchParams, lang = q.get('lang') === 'en' ? 'en' : 'ar', pdf = await legacyPdf(lang, q.get('amounts') !== 'no');
  return new Response(new Uint8Array(pdf), { headers: { 'content-type': 'application/pdf', 'content-disposition': `attachment; filename="mahfazty-family-file-${lang}.pdf"`, 'cache-control': 'no-store' } });
}
