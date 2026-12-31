import Link from 'next/link';
import { setLook, signOut } from '@/app/actions/account';
import { DeleteForm, PasswordForm, SettingsForm } from '@/components/account-forms';
import { ClearAssets } from '@/components/buttons';
import { Icon, type IconName } from '@/components/icons';
import { cairoDay, dateText, momentText, tr, type Pair } from '@/lib/i18n';
import { openBook } from '@/server/book';
import { asPerson } from '@/server/db';
import { lastBackup } from '@/server/store/backups';
import { locale } from '@/server/locale';
import { isOwner } from '@/server/feedback';
import { titled } from '@/server/title';

export const generateMetadata = titled(['الإعدادات', 'Settings']);
const THEMES: [string, Pair][] = [['dark', ['داكن', 'Dark']], ['light', ['فاتح', 'Light']], ['system', ['زي الجهاز', 'Same as device']]];

export default async function Settings() {
  const { person: { id, email, profile: p }, portfolio, snapshots } = await openBook(), { comfort } = await locale(), t = tr(p.lang);
  const { taken, restored } = await asPerson(id, lastBackup);
  const late = taken !== null && Date.now() - taken.getTime() > 15 * 36e5;
  const go = (href: string, icon: IconName, name: Pair, text: Pair) => <Link className="line" href={href}><span className="tile"><Icon n={icon} size={20} /></span><span><b>{t(name)}</b><span className="s">{t(text)}</span></span><Icon n="chevron" size={18} /></Link>;
  return <><h1 className="mb">{t(['الإعدادات', 'Settings'])}</h1><div className="cards">
    <div className="stack"><section className="card"><h2>{t(['العرض', 'Display'])}</h2><SettingsForm lang={p.lang} name={p.name} base={p.base} hide={p.hide} />
      <form action={setLook} className="gap"><fieldset><legend>{t(['المظهر', 'Theme'])}</legend><div className="pick">{THEMES.map(([k, n]) => <button key={k} name="theme" value={k} aria-pressed={p.theme === k}>{t(n)}</button>)}</div></fieldset></form>
      <form action={setLook} className="gap"><fieldset><legend>{t(['اللغة', 'Language'])}</legend><div className="pick">{([['ar', 'العربية'], ['en', 'English']] as const).map(([k, n]) => <button key={k} name="lang" value={k} lang={k} aria-pressed={p.lang === k}>{n}</button>)}</div></fieldset></form></section>
    <section className="card"><h2>{t(['الراحة', 'Comfort'])}</h2><form action={setLook}><div className="set"><div><b id="comfort" className="lab">{t(['الوضع المريح', 'Comfort mode'])}</b><p className="s">{t(['خط أكبر، وحاجات أقل في كل صفحة. مناسب للوالدين، وبيتحفظ على الجهاز ده بس.', 'Larger text and fewer things on each page. Good for parents, and kept on this device only.'])}</p></div><button className="switch" role="switch" aria-checked={comfort} aria-labelledby="comfort" name="comfort" value={comfort ? 'off' : 'on'}><i /></button></div></form></section>
    {isOwner(email) ? <section className="card list"><h2>{t(['إدارة التطبيق', 'Running the app'])}</h2>{go('/feedback', 'feedback', ['بلاغات المستخدمين', 'Reports from users'], ['المشاكل والاقتراحات اللي وصلت', 'Problems and ideas people sent'])}{go('/insights', 'analytics', ['استخدام التطبيق', 'App usage'], ['أنهي صفحات بتتفتح أكتر', 'Which pages are opened most'])}</section> : null}</div>
    <div className="stack"><section className="card list"><h2>{t(['الحساب', 'Account'])}</h2><p className="s"><span className="n">{email}</span></p>
      {go('/settings/security', 'key', ['أمان الحساب', 'Account security'], ['الدخول بخطوتين، والأجهزة اللي داخلة بحسابك', 'Two-step login, and your signed-in devices'])}
      <details className="more"><summary>{t(['كلمة السر', 'Password'])}</summary><PasswordForm lang={p.lang} /></details>
      <form action={signOut} className="foothold"><button className="btn">{t(['تسجيل الخروج', 'Sign out'])}</button></form></section>
    <section className="card list"><h2>{t(['بياناتك', 'Your records'])}</h2>
      {late ? <div className="note warn mb"><span>{t(['آخر نسخة احتياطية متأخرة عن ميعادها. بياناتك موجودة، بس نزّل نسخة عندك للاحتياط.', 'The last backup is overdue. Your records are safe in the app, but download a copy to be sure.'])}</span></div> : null}
      <a className="line" href="/api/export" download><span className="tile"><Icon n="import" size={20} /></span><span><b>{t(['نزّل نسخة', 'Download a copy'])}</b><span className="s">{t(['كل اللي سجلته في ملف JSON، من غير الصور', 'Everything you recorded as a JSON file, without photos'])}</span></span></a>
      <details className="more"><summary>{t(['النسخ الاحتياطي التلقائي', 'Automatic backups'])}</summary><p className="s">{taken ? <>{t(['آخر نسخة: ', 'Last backup: '])}<bdi>{momentText(taken, p.lang)}</bdi>. </> : t(['أول نسخة لسه ما اتاخدتش. ', 'The first backup has not been taken yet. '])}{t(['بناخد نسخة مشفّرة من كل البيانات كل 6 ساعات، في مكان خاص بعيد عن قاعدة البيانات، وبتتمسح لوحدها بعد 60 يوم. صور الفواتير ليها نسخة مشفّرة لوحدها في نفس المكان.', 'An encrypted copy of all records is taken every 6 hours, kept in private storage away from the database, and deletes itself after 60 days. Each invoice photo has its own encrypted copy there.'])}{restored ? <> {t(['آخر مرة جربنا نرجّع نسخة كاملة ونجحت: ', 'Last successful test of restoring a full copy: '])}<bdi>{momentText(restored, p.lang)}</bdi>.</> : null}</p></details>
      <details className="more"><summary>{t(['إحصاء الاستخدام', 'Usage counts'])}</summary><p className="s">{t(['بنعدّ كل صفحة اتفتحت كام مرة وعلى كام جهاز، عشان نعرف نحسّن إيه. العدد مش مربوط بيك، ومفيهوش مبالغ ولا أسماء. ولو متصفحك طالب «عدم التتبع» مش بنعدّك.', 'We count how often each page is opened and on how many devices, to know what to improve. The count is not linked to you and holds no amounts or names. If your browser asks not to be tracked, you are not counted.'])}</p></details>
      {go('/privacy', 'key', ['الخصوصية', 'Privacy'], ['بنحفظ إيه، وفين، ومين يقدر يشوفه', 'What we keep, where, and who can see it'])}
      <details className="more"><summary>{t(['اللي وافقت عليه', 'What you agreed to'])}</summary><p className="s">{p.consentText} ({dateText(cairoDay(new Date(p.consentAt)), p.lang)})</p></details></section>
    <section className="card list danger"><h2>{t(['المسح', 'Deleting'])}</h2>{portfolio.assets.length ? <div className="act"><ClearAssets lang={p.lang} assets={portfolio.assets.length} transactions={portfolio.transactions.filter(x => !x.liabilityId).length} days={snapshots.length} debts={portfolio.liabilities.length} /></div> : null}<DeleteForm lang={p.lang} /></section></div>
  </div></>;
}
