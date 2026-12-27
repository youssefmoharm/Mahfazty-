import { isId } from '@/lib/entry';
import { requirePerson } from '@/server/auth';
import { MAX_BYTES, addPhoto } from '@/server/photos';

export async function POST(request: Request) {
  // Only pages of this site may send photos.
  if (request.headers.get('sec-fetch-site') !== 'same-origin' || request.headers.get('content-type') !== 'image/jpeg') return new Response('Not allowed', { status: 403 });
  const { id: userId } = await requirePerson(), asset = new URL(request.url).searchParams.get('asset');
  if (!isId(asset)) return Response.json({ refused: 'asset' }, { status: 400 });
  if (Number(request.headers.get('content-length') ?? 0) > MAX_BYTES) return Response.json({ refused: 'size' }, { status: 413 });
  try { const r = await addPhoto(userId, asset, Buffer.from(await request.arrayBuffer())); return Response.json(r, { status: 'id' in r ? 200 : 400 }); } catch (e) {
    console.error('A photo was not saved:', e instanceof Error ? e.message : e); return Response.json({ refused: 'failed' }, { status: 500 });
  }
}
