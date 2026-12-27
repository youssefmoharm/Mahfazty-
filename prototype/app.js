// Screens. Every number comes from `R`, the result of calculate(data).
// Text pairs are [Arabic, English]; anything a person typed goes through esc().

const $ = q => document.querySelector(q);
const STORE = 'mahfazty-prototype-1';
let l = 0, cat = 'all', sort = 'value', q = '';
let txq = '', txType = 'all', txCat = 'all', txWhen = 'all', txFrom = '', txTo = '', txDeleted = false;
const SAMPLE_SNAPSHOTS = sampleSnapshots(snapshot);
// What net worth would be from January on if only money added had changed it.
const SAMPLE_MONEY_IN = SAMPLE_SNAPSHOTS.map((_, i) => SAMPLE_SNAPSHOTS[0].netWorth + Object.entries(calculate(sampleData()).added).filter(([m]) => m > '2026-01' && m <= `2026-${String(i + 1).padStart(2, '0')}`).reduce((s, [, v]) => s + v, 0));
let data, R, SNAPSHOTS, MONEY_IN, charts = [];

/** A portfolio started from empty has no past, so it gets no monthly records and no comparison. */
const emptyData = () => ({ version: 1, own: true, next: 1, assets: [], debts: [], tx: [] });
const baseline = () => { SNAPSHOTS = data.own ? Array(11).fill(null) : SAMPLE_SNAPSHOTS; MONEY_IN = SAMPLE_MONEY_IN; };
const use = next => { data = next; R = calculate(data); baseline(); };
use(sampleData());

const PREFS = 'mahfazty-prototype-prefs';
const DEFAULTS = { name: '', country: 'EG', base: 'EGP', hide: false, assistant: true, notify: { price: true, value: true, month: false } };
let prefs = structuredClone(DEFAULTS);

// As on the brand board: the app is dark and the pages before it are light, until the person picks a look.
let look = '';
const wear = outside => { const v = look === 'device' ? '' : look || (outside ? 'light' : 'dark'); v ? document.documentElement.dataset.theme = v : delete document.documentElement.dataset.theme; };
const store = (k, v) => { try { v === undefined ? localStorage.removeItem(k) : localStorage[k] = v; return true; } catch { return false; } };
try {
  l = +localStorage.lang || 0;
  look = localStorage.theme || '';
  const saved = JSON.parse(localStorage[STORE] || 'null');
  if (saved?.version === 1) {
    use(saved);
    // Earlier copies of the sample dated the car loan inside the charted year.
    for (const x of data.tx) if (x.sample && x.debt === 'car-loan' && x.d === '2026-02-03') x.d = '2025-10-03';
    use(data);
  }
} catch { use(sampleData()); }

try { const p = JSON.parse(localStorage[PREFS] || 'null'); if (p) prefs = { ...prefs, ...p, notify: { ...prefs.notify, ...p.notify } }; } catch {}
const setPref = (k, v) => { prefs[k] = v; return store(PREFS, JSON.stringify(prefs)); };

const t = p => p[l];
const esc = s => String(s).replace(/[&<>"']/g, c => '&#' + c.charCodeAt() + ';');
const fmt = (x, d = 0) => Math.abs(x).toLocaleString('en-US', { minimumFractionDigits: d, maximumFractionDigits: d });

// Totals are kept in pounds and shown in the chosen base currency, all at the same rate.
let unit = 'EGP', veil = false;
const RATE = { EGP: 1, USD: SAMPLE_PRICE.USD, EUR: SAMPLE_PRICE.EUR }, MASK = '••••';
const money = x => veil ? MASK : unit === 'EGP' ? fmt(x, Math.abs(x % 1) > .004 ? 2 : 0) : fmt(x / RATE[unit]);
const whole = x => veil ? MASK : fmt(x / RATE[unit]);
/** Runs `f` with amounts in pounds: used wherever a record keeps its own currency. */
function pounds(f, show = false) { const was = [unit, veil]; unit = 'EGP'; if (show) veil = false; try { return f(); } finally { [unit, veil] = was; } }
const amount = x => veil ? MASK : Math.abs(x).toLocaleString('en-US', { maximumFractionDigits: 3 });
const neg = x => (x < 0 ? '−' : '') + money(x), sg = x => (x < 0 ? '−' : '+') + money(x);
const cur = () => t({ EGP: ['ج.م', 'EGP'], USD: ['دولار', 'USD'], EUR: ['يورو', 'EUR'] }[unit]), num = s => `<span class="n">${s}</span>`;

const CATS = {
  re: ['real-estate', ['عقارات', 'Real estate']], gold: ['gold', ['ذهب', 'Gold']], stocks: ['stocks', ['أسهم', 'Stocks']],
  funds: ['funds', ['صناديق', 'Funds']], cash: ['cash', ['نقد', 'Cash']], silver: ['silver', ['فضة', 'Silver']], other: [null, ['أصول تانية', 'Other']],
};
const paint = k => CATS[k][0] ? `var(--chart-${CATS[k][0]})` : 'repeating-linear-gradient(45deg,var(--text-muted) 0 2px,var(--surface) 2px 5px)';
const dot = k => `<i class="dot" style="background:${paint(k)}"></i>`;
const STATUS = {
  ok: ['ok', 'success', ['محدّث', 'Current']], old: ['old', 'warning', ['غير محدّث', 'Not current']],
  est: ['', 'information', ['تقديري', 'Estimate']], man: ['', 'information', ['سعر يدوي', 'Manual price']],
};
const chip = k => { const [c, f, n] = STATUS[k]; return `<span class="chip ${c}" style="--b:var(--${f}-soft);--f:var(--${f})">${t(n)}</span>`; };
const TYPES = {
  buy: ['شراء', 'Buy'], sell: ['بيع', 'Sell'], deposit: ['إيداع', 'Deposit'], withdraw: ['سحب', 'Withdrawal'], transfer: ['تحويل', 'Transfer'],
  dividend: ['توزيعات أرباح', 'Dividend'], interest: ['فوايد', 'Interest'], fee: ['مصاريف', 'Fees'], value: ['تحديث سعر أو تقييم', 'Price or valuation'],
  borrow: ['التزام جديد', 'New liability'], repay: ['سداد التزام', 'Repayment'],
};
const typeName = k => t(k === 'open' ? ['إضافة أصل', 'Asset added'] : TYPES[k]);
const MONTHS = [['يناير', 'فبراير', 'مارس', 'أبريل', 'مايو', 'يونيو', 'يوليو', 'أغسطس', 'سبتمبر', 'أكتوبر', 'نوفمبر', 'ديسمبر'], ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December']];
const date = d => { const [y, m, n] = d.split('-').map(Number); return l ? `${MONTHS[1][m - 1].slice(0, 3)} ${n}, ${y}` : `${n} ${MONTHS[0][m - 1]} ${y}`; };
const monthName = m => `${MONTHS[l][+m.slice(5) - 1]} ${m.slice(0, 4)}`;
const daysAgo = d => Math.round((Date.parse(TODAY) - Date.parse(d)) / 864e5);
const shift = days => new Date(Date.parse(TODAY) - days * 864e5).toISOString().slice(0, 10);

// ---- Reading the data -------------------------------------------------
const asset = id => data.assets.find(a => a.id === id), debtOf = id => data.debts.find(d => d.id === id);
const pos = a => R.pos[a.id], val = a => R.value(a.id);
const held = () => data.assets.filter(a => pos(a).count && (pos(a).q > 0 || a.c === 'cash'));
const sold = () => data.assets.filter(a => pos(a).count && !(pos(a).q > 0) && a.c !== 'cash');
const sum = x => x.reduce((s, a) => s + val(a), 0);
const share = a => R.totalAssets ? val(a) / R.totalAssets * 100 : 0;
const gainOf = a => isPound(a) || pos(a).cost === null ? null : val(a) - pos(a).cost;
const statusOf = a => pos(a).written ? (a.c === 're' || a.c === 'other' ? 'est' : 'man') : a.st;
const whenOf = a => {
  if (isPound(a)) { const last = data.tx.filter(x => !x.del && [x.a, x.acct, x.to].includes(a.id)).map(x => x.d).sort().pop(); return t(['آخر حركة ', 'Last activity ']) + (last ? date(last) : ''); }
  return pos(a).written ? t(['كتبت السعر ', 'You entered this on ']) + date(pos(a).written) : a.when ? t(a.when) : '';
};
const srcOf = a => pos(a).written ? t(a.c === 're' || a.c === 'other' ? ['تقييمك أنت', 'Your own valuation'] : ['سعر كتبته أنت', 'A price you entered']) : t(a.src);
const qtyText = (a, x = pos(a).q) => a.u === 'own' ? `${num(amount(x * 100) + '%')} ${t(UNIT.own)}` : `${num(amount(x))} ${t(UNIT[a.u])}`;
const PRICE_NAME = { m2: ['سعر المتر المربع', 'Price per m²'], g: ['سعر الجرام', 'Price per gram'], shares: ['سعر السهم', 'Price per share'], units: ['سعر الوثيقة', 'Price per unit'], USD: ['سعر الدولار', 'Dollar rate'], EUR: ['سعر اليورو', 'Euro rate'], own: ['القيمة الكاملة', 'Full value'] };
const catName = a => a.kind ? esc(a.kind) : t(CATS[a.c][1]);

const gain = (g, c, a) => g === null
  ? `<span class="s">${isPound(a) ? t(['رصيد نقدي', 'Cash balance']) : t(['التكلفة مش مكتوبة', 'Cost not entered'])}</span>`
  : !g ? `<span class="s">${t(['من غير تغيير', 'No change'])}</span>`
  : `<span class="${g < 0 ? 'down' : 'up'}">${num(`${sg(g)}${c ? ` (${g < 0 ? '−' : '+'}${fmt(g / c * 100, 1)}%)` : ''}`)}</span>`;

// ---- Changing the data ------------------------------------------------
function commit(next, message) {
  use(next);
  const kept = store(STORE, JSON.stringify(data));
  say(message + (kept ? '' : t(['. المتصفح مش سامح بالحفظ، فهتروح لما تقفل الصفحة.', '. This browser blocks saving, so it will be lost when you close the page.'])));
}
let timer;
function say(text) { const o = $('.toast'); o.textContent = text; o.hidden = false; clearTimeout(timer); timer = setTimeout(() => o.hidden = true, 4000); }

// ---- Charts -----------------------------------------------------------
const plot = (series, label, from = 0, isMoney = false) => { series.from = from; series.money = isMoney; const n = series[0].d.length, ticks = n < 5 ? [...Array(n).keys()] : [0, Math.round((n - 1) / 3), Math.round((n - 1) * 2 / 3), n - 1];
  charts.push(series); return `<div class="plot" data-k="${charts.length - 1}"><svg role="img" aria-label="${label}"></svg><div class="tip" hidden></div></div><div class="mon">${ticks.map(i => i + from).map(m => `<span>${l ? MONTHS[1][m].slice(0, 3) : MONTHS[0][m]}</span>`).join('')}</div>`; };
/** A smooth line through every point that never rises above or falls below the points around it. */
function curve(p) {
  const n = p.length, slope = p.slice(1).map((q, i) => (q[1] - p[i][1]) / (q[0] - p[i][0]));
  const m = p.map((_, i) => i === 0 ? slope[0] || 0 : i === n - 1 ? slope[n - 2] : slope[i - 1] * slope[i] <= 0 ? 0 : 2 * slope[i - 1] * slope[i] / (slope[i - 1] + slope[i]));
  return `M${p[0].join(' ')}` + p.slice(1).map((q, i) => { const w = (q[0] - p[i][0]) / 3; return `C${p[i][0] + w} ${p[i][1] + m[i] * w} ${q[0] - w} ${q[1] - m[i + 1] * w} ${q.join(' ')}`; }).join('');
}
function draw(e) {
  const S = charts[e.dataset.k], w = e.clientWidth, h = 190, all = S.flatMap(s => s.d).filter(x => x !== null);
  const lo = Math.min(...all), hi = Math.max(...all), p = (hi - lo || Math.abs(hi) || 1) * .12, a = lo - p, b = hi + p;
  const last = S[0].d.length - 1, X = i => i / last * (w - 14) + 7, Y = v => h - 14 - (v - a) / (b - a) * (h - 34);
  const lab = x => { const v = S.money === true ? x / RATE[unit] : x; return S.money && veil ? '' : (v < 0 ? '−' : '') + (Math.abs(v) >= 1e6 ? fmt(v / 1e6, 2) + 'M' : fmt(v, Math.abs(v) < 100 ? 1 : 0)); };
  const main = 'var(--chart-net-worth)', id = 'fill' + e.dataset.k;
  let o = `<defs><linearGradient id="${id}" x1="0" y1="0" x2="0" y2="1"><stop stop-color="${main}" stop-opacity=".5"/><stop offset="1" stop-color="${main}" stop-opacity="0"/></linearGradient></defs>` + [hi, (hi + lo) / 2, lo].map((v, k) => `<path d="M0 ${Y(v)}H${w}" stroke="var(--border)"/><text x="2" y="${Y(v) + (k === 2 ? 16 : -5)}" font-size="13" fill="var(--text-muted)">${lab(v)}</text>`).join('');
  for (const s of S) {
    const runs = []; let prev = -1;
    s.d.forEach((v, i) => {
      if (v === null) return;
      const gap = prev >= 0 && i - prev > 1;
      if (prev < 0 || gap) runs.push([]);
      runs[runs.length - 1].push([X(i), Y(v)]);
      if (gap) o += `<path d="M${X(prev)} ${Y(s.d[prev])}L${X(i)} ${Y(v)}" stroke="${s.c}" stroke-width="${s.w}" stroke-dasharray="3 6" fill="none"/>`;
      prev = i;
    });
    const d = runs.map(curve);
    if (s.c === main) o += runs.map((r, k) => `<path d="${d[k]}L${r[r.length - 1][0]} ${h}L${r[0][0]} ${h}Z" fill="url(#${id})"/>`).join('');
    o += `<path d="${d.join('')}" stroke="${s.c}" stroke-width="${s.w}" fill="none" stroke-linejoin="round" stroke-linecap="round"/>`;
    if (s.c === main) { const [x, y] = runs[runs.length - 1].slice(-1)[0]; o += `<circle cx="${x}" cy="${y}" r="5" fill="${main}"/>`; }
  }
  e.firstChild.innerHTML = o + '<path class="x" stroke="var(--border-strong)"/>';
  const tip = e.lastChild;
  e.onpointermove = ev => {
    const r = e.getBoundingClientRect(), i = Math.max(0, Math.min(last, Math.round((ev.clientX - r.left) / r.width * last))), v = S[0].d[i];
    e.querySelector('.x').setAttribute('d', `M${X(i)} 0V${h}`); tip.hidden = false; tip.dir = l ? 'ltr' : 'rtl';
    tip.textContent = MONTHS[l][i + S.from] + ': ' + (v === null ? t(['مفيش لقطة', 'no snapshot']) : S.money && veil ? MASK : S.money === true ? money(v) : fmt(v, v < 100 ? 2 : 0));
    tip.style.left = Math.max(0, Math.min(w - tip.offsetWidth, X(i) - tip.offsetWidth / 2)) + 'px';
  };
  e.onpointerleave = () => { tip.hidden = true; e.querySelector('.x').removeAttribute('d'); };
}

// ---- Shared pieces ----------------------------------------------------
const cats = () => Object.keys(CATS).map(k => ({ k, n: CATS[k][1], v: sum(held().filter(a => a.c === k)) })).filter(c => c.v > 0);
const allocation = () => `<div class="bar" aria-hidden="true">${cats().map(c => `<i style="flex:${c.v};background:${paint(c.k)}"></i>`).join('')}</div>`;
const itemRow = a => `<a class="item" href="#asset-${a.id}"><b>${esc(t(a.n))}</b><b class="n">${whole(val(a))}</b><span class="s">${isPound(a) ? whenOf(a) : qtyText(a)} ${statusOf(a) === 'ok' ? '' : chip(statusOf(a))}</span><span class="s">${gain(gainOf(a), pos(a).cost, a)}</span></a>`;
const nothing = (h, p, action = '') => `<section class="card empty"><h2>${h}</h2><p class="s">${p}</p>${action}</section>`;
const link = (href, text, cls = 'btn p') => `<a class="${cls}" style="display:inline-flex;align-items:center" href="#${href}">${text}</a>`;

const txTitle = x => {
  const what = x.debt ? debtOf(x.debt) : asset(x.a);
  return `${typeName(x.type)}: ${esc(t(what.n))}`;
};
const txAmount = x => x.type === 'open' ? x.qty * (x.price || pos(asset(x.a)).price) : x.type === 'value' ? x.price : x.amt;
const txUnit = x => x.ccy && x.ccy !== 'EGP' ? t(UNIT[x.ccy]) : cur();
const txMoney = x => pounds(() => `${num(money(txAmount(x)))} ${txUnit(x)}`);
const txWhere = x => {
  const n = id => esc(t(asset(id).n));
  if (x.type === 'transfer') return t([`إلى ${n(x.to)}`, `to ${n(x.to)}`]);
  if (x.type === 'value') return t(PRICE_NAME[asset(x.a).u]);
  if (['buy', 'fee', 'repay'].includes(x.type)) return x.acct ? t([`من ${n(x.acct)}`, `from ${n(x.acct)}`]) : t(['من فلوس برّه محفظتك', 'from money outside your portfolio']);
  if (['sell', 'dividend', 'interest', 'borrow'].includes(x.type)) return x.acct ? t([`على ${n(x.acct)}`, `into ${n(x.acct)}`]) : t(['برّه محفظتك', 'outside your portfolio']);
  return '';
};
const txRow = (x, withDate = true) => {
  const detail = [withDate && date(x.d), x.qty && x.type !== 'open' ? qtyText(asset(x.a), x.qty) : '', txWhere(x), x.edits?.length && t(['اتعدلت', 'Edited']), x.del && t(['محذوفة', 'Deleted'])].filter(Boolean).join(t(['، ', ', ']));
  return `<a class="item${x.del ? ' gone' : ''}" href="#tx-${x.id}"><b>${txTitle(x)}</b><b style="white-space:nowrap">${txMoney(x)}</b><span class="s">${detail}</span><span class="s">${R.saleGain[x.id] === undefined ? '' : pounds(() => gain(R.saleGain[x.id], 0))}</span></a>`;
};
const newest = x => x.sort((a, b) => (a.d < b.d ? 1 : a.d > b.d ? -1 : b.no - a.no));
const txOf = id => newest(data.tx.filter(x => !x.del && [x.a, x.acct, x.to].includes(id)));

// ---- Screens ----------------------------------------------------------
const views = {};

const greeting = () => `<div class="hello"><p>${prefs.name ? `${t(['أهلًا يا', 'Hello,'])} ${esc(prefs.name)}` : t(['أهلًا بيك', 'Hello'])} <span aria-hidden="true">👋</span></p><span class="s">${date(TODAY)}</span></div>`;
const noPast = () => t(['المقارنة محتاجة لقطة شهرية محفوظة، ولسه مفيش.', 'Comparing needs a saved monthly snapshot, and there isn’t one yet.']);
const isEmpty = () => !data.tx.some(x => !x.del);

views.overview = () => {
  if (isEmpty()) return `${greeting()}<h1>${t(['أول أصل هتسجله إيه؟', 'What will you record first?'])}</h1><p class="s" style="margin-bottom:20px">${t(['محفظتك فاضية. صافي ثروتك هيظهر هنا من أول أصل.', 'Your portfolio is empty. Your net worth appears here from the first asset.'])}</p>${pickCategory()}${footer()}`;
  const before = SNAPSHOTS[10], change = before ? R.netWorth - before.netWorth : 0, month = TODAY.slice(0, 7), added = R.added[month] || 0;
  // Entries dated before the last snapshot change today's total, but they are neither money added this month nor market movement.
  const late = before ? lateFor(10) : 0;
  const market = change - added - late;
  const review = held().filter(a => statusOf(a) === 'old' || (statusOf(a) === 'est' && daysAgo(pos(a).priceDate) > 180));
  return `${greeting()}<div class="hero"><div><h1 style="font:400 16px/1.6 Cairo,sans-serif">${t(['صافي ثروتك', 'Net worth'])}</h1><div class="big">${num(neg(R.netWorth))} <select id="base" class="base" aria-label="${t(['العملة الأساسية', 'Base currency'])}">${Object.keys(RATE).map(k => option(k, t(UNIT[k]), prefs.base)).join('')}</select></div>
${before ? `<p>${gain(change, before.netWorth)} ${t(['الشهر ده', 'this month'])}</p>
<p class="s">${num(sg(added))} ${t(['فلوس أضفتها أو سحبتها', 'you added or took out'])}${t(['، ', ', '])}${num(sg(market))} ${t(['من السوق والأرباح', 'from the market and income'])}${late ? `${t(['، ', ', '])}${num(sg(late))} ${t(['من معاملات بتاريخ أقدم', 'from entries with earlier dates'])}` : ''}</p>` : ''}${rateNote()}</div>
<div class="tot"><div class="s">${t(['إجمالي أصولك', 'Total assets'])}<b>${num(money(R.totalAssets))}</b></div><div class="s">${t(['إجمالي التزاماتك', 'Total liabilities'])}<b>${num(neg(-R.totalDebts))}</b></div></div></div>
<div class="under">${link('new-transaction', t(['سجّل معاملة', 'Record a transaction']))}${link('add-asset', t(['أضف أصل', 'Add an asset']), 'btn')}</div>
<div class="cards"><section class="card"><h2>${t(['صافي ثروتك خلال 12 شهر', 'Net worth over 12 months'])}</h2>${before ? `${plot([{ d: [...SNAPSHOTS.map(s => s && s.netWorth), R.netWorth], c: 'var(--chart-net-worth)', w: 3 }, { d: [...MONEY_IN, MONEY_IN[10] + added], c: 'var(--text-muted)', w: 1.5 }], `${t(['من ', 'From '])}${money(SNAPSHOTS[0].netWorth)} ${t(['إلى', 'to'])} ${money(R.netWorth)}`, 0, true)}<div class="key s"><span style="--c:var(--chart-net-worth)">${t(['صافي ثروتك', 'Net worth'])}</span><span style="--c:var(--text-muted)">${t(['الفلوس اللي أضفتها', 'Money you put in'])}</span></div><p class="s">${t(['المتقطع: مفيش لقطة لمايو', 'Dashed: no May snapshot'])}. <a href="#analytics" style="text-decoration:underline">${t(['شوف التحليلات', 'See analytics'])}</a></p>` : `<p class="s">${noPast()}</p>`}</section>
<section class="card"><h2>${t(['توزيع أصولك', 'What you own'])}</h2>${allocation()}${cats().map(c => `<div class="row">${dot(c.k)}<span>${t(c.n)} ${c.k === 're' ? chip('est') : ''}</span><b>${Math.round(c.v / R.totalAssets * 100)}%</b><span class="v">${whole(c.v)}</span></div>`).join('')}</section>
<section class="card"><h2>${t(['محتاج مراجعتك', 'Worth reviewing'])}</h2>${review.map(a => `<a class="item" href="#price-${a.id}"><b>${t(['حدّث سعر ', 'Update the price of '])}${esc(t(a.n))}</b><span></span><span class="s">${t(['آخر سعر ', 'Last priced '])}${date(pos(a).priceDate)}</span></a>`).join('') || `<p class="s">${t(['كل الأسعار متراجعة. مفيش حاجة مطلوبة منك.', 'All prices are up to date. Nothing to do.'])}</p>`}</section>
<section class="card"><div class="ghead"><h2>${t(['آخر المعاملات', 'Recent transactions'])}</h2><a class="back" href="#transactions">${t(['كل المعاملات', 'See all'])}</a></div>${newest(data.tx.filter(x => !x.del)).slice(0, 3).map(x => txRow(x)).join('')}</section></div>${footer()}`;
};

const rateNote = () => unit === 'EGP' ? '' : `<p class="s">${t([`محوّل بسعر تجريبي ثابت: ${fmt(RATE[unit], 2)} جنيه، حتى للشهور اللي فاتت.`, `Converted at one sample rate, EGP ${fmt(RATE[unit], 2)}, including past months.`])}${unit === 'EUR' ? ` ${t(['سعر اليورو من إمبارح.', 'The euro rate is from yesterday.'])}` : ''}</p>`;
const footer = () => `<div class="foot s"><span>${data.own ? t(['محفوظ على المتصفح ده بس. أسعار المعادن والعملات تجريبية.', 'Saved in this browser only. Metal and currency prices are samples.']) : t(['كل البيانات تجريبية، واللي بتضيفه بيتحفظ على المتصفح ده بس.', 'All data is sample data. What you add is saved in this browser only.'])} <a href="#landing" style="text-decoration:underline">${t(['صفحة التعريف', 'About Mahfazty'])}</a></span>${data.own || data.tx.some(x => !x.sample || x.edits || x.del) ? `<button class="btn t" data-reset>${t(['رجّع البيانات التجريبية', 'Restore the sample data'])}</button>` : ''}</div>`;

const assetMatches = () => held().filter(a => (cat === 'all' || a.c === cat) && a.n.join(' ').toLowerCase().includes(q.trim().toLowerCase()));
const assetList = () => {
  if (!held().length) return nothing(t(['لسه مفيش أصول', 'No assets yet']), t(['أول أصل تضيفه هيظهر هنا.', 'The first asset you add appears here.']));
  const f = assetMatches(), by = sort === 'gain' ? (a, b) => (gainOf(b) || 0) - (gainOf(a) || 0) : (a, b) => val(b) - val(a);
  if (!f.length) return nothing(t(['مفيش أصل مطابق', 'No asset matches']), t(['جرّب كلمة تانية أو اختار الكل.', 'Try another word, or choose All.']));
  if (sort === 'gain') return `<section class="card">${f.sort(by).map(itemRow).join('')}</section>`;
  return `<div class="cards" style="margin:0">${Object.keys(CATS).filter(k => f.some(a => a.c === k)).map(k => { const x = f.filter(a => a.c === k).sort(by); return `<section class="card"><div class="ghead">${dot(k)}<h2>${t(CATS[k][1])}</h2><b class="n">${whole(sum(x))}</b></div>${x.map(itemRow).join('')}</section>`; }).join('')}</div>`;
};
const option = (v, n, now) => `<option value="${v}"${v === now ? ' selected' : ''}>${n}</option>`;

views.assets = () => {
  const present = Object.keys(CATS).filter(k => held().some(a => a.c === k));
  if (cat !== 'all' && !present.includes(cat)) cat = 'all';
  const debtsNow = data.debts.filter(d => R.debt[d.id].count);
  return `<div class="hero"><div><h1>${t(['الأصول', 'Assets'])}</h1><p class="s">${t(['كل اللي تملكه، قبل خصم الالتزامات.', 'Everything you own, before liabilities.'])}</p><div class="big">${num(money(R.totalAssets))} <small>${cur()}</small></div>${rateNote()}</div><div class="act">${link('add-asset', t(['أضف أصل', 'Add an asset']))}</div></div>${allocation()}
<div class="filters"><div class="seg" role="group" aria-label="${t(['النوع', 'Type'])}">${[['all', ['الكل', 'All']], ...present.map(k => [k, CATS[k][1]])].map(([k, n]) => `<button data-cat="${k}" aria-pressed="${cat === k}">${t(n)}</button>`).join('')}</div><input id="find" type="search" value="${esc(q)}" placeholder="${t(['دوّر على أصل', 'Find an asset'])}" aria-label="${t(['دوّر على أصل', 'Find an asset'])}"><select id="sort" aria-label="${t(['الترتيب', 'Sort'])}">${option('value', t(['الأعلى قيمة', 'Highest value']), sort)}${option('gain', t(['الأعلى مكسب', 'Highest gain']), sort)}</select></div>
<div id="list">${assetList()}</div>
${sold().length ? `<section class="card" style="margin-top:20px"><h2>${t(['بعتها بالكامل', 'Fully sold'])}</h2>${sold().map(a => `<a class="item" href="#asset-${a.id}"><b>${esc(t(a.n))}</b><span class="s">${gain(round(pos(a).realised, 0), 0, a)}</span></a>`).join('')}</section>` : ''}
<section class="card" style="margin-top:20px"><div class="ghead"><h2>${t(['الالتزامات', 'Liabilities'])}</h2><b class="n">${neg(-R.totalDebts)}</b></div>${debtsNow.map(d => `<div class="item"><b>${esc(t(d.n))}</b><b class="n">${neg(-R.debt[d.id].bal)}</b><span class="s">${R.debt[d.id].last ? t(['آخر سداد ', 'Last repaid ']) + date(R.debt[d.id].last) : t(['لسه مفيش سداد', 'No repayments yet'])}</span></div>`).join('') || `<p class="s">${t(['مفيش التزامات.', 'No liabilities.'])}</p>`}<div class="note"><span>${t(['صافي ثروتك', 'Net worth'])}: ${num(`${money(R.totalAssets)} − ${money(R.totalDebts)} = <b>${neg(R.netWorth)}</b>`)} ${cur()}</span></div><div class="act" style="margin-top:14px">${link('new-borrow', t(['أضف التزام', 'Add a liability']), 'btn')}${R.totalDebts > 0 ? link('new-repay', t(['سجّل سداد', 'Record a repayment']), 'btn') : ''}</div></section>`;
};

views.asset = id => {
  const a = asset(id); if (!a || !pos(a).count) return views.assets();
  const p = pos(a), pound = isPound(a), g = gainOf(a), avg = p.cost === null || !p.q ? null : p.cost / p.q, history = a.h && [...a.h.slice(0, 11), p.price];
  const row = (k, v) => `<dt>${t(k)}</dt><dd>${v}</dd>`;
  return `<a class="back" href="#assets">${t(['كل الأصول', 'All assets'])}</a><div class="hero"><div><h1>${esc(t(a.n))}</h1><p class="s" style="display:flex;flex-wrap:wrap;gap:8px;align-items:center">${dot(a.c)}${catName(a)} ${chip(statusOf(a))} ${whenOf(a)}</p><div class="big">${num(whole(val(a)))} <small>${cur()}</small></div>${pound ? '' : `<p>${gain(g, p.cost, a)} ${g ? t(['على اللي لسه معاك', 'on what you still hold']) : ''}</p>`}</div><div class="act">${link('new-transaction-' + a.id, t(['سجّل معاملة', 'Record a transaction']))}${pound ? link('balance-' + a.id, t(['عدّل الرصيد', 'Update balance']), 'btn') : link('price-' + a.id, t(['حدّث السعر', 'Update price']), 'btn')}</div></div>
${unit === 'EGP' ? '' : `<p class="s" style="margin-bottom:14px">${t(['التفاصيل تحت بالجنيه، زي ما اتسجلت.', 'The details below are in pounds, as recorded.'])}</p>`}${pounds(() => `<div class="cards">${history ? `<section class="card"><h2>${t(PRICE_NAME[a.u])} ${t(['خلال 12 شهر', 'over 12 months'])}</h2>${plot([{ d: history, c: 'var(--chart-net-worth)', w: 3 }], t(['السعر خلال 12 شهر', 'Price over 12 months']), 0, a.c === 're' && 'own valuation')}</section>` : pound ? '' : `<section class="card"><h2>${t(['تاريخ السعر', 'Price history'])}</h2><p class="s">${t(['لسه مفيش تاريخ. هيبدأ يتكوّن من أول سعر سجلته، ومش هنخمّن اللي قبله.', 'No history yet. It builds up from the first price you entered; earlier prices are never guessed.'])}</p></section>`}
<section class="card"><h2>${t(['التفاصيل', 'Details'])}</h2><dl>${row(pound ? ['الرصيد', 'Balance'] : ['الكمية', 'Quantity'], qtyText(a))}
${pound ? '' : row(PRICE_NAME[a.u], num(money(p.price))) + (p.cost === null ? row(['إجمالي التكلفة', 'Total cost'], t(['مش مكتوبة', 'Not entered'])) : row(['متوسط تكلفة الشراء', 'Average cost'], num(avg === null ? '0' : money(round(avg)))) + row(['إجمالي التكلفة', 'Total cost'], num(money(p.cost))))}
${p.realised ? row(['مكسب أو خسارة من البيع', 'Gain or loss from sales'], gain(round(p.realised), 0, a)) : ''}${p.income ? row(['أرباح وفوايد استلمتها', 'Income received'], num(money(p.income))) : ''}${p.fees ? row(['مصاريف', 'Fees'], num(money(p.fees))) : ''}
${(a.info || []).map(([k, v]) => row(k, esc(Array.isArray(v) ? t(v) : v))).join('')}${row(['المصدر', 'Source'], srcOf(a))}${row(['نسبته من أصولك', 'Share of your assets'], num(fmt(share(a), 1) + '%'))}</dl>
${pound ? '' : `<div class="calc"><span class="s">${t(['إزاي حسبناها', 'How we worked it out'])}</span><br><b class="n">${a.u === 'own' ? amount(p.q * 100) + '%' : amount(p.q)} × ${money(p.price)} = ${whole(val(a))}</b></div>`}${a.note ? `<div class="note"><span>${t(a.note)}</span></div>` : ''}</section>
<section class="card wide"><h2>${t(['المعاملات', 'Transactions'])}</h2>${txOf(a.id).map(x => txRow(x)).join('')}</section></div>`)}`;
};

// ---- Transactions -----------------------------------------------------
const PERIODS = { all: ['كل الوقت', 'All time'], month: ['الشهر ده', 'This month'], q: ['آخر 90 يوم', 'Last 90 days'], year: ['السنة دي', 'This year'], range: ['من تاريخ لتاريخ', 'Between two dates'] };
const txCategory = x => x.debt ? 'debt' : asset(x.a).c;
function txMatches() {
  const from = { all: '', month: TODAY.slice(0, 8) + '01', q: shift(90), year: TODAY.slice(0, 5) + '01-01', range: txFrom }[txWhen], to = txWhen === 'range' && txTo || '9999';
  const word = txq.trim().toLowerCase();
  return newest(data.tx.filter(x => {
    const names = [x.debt ? debtOf(x.debt).n : asset(x.a).n, x.acct && asset(x.acct).n, x.to && asset(x.to).n, x.type === 'open' ? ['إضافة أصل', 'Asset added'] : TYPES[x.type], x.memo].flat().filter(Boolean).join(' ').toLowerCase();
    return !!x.del === txDeleted && (txType === 'all' || x.type === txType) && (txCat === 'all' || txCategory(x) === txCat) && x.d >= from && x.d <= to && names.includes(word);
  }));
}
function txList() { return pounds(txListInPounds); }
function txListInPounds() {
  const f = txMatches();
  if (isEmpty() && !txDeleted) return nothing(t(['لسه مفيش معاملات', 'No transactions yet']), t(['أول أصل تضيفه هيتسجل هنا.', 'The first asset you add is recorded here.']), `<p style="margin-top:14px">${link('add-asset', t(['أضف أصل', 'Add an asset']))}</p>`);
  if (!f.length) return nothing(t(txDeleted ? ['مفيش معاملات محذوفة', 'No deleted transactions'] : ['مفيش معاملات مطابقة', 'No transactions match']), t(['جرّب كلمة تانية أو فترة أوسع.', 'Try another word or a wider period.']), `<p style="margin-top:14px"><button class="btn" data-clear>${t(['امسح الفلاتر', 'Clear filters'])}</button></p>`);
  const months = [...new Set(f.map(x => x.d.slice(0, 7)))];
  const whole = !txq.trim() && txType === 'all' && txCat === 'all' && txWhen !== 'range' && txWhen !== 'q' && !txDeleted;
  return `<p class="s" role="status">${num(f.length)} ${t(['معاملة', f.length === 1 ? 'transaction' : 'transactions'])}</p>` + months.map(m => `<section class="card" style="margin-top:14px"><div class="ghead"><h2>${monthName(m)}</h2>${whole && R.added[m] ? `<span class="s">${t(R.added[m] < 0 ? ['خرج من محفظتك', 'Left your portfolio'] : ['أضفت لمحفظتك', 'You added'])} ${num(money(R.added[m]))}</span>` : ''}</div>${f.filter(x => x.d.startsWith(m)).map(x => txRow(x)).join('')}</section>`).join('');
}
views.transactions = () => `<div class="hero"><div><h1>${t(['المعاملات', 'Transactions'])}</h1><p class="s">${t(['كل حركة غيّرت اللي تملكه أو اللي عليك.', 'Everything that changed what you own or owe.'])}</p></div><div class="act">${link('new-transaction', t(['سجّل معاملة', 'Record a transaction']))}</div></div>
<div class="filters"><input id="txfind" type="search" value="${esc(txq)}" placeholder="${t(['دوّر باسم الأصل أو النوع', 'Search by asset or type'])}" aria-label="${t(['دوّر في المعاملات', 'Search transactions'])}">
<select id="txtype" aria-label="${t(['نوع المعاملة', 'Transaction type'])}">${option('all', t(['كل الأنواع', 'All types']), txType)}${option('open', typeName('open'), txType)}${Object.keys(TYPES).map(k => option(k, t(TYPES[k]), txType)).join('')}</select>
<select id="txcat" aria-label="${t(['نوع الأصل', 'Category'])}">${option('all', t(['كل الأصول', 'All categories']), txCat)}${Object.keys(CATS).map(k => option(k, t(CATS[k][1]), txCat)).join('')}${option('debt', t(['الالتزامات', 'Liabilities']), txCat)}</select>
<select id="txwhen" aria-label="${t(['الفترة', 'Period'])}">${Object.keys(PERIODS).map(k => option(k, t(PERIODS[k]), txWhen)).join('')}</select>
${txWhen === 'range' ? `<input id="txfrom" type="date" value="${txFrom}" max="${TODAY}" aria-label="${t(['من', 'From'])}"><input id="txto" type="date" value="${txTo}" max="${TODAY}" aria-label="${t(['إلى', 'To'])}">` : ''}
<button class="btn t" data-deleted aria-pressed="${txDeleted}">${txDeleted ? t(['ارجع للمعاملات', 'Back to transactions']) : t(['شوف المحذوفة', 'Show deleted'])}</button></div><div id="list">${txList()}</div>${footer()}`;

let armed = null;
views.tx = id => pounds(() => txView(id));
const txView = id => {
  const x = data.tx.find(y => y.id === id); if (!x) return views.transactions();
  const row = (k, v) => v ? `<dt>${t(k)}</dt><dd>${v}</dd>` : '', a = x.a && asset(x.a);
  const sg0 = R.saleGain[x.id];
  const log = [[x.at || x.d, t(['اتسجلت', 'Recorded'])], ...(x.edits || []).map(e => [e.at, `${t(['اتعدلت. كانت: ', 'Edited. It was: '])}${txMoney({ ...x, ...e.was })}${t(['، ', ', '])}${date(e.was.d)}${e.was.qty ? t(['، ', ', ']) + qtyText(a, e.was.qty) : ''}`]), ...(x.del ? [[x.del, t(['اتحذفت', 'Deleted'])]] : [])];
  return `<a class="back" href="#transactions">${t(['كل المعاملات', 'All transactions'])}</a><div class="hero"><div><h1>${txTitle(x)}</h1><div class="big">${num(money(txAmount(x)))} <small>${txUnit(x)}</small></div></div><div class="act">${x.del ? `<button class="btn p" data-restore="${x.id}">${t(['رجّع المعاملة', 'Restore'])}</button>` : `${link('edit-' + x.id, t(['عدّل', 'Edit']), 'btn')}<button class="btn d" data-delete="${x.id}">${armed === x.id ? t(['أكّد الحذف', 'Confirm deletion']) : t(['احذف', 'Delete'])}</button>`}</div></div>
${x.type === 'transfer' ? `<div class="note" style="margin:0 0 20px"><span>${t(['التحويل بين حساباتك مش بيتحسب فلوس جديدة ولا مكسب.', 'Moving money between your own accounts never counts as new money or a gain.'])}</span></div>` : ''}
<div class="cards"><section class="card"><h2>${t(['التفاصيل', 'Details'])}</h2><dl>${row(['التاريخ', 'Date'], date(x.d))}${row(x.debt ? ['الالتزام', 'Liability'] : ['الأصل', 'Asset'], a ? `<a href="#asset-${a.id}" style="text-decoration:underline">${esc(t(a.n))}</a>` : esc(t(debtOf(x.debt).n)))}${row(['نوع الأصل', 'Category'], a && catName(a))}${row(['الكمية', 'Quantity'], x.qty && qtyText(a, x.qty))}${row(['التكلفة', 'Cost'], x.cost && num(money(x.cost)))}${row(['المصاريف', 'Fees'], x.fee && num(money(x.fee)))}${row(['سعر الصرف', 'Exchange rate'], x.rate && num(money(x.rate)))}${row(['الحركة', 'Movement'], txWhere(x))}${sg0 === undefined ? '' : row(['مكسب أو خسارة البيع', 'Gain or loss on the sale'], gain(sg0, 0) )}${row(['العملة', 'Currency'], t(UNIT[x.ccy || 'EGP']))}${row(['ملاحظة', 'Note'], x.memo && esc(x.memo))}</dl></section>
<section class="card"><h2>${t(['سجل التغييرات', 'Change history'])}</h2>${log.map(([d, s]) => `<div class="item"><span>${s}</span><span class="s">${date(d.slice(0, 10))}</span></div>`).join('')}</section></div>`;
};

function removeTx(id) {
  const next = structuredClone(data), x = next.tx.find(y => y.id === id); x.del = TODAY;
  const r = calculate(next);
  if (r.problems.length) return say(problemText(r.problems[0]));
  commit(next, t(['اتحذفت المعاملة، وتقدر ترجّعها من المحذوفة', 'Transaction deleted. You can restore it from the deleted list']));
  location.hash = 'transactions';
}
function restoreTx(id) {
  const next = structuredClone(data); delete next.tx.find(y => y.id === id).del;
  const r = calculate(next);
  if (r.problems.length) return say(problemText(r.problems[0]));
  commit(next, t(['رجعت المعاملة', 'Transaction restored'])); render();
}
const problemText = p => p.debt
  ? t([`مش هينفع، لأن سداد «${t(debtOf(p.debt).n)}» يوم ${date(p.tx.d)} هيبقى أكبر من المتبقي.`, `This can’t be saved: the ${date(p.tx.d)} repayment on “${t(debtOf(p.debt).n)}” would be more than what is owed.`])
  : t([`مش هينفع، لأن «${t(asset(p.asset).n)}» مش هيكفي معاملة يوم ${date(p.tx.d)}.`, `This can’t be saved: “${t(asset(p.asset).n)}” would not cover the ${date(p.tx.d)} transaction.`]);

views.soon = () => nothing(t(['الصفحة دي مش موجودة', 'This page does not exist']), t(['يمكن الرابط ناقص أو قديم.', 'The link may be incomplete or old.']), `<p style="margin-top:14px">${link('overview', t(['ارجع لنظرة عامة', 'Go to the overview']))}</p>`);

// ---- Navigation and events --------------------------------------------
const NAV = [['overview', ['نظرة عامة', 'Overview']], ['assets', ['الأصول', 'Assets']], ['transactions', ['المعاملات', 'Transactions']], ['markets', ['الأسواق', 'Markets']], ['analytics', ['التحليلات', 'Analytics']], ['assistant', ['المساعد', 'Assistant']], ['preferences', ['الإعدادات', 'Settings']]];
const solid = d => `<svg viewBox="0 0 24 24" width="22" height="22" fill="currentColor" aria-hidden="true"><path d="${d}"/></svg>`;
const ICON = {
  overview: solid('M11.300 3.300a1 1 0 0 1 1.400 0l8.600 8.200c.5.500.200 1.300-.5 1.300H19V19a2 2 0 0 1-2 2h-3v-5h-4v5H7a2 2 0 0 1-2-2v-6.200H3.200c-.700 0-1-.8-.5-1.300z'),
  assets: solid('M11 3.100V13h9.900A9 9 0 1 1 11 3.100zM13.500 2.500a8.500 8.500 0 0 1 8 8h-8z'),
  transactions: solid('M4 7h11V4l5.500 4.500L15 13v-3H4zM20 17H9v3l-5.500-4.500L9 11v3h11z'),
  markets: solid('M3.300 16.300 9 10.600l4 4L18.600 9H15V6.500h8v8h-2.500v-3.700L13 18.200l-4-4-3.900 3.900z'),
  analytics: solid('M4 13h4v7H4zM10 8.500h4V20h-4zM16 4h4v16h-4z'),
  assistant: '<svg viewBox="0 0 24 24" width="22" height="22" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linejoin="round" aria-hidden="true"><path d="M4 5h16v11H11l-4 4v-4H4z"/><path d="M8 9h8M8 12h5" stroke-linecap="round"/></svg>',
  preferences: '<svg viewBox="0 0 24 24" width="22" height="22" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" aria-hidden="true"><path d="M4 7h9M19 7h1M4 17h1M11 17h9"/><circle cx="16" cy="7" r="2.6"/><circle cx="8" cy="17" r="2.6"/></svg>',
};
const dark = () => getComputedStyle(document.documentElement).colorScheme === 'dark';
const drawCharts = () => document.querySelectorAll('.plot').forEach(draw);

// Address → [screen, its argument, the section to highlight]
function route() {
  const h = location.hash.slice(1) || 'overview', m = p => h.startsWith(p) && h.slice(p.length);
  if (m('asset-')) return ['asset', m('asset-'), 'assets'];
  if (m('tx-')) return ['tx', m('tx-'), 'transactions'];
  if (m('market-')) return ['market', m('market-'), 'markets'];
  if (h === 'add-asset') return ['pickAsset', '', 'assets'];
  if (m('add-asset-')) return ['addAsset', m('add-asset-'), 'assets'];
  if (h.startsWith('new-') || h.startsWith('edit-') || h.startsWith('price-') || h.startsWith('balance-')) return ['record', h, h.startsWith('price-') || h.startsWith('balance-') ? 'assets' : 'transactions'];
  if (OUTSIDE.includes(h)) return [h, '', h];
  return views[h] && ['overview', 'assets', 'transactions', 'markets', 'analytics', 'assistant', 'preferences'].includes(h) ? [h, '', h] : ['soon', '', h];
}
function render() {
  const [view, arg, section] = route(), outside = OUTSIDE.includes(section);
  document.body.classList.toggle('out', outside); wear(outside);
  document.documentElement.lang = l ? 'en' : 'ar'; document.documentElement.dir = l ? 'ltr' : 'rtl';
  const logo = ['light', 'dark'].map(m => `<img class="${m}-only" src="logo/logo-compact-${l ? 'ltr' : 'rtl'}-${m}.svg" alt="محفظتى">`).join('');
  const nav = ([k, n]) => `<a href="#${k}"${section === k ? ' aria-current="page"' : ''}>${ICON[k]}<span>${t(n)}</span></a>`;
  const mark = ['light', 'dark'].map(m => `<img class="${m}-only" src="logo/mark-${m}.svg" alt="محفظتى">`).join(''), full = ['light', 'dark'].map(m => `<img class="${m}-only" src="logo/logo-full-${m}.svg" alt="محفظتى MAHFAZTY">`).join('');
  $('.logo').innerHTML = outside ? `<a href="#landing"><span class="short">${logo}</span><span class="long">${full}</span></a>` : logo;
  $('.side').innerHTML = mark + NAV.map(nav).join('') + `<p class="s" style="padding:16px 14px">${data.own ? t(['أسعار المعادن والعملات تجريبية', 'Metal and currency prices are samples']) : t(['كل البيانات تجريبية', 'All data is sample data'])}</p>`;
  $('.tabs').innerHTML = NAV.slice(0, 5).map(nav).join('');
  $('.extra').innerHTML = outside ? (section === 'landing' ? `<a class="btn t" href="#sign-in">${t(['دخول', 'Sign in'])}</a>` : '') : NAV.slice(5).map(([k, n]) => `<a class="btn t" href="#${k}"${section === k ? ' aria-current="page"' : ''} aria-label="${t(n)}">${ICON[k]}</a>`).join('');
  $('#lang').textContent = l ? 'العربية' : 'English'; $('#lang').lang = l ? 'ar' : 'en';
  $('#theme').textContent = dark() ? t(['فاتح', 'Light']) : t(['داكن', 'Dark']);
  unit = prefs.base; veil = prefs.hide; charts = []; $('#view').innerHTML = views[view](arg); drawCharts();
}
const refocus = q => { render(); $(q)?.focus(); };

function start() {
  $('#lang').onclick = () => { l = 1 - l; store('lang', l); render(); };
  $('#theme').onclick = () => { const v = dark() ? 'light' : 'dark'; look = v; store('theme', v); render(); };
  $('#view').addEventListener('click', e => {
    const b = e.target.closest('button'); if (!b) return; const d = b.dataset;
    if (d.cat) { cat = d.cat; refocus(`[data-cat=${cat}]`); }
    if ('deleted' in d) { txDeleted = !txDeleted; refocus('[data-deleted]'); }
    if ('clear' in d) { txq = txFrom = txTo = ''; txType = txCat = txWhen = 'all'; txDeleted = false; refocus('#txfind'); }
    if (d.delete) { if (armed === d.delete) { armed = null; removeTx(d.delete); } else { armed = d.delete; refocus('[data-delete]'); } }
    if (d.restore) restoreTx(d.restore);
    if ('reset' in d) { if (armed === 'reset') { armed = null; use(sampleData()); store(STORE); render(); say(t(['رجعت البيانات التجريبية', 'Sample data restored'])); } else { armed = 'reset'; b.textContent = t(['هيتمسح كل اللي أضفته. أكّد؟', 'This clears what you added. Confirm?']); } }
  });
  $('#view').addEventListener('input', e => {
    const v = e.target.value;
    if (e.target.id === 'find') { q = v; $('#list').innerHTML = assetList(); }
    if (e.target.id === 'txfind') { txq = v; $('#list').innerHTML = txList(); }
  });
  $('#view').addEventListener('change', e => {
    const v = e.target.value, id = e.target.id;
    if (id === 'base') { setPref('base', v); refocus('#base'); }
    if (id === 'sort') { sort = v; refocus('#sort'); }
    if (id === 'txtype') { txType = v; $('#list').innerHTML = txList(); }
    if (id === 'txcat') { txCat = v; $('#list').innerHTML = txList(); }
    if (id === 'txwhen') { txWhen = v; refocus('#txwhen'); }
    if (id === 'txfrom') { txFrom = v; $('#list').innerHTML = txList(); }
    if (id === 'txto') { txTo = v; $('#list').innerHTML = txList(); }
  });
  wireForms(); wireInsights(); wireAssistant(); wirePreferences(); wireWelcome();
  addEventListener('hashchange', () => { armed = null; form = null; render(); scrollTo(0, 0); $('#view').focus({ preventScroll: true }); });
  matchMedia('(prefers-color-scheme:dark)').addEventListener('change', render);
  let w = innerWidth; addEventListener('resize', () => { if (w !== innerWidth) { w = innerWidth; drawCharts(); } });
  render();
}
