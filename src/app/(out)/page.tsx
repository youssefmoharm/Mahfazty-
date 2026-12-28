import Link from 'next/link';
import { Chart, type Point } from '@/components/chart';
import { Icon, type IconName } from '@/components/icons';
import { Dot } from '@/components/ui';
import { CATEGORY, type Pair } from '@/lib/i18n';
import type { Category } from '@/lib/types';
import { invited } from '@/server/auth';
import { locale } from '@/server/locale';

// An example portfolio, labelled as one wherever it appears.
const EXAMPLE: [Category, number][] = [['real_estate', 2400000], ['gold', 1035000], ['stocks', 620000], ['funds', 480000], ['cash', 480000], ['silver', 85000]];
const LINE = [3420000, 3455000, 3510000, 3490000, 3580000, 3720000, 3765000, 3840000, 3905000, 4010000, 4180000, 4350000];
const READY: [IconName, Pair, Pair][] = [
  ['assets', ['كل اللي تملكه', 'Everything you own'], ['دهب وفضة ونقد وأسهم وصناديق وعقارات وعربية، ناقص اللي عليك.', 'Gold, silver, cash, shares, funds, property and your car, minus what you owe.']],
  ['markets', ['أسعار لوحدها', 'Prices by themselves'], ['سعر الدهب والعملات من مصادر معروفة، بتاريخها.', 'Gold and currency prices from named sources, with their dates.']],
  ['analytics', ['كل رقم مشروح', 'Every figure explained'], ['دوس على الرقم تشوف اتحسب إزاي، وملخص كل أسبوع يقولك إيه اتغير وليه.', 'Tap a figure to see how it was worked out. A weekly summary says what changed, and why.']],
  ['target', ['خطط وأهداف', 'Plans and goals'], ['فرح ومدارس ورمضان وزكاة، وكاش ولا قسط.', 'Weddings, school, Ramadan and zakat, and cash or installments.']],
  ['chat', ['مساعد من أرقامك', 'An assistant that knows your figures'], ['بيجاوب من سجلاتك أنت، ولو وافقت تشغّله بس.', 'It answers from your own records, only if you agree to turn it on.']],
  ['key', ['بياناتك بتاعتك', 'Your records are yours'], ['دخول بخطوتين، ونسخة منها أو مسحها في أي وقت.', 'Two-step login, and a copy or their deletion at any time.']],
];
const NOT_YET: Pair[] = [['ربط مباشر بالبنوك أو شركات التداول', 'Direct links to banks or brokers'], ['أسعار البورصة المصرية تلقائي، فبتكتبها بنفسك', 'Automatic Egyptian share prices, so you enter those'], ['تطبيق على المتاجر', 'An app in the stores']];
const QUESTIONS: [Pair, Pair][] = [
  [['مين يقدر يشوف بياناتي؟', 'Who can see my records?'], ['جوّه التطبيق، أنت، واللي تختار تشاركه من عيلتك. كل حساب معزول عن التاني في قاعدة البيانات نفسها، والبيانات محفوظة على خوادم في ألمانيا. اللي بيشغّلوا محفظتى يقدروا يوصلوا لقاعدة البيانات للصيانة. ولو وافقت تشغّل المساعد أو الإدخال بالصوت، اللي بيحتاجوه بس بيتبعت لشركة Groq في أمريكا. ولو وصّلت بوت تليجرام، كلامك معاه وردوده بيعدوا على تليجرام.', 'Inside the app, you, and any family member you choose to share with. Accounts are kept apart by the database itself, and records are stored on servers in Germany. The people who run Mahfazty can reach the database for maintenance. If you agree to turn on the assistant or voice entry, only what they need is sent to Groq in the United States. If you connect the Telegram bot, what you write to it and its replies pass through Telegram.']],
  [['محفظتى بتدخل على حسابي في البنك؟', 'Does Mahfazty access my bank account?'], ['لأ. أنت اللي بتكتب أرصدتك، ومش بنطلب أي بيانات دخول لبنك أو شركة تداول.', 'No. You enter your balances yourself, and we never ask for bank or broker sign-in details.']],
  [['هتقولي أشتري إيه؟', 'Will it tell me what to buy?'], ['لأ. محفظتى بتوريك وضعك وبس، ومش بتقدم نصيحة استثمار.', 'No. Mahfazty shows where you stand. It does not give investment advice.']],
];
const STEPS: [Pair, Pair][] = [
  [['سجّل اللي عندك', 'Record what you have'], ['دهب أو فلوس أو شقة. أول أصل بياخد أقل من دقيقة، ومع كل سؤال سببه.', 'Gold, money or a home. The first asset takes under a minute, and each question says why it is asked.']],
  [['الأسعار بتتحدّث', 'Prices update'], ['الدهب والعملات لوحدهم، من مصادر مكتوبة قدامك. الأسهم والصناديق والعقار بتكتب سعرهم.', 'Gold and currencies by themselves, from sources you can see. You enter prices for shares, funds and property.']],
  [['افهم اللي حصل', 'See what happened'], ['صافي ثروتك كل يوم، وملخص كل أسبوع يقولك إيه اللي زاد وإيه اللي قل وليه.', 'Your net worth each day, and a weekly summary of what went up, what went down, and why.']],
];
const n = (x: number) => x.toLocaleString('en-US');

export default async function Landing() {
  const { lang, t } = await locale(), assets = EXAMPLE.reduce((s, [, v]) => s + v, 0), debts = 750000, unit = t(['ج.م', 'EGP']);
  const points = LINE.map((value, i): Point => ({ date: `2026-${String(i + 1).padStart(2, '0')}-01`, value, label: `${n(value)} ${unit}` }));
  const enter = <div className="act"><Link className="btn p" href="/demo">{t(['جرّبها من غير حساب', 'Try it without an account'])}</Link><Link className="btn" href="/sign-up">{t(['اعمل حساب', 'Create an account'])}</Link></div>;
  const tag = <span className="s">{t(['مثال بأرقام تجريبية', 'Example with made-up figures'])}</span>;
  return <>
    <section className="in lead"><div><h1>{t(['كل اللي تملكه.', 'Everything You Own.'])} <b>{t(['في صورة واحدة واضحة.', 'One Clear Picture.'])}</b></h1><p className="sub">{t(['دهب، عقارات، أسهم، صناديق ونقد، ناقص اللي عليك. ومع كل رقم، جه منين.', 'Gold, property, shares, funds and cash, minus what you owe. With every number, where it came from.'])}</p>{enter}<p className="s">{invited('') ? t(['نسخة أولى، ومجانية.', 'A first release, and free.']) : t(['نسخة أولى في تجربة خاصة: الحسابات للمدعوين بس دلوقتي، والتجربة مفتوحة للكل.', 'A first release, in a private test: accounts are by invitation for now, and the demo is open to everyone.'])}</p></div>
      <div className="dash" data-theme="dark" style={{ gridTemplateColumns: '1fr' }}><div className="face">{tag}<p className="tw">{t(['صافي الثروة', 'Net worth'])}</p><div className="big"><span className="n">{n(assets - debts)}</span> <small>{unit}</small></div><Chart points={points} today="2026-12-01" lang={lang} hide={false} plain /></div></div></section>
    <section className="in"><h2>{t(['بتشتغل إزاي؟', 'How it works'])}</h2><ol className="three">{STEPS.map(([a, b], i) => <li key={a[1]}><span aria-hidden="true">{i + 1}</span><h3>{t(a)}</h3><p>{t(b)}</p></li>)}</ol></section>
    <section className="in split"><div><h2>{t(['اللي تملكه غير صافي ثروتك', 'What you own is not your net worth'])}</h2><p>{t(['القسط والقرض بيتخصموا قدامك، مش بيستخبوا جوّه الإجمالي.', 'Instalments and loans are subtracted in plain sight, not hidden inside a total.'])}</p></div>
      <div>{tag}<dl className="sums">{EXAMPLE.map(([k, v]) => <div key={k} style={{ display: 'contents' }}><dt><Dot c={k} />{t(CATEGORY[k])}</dt><dd><span className="n">{n(v)}</span></dd></div>)}<dt className="rule">{t(['إجمالي الأصول', 'Total assets'])}</dt><dd className="rule"><span className="n">{n(assets)}</span></dd><dt>{t(['ناقص الالتزامات', 'Minus liabilities'])}</dt><dd><span className="n">−{n(debts)}</span></dd><dt className="rule end">{t(['صافي الثروة', 'Net worth'])}</dt><dd className="rule end"><span className="n">{n(assets - debts)}</span></dd></dl></div></section>
    <section className="in"><h2>{t(['إيه اللي هتلاقيه؟', 'What is inside'])}</h2><ul className="feats">{READY.map(([icon, a, b]) => <li key={a[1]}><span className="tile"><Icon n={icon} /></span><div><h3>{t(a)}</h3><p>{t(b)}</p></div></li>)}</ul><p className="s gap">{t(['لسه مش موجود: ', 'Not there yet: '])}{NOT_YET.map(x => t(x)).join(t(['، ', '; ']))}.</p></section>
    <section className="in"><h2>{t(['أسئلة', 'Questions'])}</h2>{QUESTIONS.map(([a, b]) => <details className="more" key={a[1]}><summary>{t(a)}</summary><p style={{ paddingBottom: 14 }}>{t(b)}</p></details>)}</section>
    <section className="in"><div className="card enter"><h2>{t(['شوفها بعينك', 'See it for yourself'])}</h2><p>{t(['محفظة تجريبية كاملة: ضيف أصل، وحرّك سعر الدهب، ودوس على أي رقم تشوف اتحسب إزاي. من غير تسجيل.', 'A full example portfolio: add an asset, move the gold price, and tap any figure to see how it was worked out. No sign-up.'])}</p><div className="act"><Link className="btn p" href="/demo">{t(['افتح التجربة', 'Open the demo'])}</Link><Link className="btn" href="/sign-in">{t(['عندي حساب', 'I have an account'])}</Link></div></div></section>
  </>;
}
