import { redirect } from 'next/navigation';
import { ResetForm } from '@/components/account-forms';
import { locale } from '@/server/locale';
import { titled } from '@/server/title';

export const generateMetadata = titled(['كلمة سر جديدة', 'New password']);
export default async function Reset({ searchParams }: { searchParams: Promise<{ email?: string }> }) {
  const { lang, t } = await locale(), { email } = await searchParams;
  if (typeof email !== 'string' || !email) redirect('/forgot-password');
  return <div className="in door"><h1>{t(['كلمة سر جديدة', 'Choose a new password'])}</h1><p className="s">{t(['لو فيه حساب بالإيميل ده، وصله كود:', 'If an account uses this email, a code was sent to it:'])} <span className="n">{email}</span></p><ResetForm lang={lang} email={email} /></div>;
}
