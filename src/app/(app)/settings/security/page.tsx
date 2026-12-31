import Link from 'next/link';
import { encode } from 'uqr';
import { CodesOnce, ManageTwoStep, SetupForm, SignOutDevice } from '@/components/security';
import { cairoDay, dateText, momentText, tr } from '@/lib/i18n';
import { setupLink } from '@/lib/two-step';
import { requirePerson } from '@/server/auth';
import { devicesOf } from '@/server/devices';
import { canProtect, factorOf, startSetup } from '@/server/two-step';
import { titled } from '@/server/title';

export const generateMetadata = titled(['أمان الحساب', 'Account security']);

function Picture({ text, label }: { text: string; label: string }) {
  const { data, size } = encode(text, { border: 3 });
  return <svg className="qr" viewBox={`0 0 ${size} ${size}`} role="img" aria-label={label} shapeRendering="crispEdges"><path fill="#fff" d={`M0 0h${size}v${size}H0z`} /><path fill="#000" d={data.flatMap((row, y) => row.map((on, x) => (on ? `M${x} ${y}h1v1h-1z` : ''))).join('')} /></svg>;
}
export default async function Security({ searchParams }: { searchParams: Promise<{ setup?: string }> }) {
  const me = await requirePerson(), { lang } = me.profile, t = tr(lang), { setup } = await searchParams, [factor, devices] = await Promise.all([factorOf(me.id), devicesOf(me)]);
  const secret = !factor && setup && canProtect() ? await startSetup(me.id) : null, places = new Intl.DisplayNames(lang, { type: 'region' }), unknown = t(['جهاز مش معروف', 'Unknown device']);
  return <><Link className="back" href="/settings">{t(['الإعدادات', 'Settings'])}</Link><h1>{t(['أمان الحساب', 'Account security'])}</h1><p className="s mb">{t(['مين يقدر يدخل على ثروتك، ومنين.', 'Who can reach your wealth, and from where.'])}</p>
    <div className="cards">
      <section className="card"><h2>{t(['الدخول بخطوتين', 'Two-step login'])}</h2><CodesOnce lang={lang}>
        {factor ? <><p className="good">{t(['شغال', 'On'])}</p><p className="s mb">{t([`من ${dateText(cairoDay(factor.since), 'ar')}. فاضل معاك ${factor.left} من أكواد الطوارئ.`, `Since ${dateText(cairoDay(factor.since), 'en')}. You have ${factor.left} recovery codes left.`])}</p>{factor.left < 3 ? <div className="note warn mb"><span>{t(['أكواد الطوارئ قربت تخلص. اعمل أكواد جديدة.', 'You are running out of recovery codes. Make new ones.'])}</span></div> : null}<ManageTwoStep lang={lang} /></>
          : secret ? <ol className="todo">
            <li><b>{t(['نزّل تطبيق أكواد على موبايلك', 'Get an authenticator app on your phone'])}</b><span className="s">{t(['زي Google Authenticator أو Microsoft Authenticator، وهما مجانًا.', 'Such as Google Authenticator or Microsoft Authenticator. Both are free.'])}</span></li>
            <li><b>{t(['صوّر المربع ده من التطبيق', 'Scan this square with the app'])}</b><Picture text={setupLink(secret, me.email)} label={t(['مربع الإعداد لتطبيق الأكواد', 'Setup code for the authenticator app'])} /><span className="s">{t(['أنت على الموبايل نفسه؟', 'On that phone right now?'])} <a className="link" href={setupLink(secret, me.email)}>{t(['افتحه في التطبيق', 'Open it in the app'])}</a>{t(['، أو اكتب المفتاح ده فيه:', ', or type this key into it:'])}</span><code className="secret" dir="ltr">{secret.match(/.{1,4}/g)!.join(' ')}</code></li>
            <li><b>{t(['اكتب الكود اللي ظهر', 'Enter the code it shows'])}</b><SetupForm lang={lang} /></li></ol>
          : <><p>{t(['بعد كلمة السر، هنطلب كود من موبايلك. فلو حد عرف كلمة السر، مش هيقدر يدخل.', 'After your password, we ask for a code from your phone. Someone who learns your password still can’t get in.'])}</p>{canProtect() ? <div className="act gap"><Link className="btn p" href="/settings/security?setup=1" prefetch={false}>{t(['شغّله', 'Set it up'])}</Link></div> : <p className="s gap">{t(['مش متاح على النسخة دي.', 'Not available on this copy of the app.'])}</p>}</>}</CodesOnce></section>
      <section className="card"><h2>{t(['الأجهزة اللي داخلة بحسابك', 'Signed-in devices'])}</h2>
        {!devices ? <p className="s">{t(['ماقدرناش نجيب القايمة دلوقتي. جرّب تاني بعد شوية.', 'The list is not available right now. Try again shortly.'])}</p> : <>
          {devices.map(d => <div className="alert" key={d.id}><div><b className="plainb">{d.name || unknown}</b><span className="s" style={{ display: 'block' }}>{d.here ? t(['الجهاز ده', 'This device']) : <>{t(['آخر استخدام: ', 'Last used: '])}<bdi>{momentText(d.seen, lang)}</bdi></>}{d.country ? `${t(['، ', ', '])}${places.of(d.country)}` : ''}</span></div>{d.here ? null : <SignOutDevice lang={lang} which={d.id} name={d.name || unknown} />}</div>)}
          {devices.length > 2 ? <div className="act gap"><SignOutDevice lang={lang} which="others" name="" /></div> : null}
          <p className="s gap">{t(['جهاز مش عارفه؟ سجّل خروجه وغيّر كلمة السر من الإعدادات. بنحفظ نوع الجهاز والبلد وآخر استخدام بس.', 'See one you don’t know? Sign it out and change your password in Settings. We keep only the kind of device, the country and when it was last used.'])}</p></>}</section>
    </div></>;
}
