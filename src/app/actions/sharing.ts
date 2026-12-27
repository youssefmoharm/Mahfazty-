'use server';
import { isId, type Errors } from '@/lib/entry';
import { SHARE_CONSENT } from '@/lib/family';
import { tr } from '@/lib/i18n';
import { requirePerson } from '@/server/auth';
import { change, clean, refuse, type Result } from '@/server/change';
import { asGuest } from '@/server/db';

export async function saveShare(raw: unknown, id: string, picked: unknown): Promise<Result> {
  const v = clean(raw), list = Array.isArray(picked) ? picked.filter(isId) : [], me = await requirePerson();
  return change(async ({ q, userId, lang, portfolio }) => {
    const t = tr(lang), errors: Errors = {}, email = (v.email ?? '').trim().toLowerCase(), owner = (v.owner ?? '').trim(), assets = portfolio.assets.filter(a => list.includes(a.id)).map(a => a.id).slice(0, 200);
    if (!isId(id)) return refuse(lang, 'حدّث الصفحة وجرّب تاني.', 'Reload the page and try again.');
    if (!owner || owner.length > 60) errors.owner = t(['اكتب الاسم اللي هيظهر، لحد 60 حرف.', 'Enter the name they will see, in up to 60 characters.']);
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email) || email.length > 200) errors.email = t(['راجع الإيميل.', 'Check the email address.']);
    else if (email === me.email.toLowerCase()) errors.email = t(['ده إيميلك أنت.', 'That is your own email.']);
    if (!assets.length) errors.form = t(['اختار أصل واحد على الأقل.', 'Choose at least one asset.']);
    else if (v.agree !== 'yes') errors.form = t(['لازم توافق على المشاركة الأول.', 'You need to agree before sharing.']);
    if (Object.keys(errors).length) return { ok: false, errors };
    if ((await q('select 1 from app.shares where email = $1', [email])).rowCount) return { ok: false, errors: { email: t(['أنت مشارك مع الإيميل ده فعلًا. وقّف المشاركة الأول لو عايز تغيّرها.', 'You already share with this email. Stop that first to change it.']) } };
    if (Number((await q('select count(*) as n from app.shares')).rows[0]!.n) >= 10) return refuse(lang, 'وصلت لـ10 أشخاص، وده الحد الأقصى.', 'You already share with 10 people, which is the limit.');
    await q('insert into app.shares (id, user_id, owner_name, email, assets, agreed_text) values ($1, $2, $3, $4, $5, $6)', [id, userId, owner, email, assets, t(SHARE_CONSENT)]);
    return { ok: true, id };
  });
}
export async function stopShare(id: string): Promise<Result> {
  return change(async ({ q, lang }) => (isId(id) && (await q('delete from app.shares where id = $1', [id])).rowCount ? { ok: true, id } : refuse(lang, 'المشاركة دي وقفت فعلًا.', 'That share has already ended.')));
}
async function answer(id: string, what: 'accept_share' | 'leave_share'): Promise<Result> {
  const me = await requirePerson(), lang = me.profile.lang;
  const done = isId(id) && (await asGuest(me, q => q<{ ok: boolean }>(`select app.${what}($1) as ok`, [id]))).rows[0]!.ok;
  return done ? { ok: true, id } : refuse(lang, 'الدعوة دي مابقتش موجودة.', 'That invitation is no longer there.');
}
export const acceptShare = async (id: string) => answer(id, 'accept_share');
export const leaveShare = async (id: string) => answer(id, 'leave_share');
