import { Below, SignUpForm } from '@/components/account-forms';
import { locale } from '@/server/locale';
import { titled } from '@/server/title';

export const generateMetadata = titled(['حساب جديد', 'Create an account']);
export default async function SignUp() {
  const { lang, t } = await locale();
  return <div className="in door"><h1>{t(['حساب جديد', 'Create an account'])}</h1><p className="s">{t(['إيميل وكلمة سر، والباقي بعدين.', 'An email and a password. The rest can wait.'])}</p><SignUpForm lang={lang} /><div className="s below"><Below href="/sign-in" lead={t(['عندك حساب؟', 'Have an account?'])}>{t(['سجّل الدخول', 'Sign in'])}</Below><Below href="/privacy">{t(['بنعمل إيه ببياناتك؟', 'What happens to your records?'])}</Below></div></div>;
}
