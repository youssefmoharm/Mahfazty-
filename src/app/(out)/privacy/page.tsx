import Link from 'next/link';
import { dateText, tr } from '@/lib/i18n';
import { PRIVACY, PRIVACY_DATE } from '@/lib/privacy';
import { locale } from '@/server/locale';
import { CONTACT } from '@/server/site';
import { titled } from '@/server/title';

export const generateMetadata = titled(['الخصوصية', 'Privacy'], ['إيه اللي محفظتى بتحفظه عنك، وفين، ومين يقدر يشوفه.', 'What Mahfazty keeps about you, where, and who can see it.']);
export default async function Privacy() {
  const { lang } = await locale(), t = tr(lang);
  return <article className="in privacy"><Link className="back" href="/">{t(['الصفحة الرئيسية', 'Home'])}</Link><h1>{t(['الخصوصية', 'Privacy'])}</h1><p className="s">{t(['آخر تعديل: ', 'Last changed: '])}{dateText(PRIVACY_DATE, lang)}</p>
    {PRIVACY.map(({ title, lines }) => <section key={title[1]}><h2>{t(title)}</h2><ul>{lines.map(l => <li key={l[1]}>{t(l)}</li>)}</ul></section>)}
    {CONTACT ? <section><h2>{t(['تكلّمنا إزاي', 'How to reach us'])}</h2><p>{t(['لأي سؤال أو طلب عن بياناتك: ', 'For any question or request about your records: '])}<a href={`mailto:${CONTACT}`}><bdi>{CONTACT}</bdi></a></p></section> : null}</article>;
}
