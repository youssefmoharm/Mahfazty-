import Link from 'next/link';
import { redirect } from 'next/navigation';
import { ShareForm } from '@/components/sharing';
import { openBook } from '@/server/book';
import { titled } from '@/server/title';

export const generateMetadata = titled(['ادعي حد يشوف أصولك', 'Invite someone']);
export default async function NewShare() {
  const { person, totals, view, today, f } = await openBook(), { t } = f, held = totals.holdings.filter(h => h.position.quantity.gt(0));
  if (!held.length) redirect('/sharing');
  return <><Link className="back" href="/sharing">{t(['عرض العيلة', 'Family view'])}</Link><h1 className="mb">{t(['ادعي حد يشوف أصولك', 'Invite someone'])}</h1><p className="s mb">{t(['محتاج يعمل حساب بنفس الإيميل ده عشان يشوفها. أي أصل جديد تضيفه بعد كده مش هيظهر له.', 'They need an account with this same email to see them. Assets you add later are not shared.'])}</p>
    <ShareForm lang={view.lang} today={today} name={person.profile.name} assets={held.map(h => ({ id: h.asset.id, name: h.asset.name, value: h.value ? f.whole(h.value) : '—' }))} /></>;
}
