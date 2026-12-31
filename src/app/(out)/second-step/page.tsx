import { redirect } from 'next/navigation';
import { leave } from '@/app/actions/security';
import { SecondStepForm } from '@/components/security';
import { waitingAccount } from '@/server/auth';
import { locale } from '@/server/locale';
import { titled } from '@/server/title';

export const generateMetadata = titled(['الدخول بخطوتين', 'Two-step login']);
export default async function SecondStep() {
  if (!(await waitingAccount())) redirect('/overview');
  const { lang, t } = await locale();
  return <div className="in door"><h1>{t(['الخطوة التانية', 'One more step'])}</h1><p className="s">{t(['افتح تطبيق الأكواد على موبايلك، واكتب الـ6 أرقام اللي ظاهرين لمحفظتى.', 'Open the authenticator app on your phone and enter the 6 digits shown for Mahfazty.'])}</p><SecondStepForm lang={lang} />
    <form action={leave} className="below"><button className="plain">{t(['ادخل بحساب تاني', 'Use another account'])}</button></form></div>;
}
