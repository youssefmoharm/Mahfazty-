// Markets and analytics. Prices here are samples; every total comes from
// calculate(), snapshot() and explain() in ledger.js.

// ---- Markets ----------------------------------------------------------
const GROUPS = { metals: ['المعادن', 'Metals'], fx: ['العملات', 'Currencies'], stocks: ['الأسهم', 'Stocks'], funds: ['الصناديق', 'Funds'], indices: ['المؤشرات', 'Indices'], news: ['الأخبار', 'News'] };
let marketGroup = 'all';
const holdsMarket = m => held().filter(a => m.ccy ? a.ccy === m.ccy : a.c === m.c);
const decimals = x => fmt(x, 2);
const move = m => {
  const d = round(m.price - m.prev, 2), pct = (m.price - m.prev) / m.prev * 100;
  return `<span class="${d < 0 ? 'down' : 'up'}">${num(`${d < 0 ? '−' : '+'}${decimals(d)} (${d < 0 ? '−' : '+'}${fmt(pct, 2)}%)`)}</span>`;
};
const marketRow = m => `<a class="item" href="#market-${m.id}"><b>${t(m.n)}</b><b class="n">${decimals(m.price)}</b><span class="s">${t(m.unit)} ${m.st === 'ok' ? '' : chip(m.st)}</span><span class="s">${move(m)}</span></a>`;
const ownRow = a => `<a class="item" href="#asset-${a.id}"><b>${esc(t(a.n))}</b><b class="n">${decimals(pos(a).price)}</b><span class="s">${whenOf(a) || t(['سعر كتبته أنت', 'A price you entered'])} ${chip(statusOf(a))}</span><span class="s">${t(['مفيش إغلاق سابق', 'No previous close'])}</span></a>`;
const sampleBadge = () => `<div class="note" style="margin:0 0 20px"><span>${t(['الأسعار دي تجريبية عشان نشوف الشكل، ومش أسعار السوق الحقيقية.', 'These are sample prices to show the design. They are not real market prices.'])}</span></div>`;

function marketSection(g) {
  const head = extra => `<div class="ghead"><h2>${t(GROUPS[g])}</h2>${extra || ''}</div>`;
  if (g === 'metals' || g === 'fx') {
    const rows = MARKET.filter(m => m.group === g), at = rows.find(m => m.st === 'ok').at, stale = rows.find(m => m.st === 'old');
    return `<section class="card">${head()}<p class="s">${t(['آخر تحديث: ', 'Last updated: '])}${t(at)}${t(['، المصدر: بيانات تجريبية', '. Source: sample data'])}</p>${rows.map(marketRow).join('')}${stale ? `<div class="note warn"><span>${t([`سعر ${t(stale.n)} ما اتحدثش النهارده. ده آخر سعر متاح، من ${t(stale.at)}.`, `${t(stale.n)} has not updated today. This is the last available price, from ${t(stale.at).toLowerCase()}.`])}</span></div>` : ''}</section>`;
  }
  if (g === 'stocks' || g === 'funds') {
    const own = held().filter(a => a.c === g);
    return `<section class="card">${head()}<p class="s">${t(['أسعار كتبتها أنت، لأن لسه مفيش مصدر مرخّص للأسعار المصرية.', 'Prices you entered, because there is no licensed source for Egyptian prices yet.'])}</p>${own.map(ownRow).join('') || `<p style="padding:14px 0">${t(['لسه ماضفتش حاجة هنا.', 'You haven’t added any yet.'])} <a class="back" href="#add-asset-${g}">${t(['أضف واحد', 'Add one'])}</a></p>`}</section>`;
  }
  return `<section class="card">${head()}<p>${t(g === 'indices' ? ['مؤشرات البورصة مش متاحة لسه.', 'Market indices are not available yet.'] : ['الأخبار المالية مش متاحة لسه.', 'Financial news is not available yet.'])}</p><p class="s">${t(['محتاجة مصدر مرخّص، ومش هنعرض أرقام أو أخبار من غيره.', 'They need a licensed source, and nothing is shown without one.'])}</p></section>`;
}
views.markets = () => `<div class="hero"><div><h1>${t(['الأسواق', 'Markets'])}</h1><p class="s">${t(['الأسعار اللي بتأثر على اللي تملكه. التغيير مقارنة بآخر إغلاق.', 'The prices behind what you own. Changes are from the previous close.'])}</p></div></div>${sampleBadge()}
<div class="filters"><div class="seg" role="group" aria-label="${t(['القسم', 'Section'])}">${[['all', ['الكل', 'All']], ...Object.entries(GROUPS)].map(([k, n]) => `<button data-group="${k}" aria-pressed="${marketGroup === k}">${t(n)}</button>`).join('')}</div></div>
<div class="cards">${Object.keys(GROUPS).filter(g => marketGroup === 'all' || marketGroup === g).map(marketSection).join('')}</div>`;

views.market = id => {
  const m = MARKET.find(x => x.id === id); if (!m) return views.markets();
  const own = holdsMarket(m), row = (k, v) => `<dt>${t(k)}</dt><dd>${v}</dd>`;
  return `<a class="back" href="#markets">${t(['كل الأسواق', 'All markets'])}</a><div class="hero"><div><h1>${t(m.n)}</h1><p class="s" style="display:flex;flex-wrap:wrap;gap:8px;align-items:center">${chip(m.st)} ${t(['آخر تحديث: ', 'Last updated: '])}${t(m.at)}</p><div class="big">${num(decimals(m.price))} <small>${t(m.unit)}</small></div><p>${move(m)} ${t(['عن آخر إغلاق', 'from the previous close'])}</p></div></div>${m.st === 'old' ? `<div class="note warn" style="margin:0 0 20px"><span>${t(['السعر ده مش جديد. المصدر ماردش النهارده، فسايبين آخر سعر متاح.', 'This price is not current. The source did not answer today, so the last available price is kept.'])}</span></div>` : sampleBadge()}
<div class="cards"><section class="card"><h2>${t(['السعر خلال 12 شهر', 'Price over 12 months'])}</h2>${plot([{ d: m.h, c: 'var(--chart-net-worth)', w: 3 }], `${t(['من ', 'From '])}${decimals(m.h[0])} ${t(['إلى', 'to'])} ${decimals(m.price)}`)}</section>
<section class="card"><h2>${t(['التفاصيل', 'Details'])}</h2><dl>${row(['السعر الحالي', 'Current price'], num(decimals(m.price)))}${row(['آخر إغلاق', 'Previous close'], num(decimals(m.prev)))}${row(['التغيير', 'Change'], move(m))}${row(['المصدر', 'Source'], t(['بيانات تجريبية', 'Sample data']))}${row(['آخر تحديث', 'Last updated'], t(m.at))}</dl></section>
<section class="card wide"><h2>${t(['اللي عندك منه', 'What you hold'])}</h2>${own.map(itemRow).join('') || `<p class="s">${t(['معندكش حاجة مرتبطة بالسعر ده.', 'Nothing you own depends on this price.'])}</p>`}</section></div>`;
};

// ---- Analytics --------------------------------------------------------
const RANGES = { 10: ['شهر', '1M'], 8: ['3 شهور', '3M'], 5: ['6 شهور', '6M'], 0: ['من آخر يناير', 'Since end of Jan'] };
let rangeFrom = 10, compareA = 5, compareB = 11;
const snapshotName = i => i === 11 ? t(['دلوقتي', 'Now']) : `${t(['آخر ', 'End of '])}${MONTHS[l][i]}`;
const addedAfter = i => { const m = SNAPSHOTS[i].date.slice(0, 7); return round(Object.entries(R.added).filter(([k]) => k > m).reduce((s, [, v]) => s + v, 0)); };
/** Entries the user has since recorded, edited or deleted with a date before the snapshot was taken. */
const lateFor = i => round(calculate(data, SNAPSHOTS[i].date).netWorth - calculate(sampleData(), SNAPSHOTS[i].date).netWorth, 0);

/** Bars either side of a zero line. Each row always carries its name and signed value. */
function signedBars(rows) {
  const top = Math.max(1, ...rows.map(r => Math.abs(r.v)));
  return `<div class="sbars">${rows.map(r => `<div class="sbar"><span>${r.n}</span><span class="track" aria-hidden="true"><i class="${r.v < 0 ? 'minus' : 'plus'}" style="width:${Math.abs(r.v) / top * 50}%"></i></span><span>${gain(round(r.v, 0), r.base || 0)}</span></div>`).join('')}</div>`;
}
const table = (head, rows, caption) => `<table><caption class="sr">${caption}</caption><thead><tr>${head.map(h => `<th scope="col">${h}</th>`).join('')}</tr></thead><tbody>${rows.map(([h, ...c]) => `<tr><th scope="row">${h}</th>${c.map(x => `<td>${x}</td>`).join('')}</tr>`).join('')}</tbody></table>`;

function changeSection() {
  if (!SNAPSHOTS[rangeFrom]) return `<section class="card wide"><h2>${t(['إيه اللي غيّر صافي ثروتك؟', 'What changed your net worth?'])}</h2><p class="s">${noPast()}</p></section>`;
  const now = snapshot(data, TODAY), from = SNAPSHOTS[rangeFrom], e = explain(from, now, addedAfter(rangeFrom), lateFor(rangeFrom)), months = [];
  for (let i = rangeFrom; i < 12; i++) months.push(i);
  const base = MONEY_IN[rangeFrom], money_ = months.map(i => from.netWorth + (i === 11 ? addedAfter(rangeFrom) : MONEY_IN[i] - base));
  const step = (k, v, cls = '') => `<div class="${cls}"><dt>${k}</dt><dd>${v}</dd></div>`;
  const rows = e.cats.filter(c => c.start || c.end || c.gain).sort((a, b) => b.gain - a.gain);
  return `<section class="card wide"><h2>${t(['إيه اللي غيّر صافي ثروتك؟', 'What changed your net worth?'])}</h2>
<dl class="steps">${step(snapshotName(rangeFrom), num(money(from.netWorth)))}${step(t(['فلوس أضفتها أو سحبتها', 'Money added or taken out']), num(sg(e.added)))}${step(t(['السوق والأرباح', 'Market and income']), gain(round(e.market, 0), 0))}${e.late ? step(t(['معاملات بتاريخ أقدم', 'Entries with earlier dates']), num(sg(e.late))) : ''}${step(t(['دلوقتي', 'Now']), num(neg(now.netWorth)), 'sumup')}</dl></section>
<section class="card"><h2>${t(['صافي ثروتك والفلوس اللي أضفتها', 'Net worth and money you put in'])}</h2>${plot([{ d: months.map(i => i === 11 ? now.netWorth : SNAPSHOTS[i]?.netWorth ?? null), c: 'var(--chart-net-worth)', w: 3 }, { d: money_, c: 'var(--text-muted)', w: 1.5 }], `${t(['من ', 'From '])}${money(from.netWorth)} ${t(['إلى', 'to'])} ${money(now.netWorth)}`, rangeFrom, true)}<div class="key s"><span style="--c:var(--chart-net-worth)">${t(['صافي ثروتك', 'Net worth'])}</span><span style="--c:var(--text-muted)">${t(['لو الفلوس اللي أضفتها بس', 'With added money only'])}</span></div><p class="s">${t(['الفرق بين الخطين هو السوق والأرباح.', 'The gap between the lines is the market and income.'])}${rangeFrom < 4 ? ` ${t(['المتقطع: مفيش لقطة لمايو.', 'Dashed: no May snapshot.'])}` : ''}</p></section>
<section class="card"><h2>${t(['أداء كل نوع', 'How each type did'])}</h2><p class="s" style="margin-bottom:8px">${t(['المكسب أو الخسارة في الفترة، من غير الفلوس اللي دخلت أو خرجت.', 'Gain or loss in the period, leaving out money moved in or out.'])}</p>${signedBars([...rows.map(c => ({ n: t(CATS[c.k][1]), v: c.gain, base: c.start + Math.max(0, c.moved) })), ...(Math.abs(e.rest) > 5 ? [{ n: t(['فروق معاملات قديمة وتكلفة القروض', 'Earlier entries and loan costs']), v: e.rest }] : [])])}</section>`;
}

function gainsSection() {
  const all = data.assets.filter(a => pos(a).count && !isPound(a)), known = held().filter(a => gainOf(a) !== null), unknown = held().filter(a => !isPound(a) && pos(a).cost === null);
  const total = f => all.reduce((s, a) => s + f(pos(a), a), 0), open = known.reduce((s, a) => s + gainOf(a), 0), cost = known.reduce((s, a) => s + pos(a).cost, 0);
  const income = data.assets.reduce((s, a) => s + pos(a).income, 0), fees = data.assets.reduce((s, a) => s + pos(a).fees, 0), row = (k, v) => `<dt>${t(k)}</dt><dd>${v}</dd>`;
  return `<section class="card"><h2>${t(['مكاسبك من وقت الشراء', 'Gains since you bought'])}</h2><dl style="margin-bottom:16px">${row(['على اللي لسه معاك', 'On what you still hold'], gain(round(open, 0), cost))}${row(['من البيع', 'From sales'], gain(round(total(p => p.realised), 0), 0))}${row(['أرباح وفوايد استلمتها', 'Income received'], num(money(income)))}${fees ? row(['مصاريف', 'Fees'], num(neg(-fees))) : ''}</dl>${signedBars(known.map(a => ({ n: esc(t(a.n)), v: gainOf(a), base: pos(a).cost })).sort((a, b) => b.v - a.v))}${unknown.length ? `<div class="note"><span>${t(['مش محسوب هنا عشان تكلفته مش مكتوبة: ', 'Left out because the cost is not entered: '])}${unknown.map(a => esc(t(a.n))).join(t(['، ', ', ']))}</span></div>` : ''}</section>`;
}

function exposureSection() {
  const by = [['pounds', ['بالجنيه', 'In pounds'], 'var(--chart-real-estate)', a => !(a.ccy && a.ccy !== 'EGP') && !['gold', 'silver'].includes(a.c)], ['metals', ['ذهب وفضة', 'Gold and silver'], 'var(--chart-gold)', a => ['gold', 'silver'].includes(a.c)], ['usd', ['بالدولار', 'In dollars'], 'var(--chart-stocks)', a => a.ccy === 'USD'], ['eur', ['باليورو', 'In euros'], 'var(--chart-funds)', a => a.ccy === 'EUR']]
    .map(([k, n, c, f]) => ({ n, c, v: sum(held().filter(f)) })).filter(x => x.v);
  return `<section class="card"><h2>${t(['أصولك بأنهي عملة؟', 'Which currency are your assets in?'])}</h2><div class="bar" aria-hidden="true">${by.map(x => `<i style="flex:${x.v};background:${x.c}"></i>`).join('')}</div>${by.map(x => `<div class="row"><i class="dot" style="background:${x.c}"></i><span>${t(x.n)}</span><b>${num(fmt(x.v / R.totalAssets * 100, 1) + '%')}</b><span class="v">${whole(x.v)}</span></div>`).join('')}<p class="s">${t(['الدهب والفضة لوحدهم لأن سعرهم العالمي بالدولار.', 'Metals are separate because their world price is in dollars.'])}</p></section>`;
}

function concentrationSection() {
  const own = held().sort((a, b) => val(b) - val(a)), top = own[0], big = cats().sort((a, b) => b.v - a.v)[0], ready = sum(own.filter(a => a.c === 'cash'));
  if (!top) return '';
  const pc = x => num(fmt(x / R.totalAssets * 100, 1) + '%'), row = (k, s, v) => `<div class="item"><b>${k}</b><b>${v}</b><span class="s">${s}</span></div>`;
  return `<section class="card"><h2>${t(['أصولك مركّزة فين؟', 'Where is your wealth concentrated?'])}</h2>${row(t(['أكبر أصل', 'Largest asset']), esc(t(top.n)), pc(val(top)))}${row(t(['أكبر نوع', 'Largest type']), t(big.n), pc(big.v))}${row(t(['أكبر 3 أصول مع بعض', 'Three largest together']), own.slice(0, 3).map(a => esc(t(a.n))).join(t(['، ', ', '])), pc(sum(own.slice(0, 3))))}${row(t(['نقد تقدر تستخدمه على طول', 'Cash you can use right away']), t(['كل العملات، من غير الصناديق والمعادن', 'All currencies, without funds or metals']), pc(ready))}<div class="note"><span>${t(['دي أرقام عن الوضع الحالي، مش نصيحة استثمار.', 'These figures describe where you stand. They are not investment advice.'])}</span></div></section>`;
}

function compareSection() {
  if (!SNAPSHOTS.some(Boolean)) return '';
  const get = i => i === 11 ? snapshot(data, TODAY) : SNAPSHOTS[i], a = get(compareA), b = get(compareB);
  const options = now => [...SNAPSHOTS.keys(), 11].map(i => `<option value="${i}"${i === now ? ' selected' : ''}${i !== 11 && !SNAPSHOTS[i] ? ' disabled' : ''}>${snapshotName(i)}${i !== 11 && !SNAPSHOTS[i] ? t([' (مفيش لقطة)', ' (no snapshot)']) : ''}</option>`).join('');
  const cell = v => num(neg(round(v, 0))), diff = v => round(v, 0) ? num(sg(round(v, 0))) : num('0'), line = (n, x, y) => [n, cell(x), cell(y), diff(y - x)];
  const rows = Object.keys(CATS).map(k => [k, a.cats[k]?.value || 0, b.cats[k]?.value || 0]).filter(r => r[1] || r[2]).map(([k, x, y]) => line(t(CATS[k][1]), x, y));
  return `<section class="card wide"><h2>${t(['قارن بين تاريخين', 'Compare two dates'])}</h2><div class="filters" style="margin-bottom:8px"><select id="cmpa" aria-label="${t(['من', 'From'])}">${options(compareA)}</select><select id="cmpb" aria-label="${t(['إلى', 'To'])}">${options(compareB)}</select></div>${table([t(['النوع', 'Type']), snapshotName(compareA), snapshotName(compareB), t(['الفرق', 'Difference'])], [...rows, line(t(['الالتزامات', 'Liabilities']), -a.totalDebts, -b.totalDebts), line(`<b>${t(['صافي ثروتك', 'Net worth'])}</b>`, a.netWorth, b.netWorth)], t(['قيمة كل نوع في التاريخين', 'Value of each type on both dates']))}<p class="s" style="margin-top:8px">${t(['الفرق هنا شامل الفلوس اللي أضفتها أو نقلتها، مش مكسب بس.', 'The difference includes money you added or moved, not only gains.'])}</p></section>`;
}

views.analytics = () => `<div class="hero"><div><h1>${t(['التحليلات', 'Analytics'])}</h1><p class="s">${t(['إيه اللي اتغيّر في ثروتك، وليه.', 'What changed in your wealth, and why.'])}</p>${rateNote()}</div></div>
${isEmpty() ? nothing(t(['لسه مفيش حاجة نحللها', 'Nothing to analyse yet']), t(['التحليلات بتبدأ من أول أصل تسجله.', 'Analytics start with the first asset you record.']), `<p style="margin-top:14px">${link('add-asset', t(['أضف أصل', 'Add an asset']))}</p>`) : `${SNAPSHOTS.some(Boolean) ? `<div class="filters" style="margin-bottom:6px"><div class="seg" role="group" aria-label="${t(['الفترة', 'Period'])}">${Object.keys(RANGES).sort((a, b) => b - a).map(k => `<button data-range="${k}" aria-pressed="${rangeFrom === +k}">${t(RANGES[k])}</button>`).join('')}</div></div>
<p class="s" style="margin-bottom:16px">${t(['اليوم والأسبوع محتاجين لقطات يومية، وهيظهروا لما تتجمع.', 'Day and week views need daily snapshots and will appear once there are some.'])}</p>` : ''}
<div class="cards">${changeSection()}${gainsSection()}<div class="stack">${concentrationSection()}${exposureSection()}</div>${compareSection()}</div>`}${footer()}`;

function wireInsights() {
  $('#view').addEventListener('click', e => {
    const b = e.target.closest('button'); if (!b) return;
    if (b.dataset.group) { marketGroup = b.dataset.group; refocus(`[data-group=${marketGroup}]`); }
    if (b.dataset.range) { rangeFrom = +b.dataset.range; refocus(`[data-range="${rangeFrom}"]`); }
  });
  $('#view').addEventListener('change', e => {
    if (e.target.id === 'cmpa') { compareA = +e.target.value; refocus('#cmpa'); }
    if (e.target.id === 'cmpb') { compareB = +e.target.value; refocus('#cmpb'); }
  });
}
