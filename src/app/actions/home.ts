'use server';
import { revalidatePath } from 'next/cache';
import { readHome, writeHome } from '@/lib/home';
import { requirePerson } from '@/server/auth';
import { refuse, type Result } from '@/server/change';
import { asPerson } from '@/server/db';

/** Keeps the cards someone chose and their order. Null goes back to the order everyone starts with. */
export async function saveHome(x: unknown): Promise<Result> {
  const { id, profile } = await requirePerson();
  try {
    await asPerson(id, q => q('update app.profiles set home = $1 where user_id = $2', [x === null ? null : JSON.stringify(writeHome(readHome(x))), id]));
  } catch (e) {
    console.error('The home page was not saved', e instanceof Error ? e.message : e);
    return refuse(profile.lang, 'ماقدرناش نحفظ. جرّب تاني.', 'This could not be saved. Try again.');
  }
  revalidatePath('/overview');
  return { ok: true, id: '' };
}
