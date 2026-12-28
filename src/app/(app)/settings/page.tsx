import type { Metadata } from 'next';
import Link from 'next/link';
import { setLook, signOut } from '@/app/actions/account';
import { DeleteForm, PasswordForm, SettingsForm } from '@/components/account-forms';
import { ClearAssets } from '@/components/buttons';
import { cairoDay, dateText, momentText, tr, type Pair } from '@/lib/i18n';
import { openBook } from '@/server/book';
import { asPerson } from '@/server/db';
import { isOwner } from '@/server/feedback';

export const metadata: Metadata = { title: 'الإعدادات' };
const THEMES: [string, Pair][] = [['dark', ['داكن', 'Dark']], ['light', ['فاتح', 'Light']], ['system', ['زي الجهاز', 'Same as device']]];

export default async function Settings() {
  const { person: { id, email, profile: p }, portfolio, snapshots } = await openBook(), t = tr(p.lang);
  const { taken, restored } = (await asPerson(id, q => q<{ taken: Date | null; restored: Date | null }>('select max(taken_at) as taken, max(restored_at) as restored from app.backups'))).rows[0]!;
  const late = taken !== null && Date.now() - taken.getTime() > 15 * 36e5;
  return <><h1 className="mb">{t(['الإعدادات', 'Settings'])}</h1><div className="cards">
    <div className="stack"><section className="card"><h2>{t(['العرض', 'Display'])}</h2><SettingsForm lang={p.lang} name={p.name} base={p.base} hide={p.hide} />
      <form action={setLook} className="gap"><fieldset><legend>{t(['المظهر', 'Theme'])}</legend><div className="pick">{THEMES.map(([k, n]) => <button key={k} name="theme" value={k} aria-pressed={p.theme === k}>{t(n)}</button>)}</div></fieldset></form>
      <form action={setLook} className="gap"><fieldset><legend>{t(['اللغة', 'Language'])}</legend><div className="pick">{([['ar', 'العربية'], ['en', 'English']] as const).map(([k, n]) => <button key={k} name="lang" value={k} lang={k} aria-pressed={p.lang === k}>{n}</button>)}</div></fieldset></form></section>
    <section className="card"><h2>{t(['الحساب', 'Account'])}</h2><p className="s mb">{t(['داخل بإيميل', 'Signed in as'])} <span className="n">{email}</span></p><div className="note mb"><span>{t(['الدخول بخطوتين والأجهزة اللي داخلة بحسابك: ', 'Two-step login and signed-in devices: '])}<Link className="link" href="/settings/security">{t(['أمان الحساب', 'Account security'])}</Link></span></div>{isOwner(email) ? <div className="note mb"><span><Link className="link" href="/feedback">{t(['بلاغات المستخدمين', 'Reports from users'])}</Link>{t(['، و', ', and '])}<Link className="link" href="/insights">{t(['استخدام التطبيق', 'app usage'])}</Link></span></div> : null}<PasswordForm lang={p.lang} /><form action={signOut} className="gap"><button className="btn">{t(['تسجيل الخروج', 'Sign out'])}</button></form></section></div>
    <section className="card"><h2>{t(['بياناتك', 'Your records'])}</h2><p className="s">{t(['نسخة كاملة من كل اللي سجلته: الأصول والمعاملات وتعديلاتها والسجل اليومي، في ملف JSON. الصور بتنزّلها من صفحة كل أصل.', 'A full copy of what you recorded: assets, transactions and their edits, and daily records, as a JSON file. Photos are downloaded from each asset’s page.'])}</p><div className="act" style={{ margin: '12px 0' }}><a className="btn" href="/api/export" download>{t(['نزّل نسخة', 'Download a copy'])}</a></div>
      <h3>{t(['النسخ الاحتياطي التلقائي', 'Automatic backups'])}</h3><p className="s">{taken ? <>{t(['آخر نسخة: ', 'Last backup: '])}<bdi>{momentText(taken, p.lang)}</bdi>. </> : t(['أول نسخة لسه ما اتاخدتش. ', 'The first backup has not been taken yet. '])}{t(['بناخد نسخة مشفّرة من كل البيانات كل 6 ساعات، في مكان خاص بعيد عن قاعدة البيانات، وبتتمسح لوحدها بعد 60 يوم. صور الفواتير ليها نسخة مشفّرة لوحدها في نفس المكان.', 'An encrypted copy of all records is taken every 6 hours, kept in private storage away from the database, and deletes itself after 60 days. Each invoice photo has its own encrypted copy there.'])}{restored ? <> {t(['آخر مرة جربنا نرجّع نسخة كاملة ونجحت: ', 'Last successful test of restoring a full copy: '])}<bdi>{momentText(restored, p.lang)}</bdi>.</> : null}</p>
      {late ? <div className="note warn mb"><span>{t(['آخر نسخة احتياطية متأخرة عن ميعادها. بياناتك موجودة، بس نزّل نسخة عندك للاحتياط.', 'The last backup is overdue. Your records are safe in the app, but download a copy to be sure.'])}</span></div> : null}
      <h3 className="gap">{t(['إحصاء الاستخدام', 'Usage counts'])}</h3><p className="s mb">{t(['بنعدّ كل صفحة اتفتحت كام مرة وعلى كام جهاز، عشان نعرف نحسّن إيه. العدد مش مربوط بيك، ومفيهوش مبالغ ولا أسماء. ولو متصفحك طالب «عدم التتبع» مش بنعدّك.', 'We count how often each page is opened and on how many devices, to know what to improve. The count is not linked to you and holds no amounts or names. If your browser asks not to be tracked, you are not counted.'])}</p>
      <details className="more"><summary>{t(['اللي وافقت عليه', 'What you agreed to'])}</summary><p style={{ paddingBottom: 14 }}>{p.consentText} <span className="s">({dateText(cairoDay(new Date(p.consentAt)), p.lang)})</span></p></details>{portfolio.assets.length ? <div className="act" style={{ padding: '6px 0 14px' }}><ClearAssets lang={p.lang} assets={portfolio.assets.length} transactions={portfolio.transactions.filter(x => !x.liabilityId).length} days={snapshots.length} debts={portfolio.liabilities.length} /></div> : null}<DeleteForm lang={p.lang} /></section>
  </div></>;
}
