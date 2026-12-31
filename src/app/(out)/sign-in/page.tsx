import { Below, SignInForm } from '@/components/account-forms';
import { locale } from '@/server/locale';
import { titled } from '@/server/title';

export const generateMetadata = titled(['دخول', 'Sign in']);
export default async function SignIn({ searchParams }: { searchParams: Promise<{ reset?: string }> }) {
  const { lang, t } = await locale(), { reset } = await searchParams;
  return <div className="in door"><h1>{t(['تسجيل الدخول', 'Sign in'])}</h1><p className="s">{t(['أهلًا بيك تاني.', 'Welcome back.'])}</p>{reset ? <p className="good" role="status">{t(['كلمة السر اتغيرت. ادخل بيها.', 'Your password was changed. Sign in with it.'])}</p> : null}<SignInForm lang={lang} /><div className="s below"><Below href="/forgot-password">{t(['نسيت كلمة السر؟', 'Forgot your password?'])}</Below><Below href="/sign-up" lead={t(['معندكش حساب؟', 'No account?'])}>{t(['اعمل حساب', 'Create one'])}</Below></div></div>;
}
