// The screens before the app: landing, sign-in and first steps.
// The landing page always shows the sample portfolio, never the visitor's own
// numbers, and lists only what this prototype does. The account screens are
// locked examples: nothing can be typed in them, so no password is ever read.

const OUTSIDE = ['landing', 'sign-in', 'sign-up', 'reset-password', 'start', 'start-2', 'start-3'];

/** Runs `f` as if the sample portfolio were open, in pounds and with amounts visible. */
function withSample(f) {
  const was = [data, R];
  use(sampleData());
  try { return pounds(f, true); } finally { [data, R] = was; baseline(); }
}

// ---- Landing ----------------------------------------------------------
const READY = [
  ['تسجيل الأصول والالتزامات والمعاملات', 'Recording assets, liabilities and transactions'],
  ['متوسط التكلفة والمكسب من البيع', 'Average cost and gains from sales'],
  ['التحليلات والمقارنة بين تاريخين', 'Analytics, and comparing two dates'],
  ['عربي وإنجليزي، فاتح وداكن', 'Arabic and English, light and dark'],
  ['إخفاء المبالغ، ونسخ كل بياناتك', 'Hiding amounts, and copying all your data'],
];
const NOT_YET = [
  ['أسعار السوق الحقيقية', 'Real market prices'],
  ['الحسابات وتسجيل الدخول', 'Accounts and sign-in'],
  ['فتح محفظتك من أكتر من جهاز', 'Opening your portfolio on more than one device'],
  ['مساعد بالذكاء الاصطناعي', 'An AI assistant'],
  ['الإشعارات', 'Notifications'],
];
const PRICE_KINDS = [
  ['ok', ['سعر له مصدر ووقت تحديث.', 'A price with a source and an update time.']],
  ['old', ['آخر سعر متاح، ومكتوب إنه قديم.', 'The last available price, marked as old.']],
  ['man', ['سعر كتبته بنفسك، زي سعر سهم.', 'A price you typed yourself, such as a share price.']],
  ['est', ['تقييمك لشقة أو أرض، مش سعر سوق.', 'Your own valuation of a flat or land, not a market price.']],
];
const QUESTIONS = [
  [['بياناتي بتروح فين؟', 'Where does my data go?'], ['بتفضل على المتصفح اللي فاتح منه. لو مسحت بيانات المتصفح، هتتمسح معاها.', 'It stays in the browser you are using. If you clear the browser’s data, it goes too.']],
  [['الأسعار دي حقيقية؟', 'Are the prices real?'], ['لأ. دي أسعار تجريبية عشان الشكل والحسابات، فماتاخدش قرار على أساسها.', 'No. They are sample prices for the design and the calculations, so don’t base a decision on them.']],
  [['هتقولي أشتري إيه؟', 'Will it tell me what to buy?'], ['لأ. محفظتى بتوريك وضعك وبس، ومش بتقدم نصيحة استثمار.', 'No. Mahfazty shows where you stand. It does not give investment advice.']],
];
const sampleTag = () => `<span class="s">${t(['مثال ببيانات تجريبية', 'Example with sample data'])}</span>`;

// The soft sand and sage bands of the brand board.
const shapes = `<svg class="shapes" viewBox="0 0 1536 700" preserveAspectRatio="xMidYMin slice" aria-hidden="true"><defs><linearGradient id="sand" x1="0" y1="1" x2="1" y2="0"><stop stop-color="var(--sand)"/><stop offset="1" stop-color="var(--sand)" stop-opacity=".25"/></linearGradient><linearGradient id="sage" x1=".7" y1="0" x2=".2" y2="1"><stop stop-color="var(--sage)"/><stop offset="1" stop-color="var(--sage)" stop-opacity="0"/></linearGradient></defs><path d="M225 0H475L0 462V230Z" fill="url(#sand)"/><path d="M0 275C60 235 150 245 192 275L0 462Z" fill="url(#sand)"/><path d="M1536 0H1378C1330 25 1303 70 1303 130V330L1536 105Z" fill="url(#sage)"/><path d="M1536 170C1500 172 1470 190 1445 215L1270 400L1310 445L1536 360Z" fill="url(#sand)"/></svg>`;

views.landing = () => withSample(() => {
  const before = SNAPSHOTS[10], added = R.added[TODAY.slice(0, 7)], change = R.netWorth - before.netWorth;
  const enter = `<div class="act">${link('start', t(['جرّب النموذج', 'Try the prototype']))}${link('overview', t(['شوفه من جوّه', 'Look inside']), 'btn')}</div>`;
  const chart = plot([{ d: [...SNAPSHOTS.map(s => s && s.netWorth), R.netWorth], c: 'var(--chart-net-worth)', w: 3 }, { d: [...MONEY_IN, MONEY_IN[10] + added], c: 'var(--text-muted)', w: 1.5 }], t([`صافي الثروة في المثال من ${money(SNAPSHOTS[0].netWorth)} إلى ${money(R.netWorth)}`, `Net worth in the example, from ${money(SNAPSHOTS[0].netWorth)} to ${money(R.netWorth)}`]));
  const list = (title, items, cls) => `<div><h3>${t(title)}</h3><ul class="${cls}">${items.map(x => `<li>${t(x)}</li>`).join('')}</ul></div>`;
  const menu = NAV.slice(0, 3).map(([k, n], i) => `<span${i ? '' : ' class="on"'}>${ICON[k]}${t(n)}</span>`).join('');
  return `${shapes}<section class="in lead"><div><h1>${t(['كل اللي تملكه.', 'Everything You Own.'])} <b>${t(['في صورة واحدة واضحة.', 'One Clear Picture.'])}</b></h1><p class="sub">${t(['دهب، عقارات، أسهم، صناديق ونقد، ناقص اللي عليك. ومع كل رقم، جه منين.', 'Gold, property, shares, funds and cash, minus what you owe. With every number, where it came from.'])}</p>${enter}<p class="s">${t(['نموذج أولي بأسعار تجريبية، ومن غير حساب.', 'An early prototype with sample prices. No account needed.'])}</p></div>
<div class="dash" data-theme="dark"><div class="rail" aria-hidden="true"><img src="logo/mark-dark.svg" alt="">${menu}</div><div class="face"><p class="s">${t(['محفظة مثال ببيانات تجريبية', 'Example portfolio with sample data'])}</p><p class="tw">${t(['صافي الثروة', 'Net worth'])}</p><div class="big">${num(money(R.netWorth))} <small>${cur()}</small></div><p>${gain(change, before.netWorth)} ${t(['الشهر ده', 'this month'])}</p>${chart}<div class="key s"><span style="--c:var(--chart-net-worth)">${t(['صافي الثروة', 'Net worth'])}</span><span style="--c:var(--text-muted)">${t(['الفلوس اللي اتضافت', 'Money put in'])}</span></div><p class="s">${t(['المتقطع: مفيش لقطة لمايو.', 'Dashed: no May snapshot.'])}</p></div></div></section>
<section class="in split"><div><h2>${t(['اللي تملكه غير صافي ثروتك', 'What you own is not your net worth'])}</h2><p>${t(['القسط والقرض بيتخصموا قدامك، مش بيستخبوا جوّه الإجمالي.', 'Instalments and loans are subtracted in plain sight, not hidden inside a total.'])}</p></div>
<div>${sampleTag()}<dl class="sums">${cats().map(c => `<dt>${dot(c.k)}${t(c.n)}</dt><dd>${num(money(c.v))}</dd>`).join('')}<dt class="rule">${t(['إجمالي الأصول', 'Total assets'])}</dt><dd class="rule">${num(money(R.totalAssets))}</dd><dt>${t(['ناقص الالتزامات', 'Minus liabilities'])}</dt><dd>${num(neg(-R.totalDebts))}</dd><dt class="rule end">${t(['صافي الثروة', 'Net worth'])}</dt><dd class="rule end">${num(money(R.netWorth))}</dd></dl></div></section>
<section class="in split"><div><h2>${t(['الزيادة مش كلها مكسب', 'Not every increase is a gain'])}</h2><p>${t(['لو حوّلت فلوس لحسابك، ثروتك المسجّلة هتزيد من غير ما تكسب حاجة. عشان كده بنفصل الاتنين.', 'Pay money into your account and your recorded wealth goes up, though you gained nothing. So the two are kept apart.'])}</p></div>
<div>${sampleTag()}<div class="big">${num(sg(change))} <small>${cur()} ${t(['في شهر', 'in a month'])}</small></div><div class="parts" aria-hidden="true"><i style="flex:${added}"></i><i style="flex:${change - added}"></i></div><dl><dt>${t(['فلوس اتضافت', 'Money added'])}</dt><dd>${num(sg(added))}</dd><dt>${t(['السوق والأرباح', 'Market and income'])}</dt><dd>${gain(change - added, 0)}</dd></dl></div></section>
<section class="in split"><div><h2>${t(['تعرف تثق في أنهي رقم', 'Know which numbers to trust'])}</h2><p>${t(['في صفحة كل أصل، علامة بتقولك السعر جه منين وجديد ولا لأ.', 'Each asset’s page has a label saying where its price came from and whether it is current.'])}</p></div>
<div>${PRICE_KINDS.map(([k, s]) => `<div class="kinds">${chip(k)}<span>${t(s)}</span></div>`).join('')}</div></section>
<section class="in"><h2>${t(['إيه اللي شغال وإيه اللي لسه؟', 'What works, and what doesn’t yet?'])}</h2><div class="cards" style="margin:0">${list(['شغال في النموذج', 'Works in the prototype'], READY, 'yes')}${list(['لسه مش موجود', 'Not there yet'], NOT_YET, 'no')}</div></section>
<section class="in"><h2>${t(['أسئلة', 'Questions'])}</h2>${QUESTIONS.map(([a, b]) => `<details class="more"><summary>${t(a)}</summary><p style="padding-bottom:14px">${t(b)}</p></details>`).join('')}</section>
<section class="in last"><h2>${t(['ابدأ بأصل واحد', 'Start with one asset'])}</h2>${enter}</section>`;
});

// ---- Sign-in (a locked example) ---------------------------------------
const locked = (id, label, value) => `<div class="f"><label for="${id}">${t(label)}</label><input id="${id}" type="text" readonly dir="ltr" value="${value}" aria-describedby="locked"></div>`;
const EMAIL = ['locked-email', ['الإيميل', 'Email'], 'name@example.com'], SECRET = '••••••••••';
const demoNote = () => `<div class="note" id="locked"><span>${t(['ده شكل الشاشة بس. الخانات مقفولة، ومفيش إيميل أو كلمة سر بيتكتبوا أو يتحفظوا.', 'This only shows the design. The fields are locked, and no email or password is typed or saved.'])}</span></div>`;
const doorway = (title, sub, fields, button, below) => `<div class="in door"><h1>${t(title)}</h1><p class="s">${t(sub)}</p>${demoNote()}<div class="fields">${fields}</div>${button}<div class="s below">${below}</div></div>`;
const wide = (href, text) => link(href, t(text), 'btn p full');

views['sign-in'] = () => doorway(['تسجيل الدخول', 'Sign in'], ['أهلًا بيك تاني.', 'Welcome back.'],
  locked(...EMAIL) + locked('locked-secret', ['كلمة السر', 'Password'], SECRET), wide('overview', ['ادخل العرض التجريبي', 'Enter the demo']),
  `<a class="back" href="#reset-password">${t(['نسيت كلمة السر؟', 'Forgot your password?'])}</a><span>${t(['معندكش حساب؟', 'No account?'])} <a class="back" href="#sign-up">${t(['اعمل حساب', 'Create one'])}</a></span>`);
views['sign-up'] = () => doorway(['حساب جديد', 'Create an account'], ['إيميل وكلمة سر، والباقي بعدين.', 'An email and a password. The rest can wait.'],
  locked(...EMAIL) + locked('locked-secret', ['كلمة سر جديدة', 'New password'], SECRET), wide('start', ['كمّل العرض التجريبي', 'Continue the demo']),
  `<span>${t(['عندك حساب؟', 'Have an account?'])} <a class="back" href="#sign-in">${t(['سجّل الدخول', 'Sign in'])}</a></span>`);
views['reset-password'] = () => doorway(['نسيت كلمة السر', 'Reset your password'], ['في التطبيق هيوصلك رابط على الإيميل. هنا مفيش حاجة بتتبعت.', 'The real app will email you a link. Nothing is sent from here.'],
  locked(...EMAIL), wide('sign-in', ['ارجع لتسجيل الدخول', 'Back to sign-in']), '');

// ---- First steps ------------------------------------------------------
let begin = null;
/** True when starting over would lose something the person entered. */
const hasOwnWork = () => data.own ? data.tx.length > 0 : data.tx.some(x => !x.sample || x.edits || x.del);
const STARTS = {
  keep: [['كمّل باللي سجلته', 'Continue with what you recorded'], ['مفيش حاجة هتتغير.', 'Nothing changes.']],
  sample: [['ببيانات تجريبية', 'With sample data'], ['محفظة مثال كاملة، تجرّب فيها براحتك.', 'A full example portfolio to try things in.']],
  empty: [['بمحفظة فاضية', 'With an empty portfolio'], ['تضيف أصولك واحد واحد. الأسعار لسه تجريبية.', 'Add your assets one by one. Prices are still samples.']],
};
const stepHead = (n, title, sub) => `<p class="s">${t([`خطوة ${n} من 3`, `Step ${n} of 3`])}</p><div class="progress" aria-hidden="true">${[1, 2, 3].map(i => `<i${i <= n ? ' class="on"' : ''}></i>`).join('')}</div><h1>${t(title)}</h1><p class="s">${t(sub)}</p>`;
const chooser = (id, options, now) => `<select id="${id}">${options.map(([v, n]) => option(v, n, now)).join('')}</select>`;
const field = (id, label, control) => `<div class="f"><label for="${id}">${t(label)}</label>${control}</div>`;

// These controls share their ids with the settings screen, which saves each change as it is made.
views.start = () => `<div class="in door">${stepHead(1, ['نبدأ بيك', 'About you'], ['تقدر تغيّر أي حاجة بعدين من الإعدادات.', 'You can change any of this later in settings.'])}<div class="fields">
${field('p-lang', ['اللغة', 'Language'], chooser('p-lang', [[0, 'العربية'], [1, 'English']], l))}
${field('p-name', ['اسمك (اختياري)', 'Your name (optional)'], `<input id="p-name" type="text" maxlength="40" autocomplete="off" value="${esc(prefs.name)}">`)}
${field('p-country', ['البلد', 'Country'], chooser('p-country', Object.entries(COUNTRY).map(([k, n]) => [k, t(n)]), prefs.country))}</div>${wide('start-2', ['التالي', 'Next'])}<div class="s below"><a class="back" href="#overview">${t(['تخطّى', 'Skip'])}</a></div></div>`;
views['start-2'] = () => `<div class="in door">${stepHead(2, ['تحب تشوف فلوسك إزاي؟', 'How should amounts look?'], ['دي طريقة العرض بس، ومش بتغيّر اللي بتسجله.', 'This is only how things are shown. It never changes what you record.'])}<div class="fields">
${field('p-base', ['العملة الأساسية', 'Base currency'], chooser('p-base', Object.keys(RATE).map(k => [k, t(UNIT[k])]), prefs.base))}
${switchRow('hide', t(['إخفاء المبالغ', 'Hide amounts']), t(['نقط مكان الأرقام، لو حد جنبك.', 'Dots in place of amounts when someone is nearby.']), prefs.hide)}</div>${wide('start-3', ['التالي', 'Next'])}<div class="s below"><a class="back" href="#start">${t(['رجوع', 'Back'])}</a></div></div>`;
views['start-3'] = () => {
  const work = hasOwnWork(), options = work ? ['keep', 'sample', 'empty'] : ['sample', 'empty'];
  if (!options.includes(begin)) begin = work ? 'keep' : data.own ? 'empty' : 'sample';
  const loses = work && begin !== 'keep';
  return `<div class="in door">${stepHead(3, ['تبدأ إزاي؟', 'How do you want to start?'], ['كل اللي هتضيفه بيتحفظ على المتصفح ده بس.', 'Everything you add is saved in this browser only.'])}<div class="choices" role="group" aria-label="${t(['طريقة البداية', 'Way to start'])}">${options.map(k => `<button type="button" data-begin="${k}" aria-pressed="${begin === k}"><b>${t(STARTS[k][0])}</b><span class="s">${t(STARTS[k][1])}</span></button>`).join('')}</div>
${loses ? `<div class="note warn"><span>${t(['ده هيمسح اللي سجلته قبل كده، ومفيش رجوع بعدها.', 'This deletes what you recorded before, and it can’t be undone.'])}</span></div>` : ''}<button class="btn ${loses ? 'd' : 'p'} full" data-go>${loses ? t(['امسح وابدأ من جديد', 'Delete and start over']) : t(['يلا نبدأ', 'Get started'])}</button><div class="s below"><a class="back" href="#start-2">${t(['رجوع', 'Back'])}</a></div></div>`;
};

function wireWelcome() {
  $('#view').addEventListener('click', e => {
    const d = e.target.closest('button')?.dataset; if (!d) return;
    if (d.begin) { begin = d.begin; refocus(`[data-begin=${begin}]`); }
    if ('go' in d) {
      const next = { sample: sampleData, empty: emptyData }[begin], message = { keep: ['أهلًا بيك', 'Welcome'], sample: ['دي محفظة مثال، غيّر فيها براحتك', 'This is an example portfolio. Change anything you like'], empty: ['محفظتك جاهزة', 'Your portfolio is ready'] }[begin];
      next ? commit(next(), t(message)) : say(t(message));
      begin = null; location.hash = 'overview';
    }
  });
}
