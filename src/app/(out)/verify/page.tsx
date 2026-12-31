import { redirect } from 'next/navigation';
import { VerifyForm } from '@/components/account-forms';
import { locale } from '@/server/locale';
import { titled } from '@/server/title';

export const generateMetadata = titled(['أكّد إيميلك', 'Confirm your email']);
export default async function Verify({ searchParams }: { searchParams: Promise<{ email?: string }> }) {
  const { lang, t } = await locale(), { email } = await searchParams;
  if (typeof email !== 'string' || !email) redirect('/sign-in');
  return <div className="in door"><h1>{t(['أكّد إيميلك', 'Confirm your email'])}</h1><p className="s">{t(['بعتنا كود على', 'We sent a code to'])} <span className="n">{email}</span>. {t(['لو عندك حساب بالإيميل ده، سجّل الدخول.', 'If you already have an account with this email, sign in instead.'])}</p><VerifyForm lang={lang} email={email} /></div>;
}
