import Link from 'next/link';
import { Demo } from '@/components/demo';
import { demoMarket } from '@/lib/demo';
import { today as cairo } from '@/lib/i18n';
import { locale } from '@/server/locale';
import { publicPrices } from '@/server/public-prices';
import { titled } from '@/server/title';

export const generateMetadata = titled(['جرّب محفظتى', 'Try Mahfazty'], ['محفظة تجريبية بأرقام مش حقيقية، من غير حساب.', 'An example portfolio with made-up figures. No account needed.']);
export default async function DemoPage() {
  const { lang, t } = await locale(), today = cairo(), real = await publicPrices();
  return <section className="in trial"><Link className="back" href="/">{t(['الصفحة الرئيسية', 'Home'])}</Link><h1>{t(['جرّب محفظتى من غير حساب', 'Try Mahfazty without an account'])}</h1>
    <div className="note"><span>{t(['دي محفظة تجريبية بأصول مش حقيقية. اللي بتعمله هنا مش بيتبعت ولا بيتحفظ، وبيختفي لما تقفل الصفحة.', 'This is a made-up portfolio. What you do here is not sent or stored, and it is gone when you close the page.'])} {real ? t(['أسعار الدهب والعملات حقيقية، من نفس المصادر اللي في التطبيق.', 'Gold and currency prices are real, from the same sources as the app.']) : t(['أسعار السوق هنا للمثال بس.', 'Market prices here are examples only.'])}</span></div>
    <Demo key={lang} market={real ?? demoMarket(today, lang)} today={today} lang={lang} /></section>;
}
