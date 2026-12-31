import { locale } from '@/server/locale';
import { CONTACT } from '@/server/site';
import { titled } from '@/server/title';

export const generateMetadata = titled(['مع السلامة', 'Goodbye']);
export default async function Goodbye({ searchParams }: { searchParams: Promise<{ account?: string }> }) {
  const { t } = await locale(), { account } = await searchParams;
  return <div className="in door"><h1>{t(['بياناتك اتمسحت', 'Your records are deleted'])}</h1><p className="gap">{account === 'kept' ? t(['كل السجلات المالية اتمسحت، بس ماقدرناش نمسح إيميل الدخول نفسه. كلّمنا ونمسحه.', 'Every financial record is gone, but we could not delete the sign-in email itself. Contact us and we will remove it.']) : t(['السجلات المالية وحساب الدخول اتمسحوا.', 'Your financial records and your sign-in account are gone.'])}</p>{account === 'kept' && CONTACT ? <p className="mt"><a href={`mailto:${CONTACT}`} style={{ textDecoration: 'underline' }}><bdi>{CONTACT}</bdi></a></p> : null}</div>;
}
