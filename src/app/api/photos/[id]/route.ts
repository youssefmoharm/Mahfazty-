import { isId } from '@/lib/entry';
import { requirePerson } from '@/server/auth';
import { readPhoto } from '@/server/photos';

export async function GET(_: Request, { params }: { params: Promise<{ id: string }> }) {
  const { id: userId } = await requirePerson(), { id } = await params, data = isId(id) ? await readPhoto(userId, id) : null;
  if (!data) return new Response('Not found', { status: 404 });
  return new Response(new Uint8Array(data), { headers: { 'content-type': 'image/jpeg', 'cache-control': 'private, no-store', 'content-security-policy': "default-src 'none'; sandbox" } });
}
