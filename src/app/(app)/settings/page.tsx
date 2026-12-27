import type { Metadata } from 'next';
import { setLook, signOut } from '@/app/actions/account';
import { DeleteForm, PasswordForm, SettingsForm } from '@/components/account-forms';
import { ClearAssets } from '@/components/buttons';
import { cairoDay, dateText, tr, type Pair } from '@/lib/i18n';
import { openBook } from '@/server/book';

export const metadata: Metadata = { title: 'الإعدادات' };
const THEMES: [string, Pair][] = [['dark', ['داكن', 'Dark']], ['light', ['فاتح', 'Light']], ['system', ['زي الجهاز', 'Same as device']]];

export default async function Settings() {
  const { person: { email, profile: p }, portfolio, snapshots } = await openBook(), t = tr(p.lang);
  return <><h1 className="mb">{t(['الإعدادات', 'Settings'])}</h1><div className="cards">
    <section className="card"><h2>{t(['العرض', 'Display'])}</h2><SettingsForm lang={p.lang} name={p.name} base={p.base} hide={p.hide} />
      <form action={setLook} className="gap"><fieldset><legend>{t(['المظهر', 'Theme'])}</legend><div className="pick">{THEMES.map(([k, n]) => <button key={k} name="theme" value={k} aria-pressed={p.theme === k}>{t(n)}</button>)}</div></fieldset></form></section>
    <section className="card"><h2>{t(['الحساب', 'Account'])}</h2><p className="s mb">{t(['داخل بإيميل', 'Signed in as'])} <span className="n">{email}</span></p><PasswordForm lang={p.lang} /><form action={signOut} className="gap"><button className="btn">{t(['تسجيل الخروج', 'Sign out'])}</button></form></section>
    <section className="card wide"><h2>{t(['بياناتك', 'Your records'])}</h2><p className="s">{t(['نسخة كاملة من كل اللي سجلته: الأصول والمعاملات وتعديلاتها والسجل اليومي، في ملف JSON.', 'A full copy of what you recorded: assets, transactions and their edits, and daily records, as a JSON file.'])}</p><div className="act" style={{ margin: '12px 0' }}><a className="btn" href="/api/export" download>{t(['نزّل نسخة', 'Download a copy'])}</a></div>
      <details className="more"><summary>{t(['اللي وافقت عليه', 'What you agreed to'])}</summary><p style={{ paddingBottom: 14 }}>{p.consentText} <span className="s">({dateText(cairoDay(new Date(p.consentAt)), p.lang)})</span></p></details>{portfolio.assets.length ? <ClearAssets lang={p.lang} assets={portfolio.assets.length} transactions={portfolio.transactions.filter(x => !x.liabilityId).length} days={snapshots.length} debts={portfolio.liabilities.length} /> : null}<DeleteForm lang={p.lang} /></section>
  </div></>;
}
