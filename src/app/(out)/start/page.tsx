import { redirect } from 'next/navigation';
import { BeginForm } from '@/components/account-forms';
import { profileOf, requireAccount } from '@/server/auth';
import { locale } from '@/server/locale';
import { titled } from '@/server/title';

export const generateMetadata = titled(['نبدأ بيك', 'About you']);
export default async function Start() {
  const account = await requireAccount(), { lang, t } = await locale();
  if (await profileOf(account.id)) redirect('/overview');
  return <div className="in door"><h1>{t(['نبدأ بيك', 'About you'])}</h1><p className="s">{t(['تقدر تغيّر أي حاجة بعدين من الإعدادات.', 'You can change any of this later in settings.'])}</p><BeginForm lang={lang} /></div>;
}
