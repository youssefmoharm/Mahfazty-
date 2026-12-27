import { Below, ForgotForm } from '@/components/account-forms';
import { locale } from '@/server/locale';
export default async function Forgot() {
  const { lang, t } = await locale();
  return <div className="in door"><h1>{t(['نسيت كلمة السر', 'Reset your password'])}</h1><p className="s">{t(['هنبعتلك كود على الإيميل.', 'We’ll email you a code.'])}</p><ForgotForm lang={lang} /><div className="s below"><Below href="/sign-in">{t(['ارجع لتسجيل الدخول', 'Back to sign-in'])}</Below></div></div>;
}
