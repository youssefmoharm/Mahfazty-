// Add an asset, record or edit a transaction, update a price or a balance.
// Each form keeps its answers in `form`, tries the change on a copy of the
// data, shows the effect before saving, and refuses anything that would leave
// an account, a holding or a debt below zero.

let form = null;

const PURITY = {
  gold: [['24', ['عيار 24', '24K'], 24 / 21], ['22', ['عيار 22', '22K'], 22 / 21], ['21', ['عيار 21', '21K'], 1], ['18', ['عيار 18', '18K'], 18 / 21]],
  silver: [['999', ['999', '999'], 1], ['925', ['925', '925'], 925 / 999], ['900', ['900', '900'], 900 / 999], ['800', ['800', '800'], 800 / 999]],
};
const SHAPE = {
  gold: { bars: ['سبايك', 'bars'], coins: ['جنيهات', 'coins'], jewellery: ['مشغولات', 'jewellery'] },
  silver: { bars: ['سبايك', 'bars'], coins: ['عملات', 'coins'], jewellery: ['مشغولات', 'jewellery'] },
};
const PROPERTY = { home: ['سكني', 'Residential'], shop: ['تجاري', 'Commercial'], land: ['أرض', 'Land'], other: ['نوع تاني', 'Other'] };
const CURRENCY = { EGP: UNIT.EGP, USD: UNIT.USD, EUR: UNIT.EUR };

/** Reads what a person types: Arabic or Latin digits, with or without separators. */
function readNumber(s) {
  const x = String(s ?? '').trim().replace(/[٠-٩]/g, c => c.charCodeAt() - 1632).replace(/[۰-۹]/g, c => c.charCodeAt() - 1776).replace(/[,٬\s]/g, '').replace('٫', '.');
  return x === '' ? null : /^\d*\.?\d+$|^\d+\.$/.test(x) ? +x : NaN;
}

// ---- Fields -----------------------------------------------------------
const errorOf = k => form.errors?.[k] ? `<span class="err" id="e-${k}">${form.errors[k]}</span>` : '';
const aria = (k, hint) => `${form.errors?.[k] ? ' aria-invalid="true"' : ''}${form.errors?.[k] || hint ? ` aria-describedby="${[form.errors?.[k] && 'e-' + k, hint && 'h-' + k].filter(Boolean).join(' ')}"` : ''}`;
const box = (k, label, control, hint, cls = '') => `<div class="f ${cls}"><label for="f-${k}">${label}</label>${control}${hint ? `<span class="s" id="h-${k}">${hint}</span>` : ''}${errorOf(k)}</div>`;
const input = (k, label, { hint = '', cls = '', kind = 'decimal' } = {}) => box(k, t(label), kind === 'date'
  ? `<input id="f-${k}" name="${k}" type="date" max="${TODAY}" value="${esc(form.v[k] ?? '')}"${aria(k, hint)}>`
  : `<input id="f-${k}" name="${k}" type="text" autocomplete="off" maxlength="${kind === 'text' ? 60 : 18}"${kind === 'decimal' ? ' inputmode="decimal"' : ''} value="${esc(form.v[k] ?? '')}"${aria(k, hint)}>`, hint, cls);
const select = (k, label, options, { hint = '', cls = '' } = {}) => box(k, t(label), `<select id="f-${k}" name="${k}"${aria(k, hint)}>${options.map(([v, n]) => option(v, n, form.v[k] ?? '')).join('')}</select>`, hint, cls);
const pick = (k, label, options) => `<fieldset class="full"><legend>${t(label)}</legend><div class="pick">${options.map(([v, n]) => `<button type="button" data-pick="${k}" data-value="${v}" aria-pressed="${(k === 'type' ? form.type : form.v[k]) === v}">${n}</button>`).join('')}</div>${errorOf(k)}</fieldset>`;
const more = (label, fields) => `<details class="more"${form.open ? ' open' : ''}><summary>${t(label)}</summary><div class="fields two" style="padding:8px 0 4px">${fields}</div></details>`;
const inUnit = u => ` (${t(UNIT[u])})`;
const actions = (text, back) => `<div class="act"><button class="btn p" type="submit">${text}</button>${link(back, t(['إلغاء', 'Cancel']), 'btn')}</div>`;
const NEED = ['اكتب رقم أكبر من صفر.', 'Enter a number above zero.'], BAD = ['الرقم مش واضح. اكتبه بالأرقام بس.', 'That isn’t a number. Use digits only.'];

/** Reads a number field and records an error when it is missing or wrong. */
function number(k, required = true, errors) {
  const x = readNumber(form.v[k]);
  if (Number.isNaN(x)) { errors[k] = t(BAD); return null; }
  if (required && !(x > 0)) { errors[k] = t(NEED); return null; }
  return x || null;
}
function day(errors) {
  const d = form.v.d;
  if (!/^\d{4}-\d\d-\d\d$/.test(d || '') || d < '1950-01-01') errors.d = t(['اختار تاريخ.', 'Choose a date.']);
  else if (d > TODAY) errors.d = t(['التاريخ لسه ماجاش.', 'That date is in the future.']);
  return d;
}

const effect = (r, extra = '') => `<dl><dt>${t(['صافي ثروتك دلوقتي', 'Net worth now'])}</dt><dd>${num(neg(R.netWorth))}</dd><dt>${t(['بعد الحفظ', 'After saving'])}</dt><dd>${num(neg(r.netWorth))}</dd>${extra}</dl>`;
const line = (k, v) => `<dt>${t(k)}</dt><dd>${v}</dd>`;
const waiting = () => `<p class="s">${t(['اكتب البيانات، وهتشوف تأثيرها هنا قبل ما تحفظ.', 'Fill this in to see the effect here before you save.'])}</p>`;

// ---- Add an asset -----------------------------------------------------
views.pickAsset = () => `<a class="back" href="#assets">${t(['كل الأصول', 'All assets'])}</a><h1>${t(['عايز تضيف إيه؟', 'What do you want to add?'])}</h1><p class="s" style="margin-bottom:20px">${t(['ابدأ بأقل تفاصيل، وكمّل الباقي في أي وقت.', 'Start with the least detail. The rest can wait.'])}</p>
${pickCategory()}`;
const pickCategory = () => `<div class="cats">${Object.keys(CATS).sort((a, b) => (a === 'cash' || a === 'gold' ? 0 : 1) - (b === 'cash' || b === 'gold' ? 0 : 1)).map(k => `<a class="cat" href="#add-asset-${k}">${dot(k)}${t(CATS[k][1])}</a>`).join('')}</div>
<p style="margin-top:20px">${t(['عليك فلوس لحد؟', 'Do you owe money?'])} <a class="back" href="#new-borrow">${t(['أضف التزام', 'Add a liability'])}</a></p>`;

const ADD = {
  gold: () => metalFields('gold'), silver: () => metalFields('silver'),
  cash: () => pick('ccy', ['العملة', 'Currency'], Object.keys(CURRENCY).map(k => [k, t(CURRENCY[k])])) + input('qty', ['المبلغ', 'Amount'])
    + (form.v.ccy === 'EGP' ? '' : input('price', PRICE_NAME[form.v.ccy], { hint: t(['سعر تجريبي، وتقدر تغيّره.', 'A sample rate. You can change it.']) }))
    + input('name', ['اسم المكان أو الحساب', 'Where it is kept'], { kind: 'text', hint: t(['مثلًا: حساب التوفير', 'For example: savings account']) }),
  stocks: () => input('name', ['اسم السهم', 'Name of the share'], { kind: 'text', cls: 'full' }) + input('qty', ['عدد الأسهم', 'Number of shares']) + input('price', ['سعر السهم دلوقتي', 'Price per share now']),
  funds: () => input('name', ['اسم الصندوق', 'Name of the fund'], { kind: 'text', cls: 'full' }) + input('qty', ['عدد الوثايق', 'Number of units']) + input('price', ['سعر الوثيقة دلوقتي', 'Price per unit now']),
  re: () => pick('kindOf', ['نوع العقار', 'Kind of property'], Object.keys(PROPERTY).map(k => [k, t(PROPERTY[k])])) + input('name', ['اسم العقار', 'Name of the property'], { kind: 'text', hint: t(['مثلًا: شقة المعادي', 'For example: Maadi flat']) }) + input('price', ['قيمته كلها دلوقتي', 'Its full value now'], { hint: t(['تقديرك أنت، وهيظهر إنه تقديري.', 'Your own estimate, and shown as one.']) }),
  other: () => input('name', ['اسم الأصل', 'Name of the asset'], { kind: 'text' }) + input('kind', ['النوع', 'Category'], { kind: 'text', hint: t(['مثلًا: عربية، شركة، مقتنيات', 'For example: car, business, collectibles']) }) + input('price', ['قيمته كلها دلوقتي', 'Its full value now'], { hint: t(['تقديرك أنت، وهيظهر إنه تقديري.', 'Your own estimate, and shown as one.']) }),
};
function metalFields(c) {
  return pick('purity', c === 'gold' ? ['العيار', 'Karat'] : ['النقاء', 'Purity'], PURITY[c].map(([k, n]) => [k, t(n)])) + pick('shape', ['الشكل', 'Form'], Object.keys(SHAPE[c]).map(k => [k, t(SHAPE[c][k])])) + input('qty', ['الوزن بالجرام', 'Weight in grams'], { cls: 'full' });
}
function moreAsset(c) {
  const f = [];
  if (!(c === 'cash' && form.v.ccy === 'EGP')) f.push(input('cost', ['دفعت فيه كام؟', 'What did you pay?'], { hint: t([`بالجنيه. من غيرها مش هنقدر نحسب المكسب.`, 'In pounds. Without it, a gain can’t be worked out.']) }), input('bought', ['تاريخ الشراء', 'Purchase date'], { kind: 'date' }));
  if (c === 'gold' || c === 'silver') f.push(input('price', ['سعر الجرام', 'Price per gram'], { hint: t(['سيبه فاضي عشان نستخدم السعر التجريبي.', 'Leave it empty to use the sample price.']) }), input('name', ['اسم مميز', 'Your own name for it'], { kind: 'text' }));
  if (c === 're' || c === 'other') f.push(input('own', ['نصيبك منه %', 'Your share, %']));
  if (c === 're') f.push(input('place', ['المكان', 'Location'], { kind: 'text' }));
  return f.length ? more(['تفاصيل أكتر (اختياري)', 'More details (optional)'], f.join('')) : '';
}

/** Turns the answers into a new asset and its first transaction. */
function readAsset(c) {
  const v = form.v, errors = {}, a = { id: 'u' + data.next, c, u: 'g', st: 'man' }, info = [];
  const typed = (v.name || '').trim();
  let qty = 1, price;
  if (c === 'gold' || c === 'silver') {
    const [key, label, factor] = PURITY[c].find(x => x[0] === v.purity), own = number('price', false, errors);
    qty = number('qty', true, errors); price = own || round((c === 'gold' ? SAMPLE_PRICE.gold21 : SAMPLE_PRICE.silver999) * factor);
    const s = SHAPE[c][v.shape];
    a.n = typed ? [typed, typed] : c === 'gold' ? [`${s[0]} عيار ${key}`, `${key}K gold ${s[1]}`] : [`${s[0]} فضة ${key}`, `${key} silver ${s[1]}`];
    info.push([c === 'gold' ? ['العيار', 'Karat'] : ['النقاء', 'Purity'], label]);
    if (!own) { a.st = 'ok'; a.when = ['سعر تجريبي', 'Sample price']; a.src = ['سعر تجريبي', 'Sample price']; a.price = price; a.pd = TODAY; a.auto = true; }
    if (v.shape === 'jewellery') a.note = ['المصنعية مش محسوبة، لأنها غالبًا مش بترجع عند البيع.', 'Making charges are left out, because you usually don’t get them back when you sell.'];
  } else if (c === 'cash') {
    a.ccy = v.ccy; a.u = v.ccy; qty = number('qty', true, errors); price = v.ccy === 'EGP' ? 1 : number('price', true, errors);
    a.n = typed ? [typed, typed] : v.ccy === 'EGP' ? ['كاش', 'Cash'] : CURRENCY[v.ccy];
    if (v.ccy === 'EGP') { a.st = 'ok'; a.src = ['من معاملاتك', 'From your transactions']; }
  } else {
    if (!typed) errors.name = t(['اكتب اسم.', 'Enter a name.']);
    a.n = [typed, typed]; price = number('price', true, errors);
    if (c === 'stocks' || c === 'funds') { a.u = c === 'stocks' ? 'shares' : 'units'; qty = number('qty', true, errors); }
    else {
      const own = number('own', false, errors) ?? 100; a.u = 'own'; a.st = 'est'; qty = own / 100;
      if (own > 100) errors.own = t(['النصيب ماينفعش يزيد عن 100%.', 'A share can’t be more than 100%.']);
      if (c === 're') info.push([['النوع', 'Kind'], PROPERTY[v.kindOf]]);
      if (v.kind?.trim()) a.kind = v.kind.trim();
      if (v.place?.trim()) info.push([['المكان', 'Location'], v.place.trim()]);
    }
  }
  const cost = number('cost', false, errors), pound = c === 'cash' && v.ccy === 'EGP';
  if (v.bought && !pound) { if (v.bought > TODAY) errors.bought = t(['التاريخ لسه ماجاش.', 'That date is in the future.']); else info.push([['تاريخ الشراء', 'Purchase date'], [0, 1].map(i => { const keep = l; l = i; const s = date(v.bought); l = keep; return s; })]); }
  if (info.length) a.info = info;
  const x = { id: 'u' + data.next, no: data.next, type: 'open', a: a.id, d: TODAY, at: TODAY, qty, price };
  if (cost && !pound) x.cost = cost;
  if (a.auto) delete x.price;
  const next = structuredClone(data); next.next++; next.assets.push(a); next.tx.push(x);
  return { errors, next, a, x, ok: !Object.keys(errors).length };
}
function assetPreview(c) {
  const r = readAsset(c); if (!r.ok) return waiting();
  const n = calculate(r.next), v = n.value(r.a.id), price = r.x.price || r.a.price, pound = c === 'cash' && form.v.ccy === 'EGP';
  const q0 = r.a.u === 'own' ? amount(r.x.qty * 100) + '%' : amount(r.x.qty);
  return `<div class="s">${t(r.a.u === 'own' ? ['قيمة نصيبك', 'Value of your share'] : ['القيمة دلوقتي', 'Value now'])}</div><div class="big" style="font-size:28px">${num(fmt(v))} <small>${cur()}</small></div>${pound ? '' : `<p class="s">${num(`${q0} × ${money(price)}`)}${r.a.auto ? ` ${t(['بسعر تجريبي، مش سعر السوق الحقيقي', 'at a sample price, not the real market price'])}` : ''}</p>`}${effect(n, r.x.cost ? line(['المكسب أو الخسارة', 'Gain or loss'], gain(v - r.x.cost, r.x.cost)) : '')}`;
}
views.addAsset = c => pounds(() => addAssetView(c), true);
const addAssetView = c => {
  if (!CATS[c]) return views.pickAsset();
  form ??= { kind: 'asset', c, v: { purity: c === 'silver' ? '999' : '21', shape: 'bars', ccy: 'EGP', kindOf: 'home', own: '100' } };
  return `<a class="back" href="#add-asset">${t(['غيّر النوع', 'Change type'])}</a><h1 style="margin-bottom:20px">${t(['أضف: ', 'Add: '])}${t(CATS[c][1])}</h1><form novalidate><div class="fields two">${ADD[c]()}</div><div style="margin-top:16px">${moreAsset(c)}</div><div class="preview" aria-live="polite">${assetPreview(c)}</div>${actions(t(['أضف الأصل', 'Add asset']), 'assets')}</form>`;
};

// ---- Record a transaction ---------------------------------------------
const accounts = () => data.assets.filter(a => isPound(a) && pos(a).count);
const names = x => x.map(a => [a.id, esc(t(a.n))]);
// Property goes last: it is the least likely thing to trade.
const things = () => held().filter(a => !isPound(a)).sort((a, b) => (a.c === 're') - (b.c === 're'));
const owned = () => names(things());
const CHOICES = {
  buy: () => names([...things(), ...sold()]), sell: owned, value: owned,
  deposit: () => names(data.assets.filter(a => a.c === 'cash' && pos(a).count)), withdraw: () => names(held().filter(a => a.c === 'cash')),
  transfer: () => names(held().filter(a => a.c === 'cash')), dividend: owned, interest: () => names(held()), fee: () => names(held()),
};
const outsideWord = { buy: ['فلوس من برّه محفظتك', 'Money from outside your portfolio'], repay: ['فلوس من برّه محفظتك', 'Money from outside your portfolio'], fee: ['فلوس من برّه محفظتك', 'Money from outside your portfolio'] };
const accountField = (label, type) => select('acct', label, [...names(accounts()), ['', t(outsideWord[type] || ['برّه محفظتك', 'Outside your portfolio'])]], { cls: 'full' });
const currencyFields = () => select('ccy', ['العملة', 'Currency'], Object.keys(CURRENCY).map(k => [k, t(CURRENCY[k])])) + (form.v.ccy !== 'EGP' ? input('rate', ['سعر الصرف بالجنيه', 'Rate in pounds']) : '');
const foreign = () => { const a = asset(form.v.a); return a && a.ccy && a.ccy !== 'EGP' ? a : null; };
const rateField = () => foreign() ? input('rate', PRICE_NAME[foreign().u]) : '';
const quantity = label => { const a = asset(form.v.a); return input('qty', a?.u === 'own' ? ['النسبة من الأصل كله %', 'Share of the whole, %'] : label, { hint: a && form.type === 'sell' ? t(['معاك ', 'You hold ']) + qtyText(a) : a && a.u !== 'own' ? t(UNIT[a.u]) : '' }); };

const RECORD = {
  buy: () => select('a', ['اشتريت من', 'What you bought'], CHOICES.buy(), { cls: 'full' }) + quantity(['الكمية', 'Quantity']) + input('amt', ['المبلغ كله', 'Total amount'], { hint: t(['من غير المصاريف.', 'Without fees.']) }) + currencyFields() + accountField(['دفعت من', 'Paid from'], 'buy') + input('fee', ['المصاريف بالجنيه (اختياري)', 'Fees in pounds (optional)']),
  sell: () => select('a', ['بعت من', 'What you sold'], CHOICES.sell(), { cls: 'full' }) + quantity(['الكمية', 'Quantity']) + input('amt', ['المبلغ كله', 'Total amount'], { hint: t(['قبل خصم المصاريف.', 'Before fees.']) }) + currencyFields() + accountField(['الفلوس راحت على', 'Money went to'], 'sell') + input('fee', ['المصاريف بالجنيه (اختياري)', 'Fees in pounds (optional)']),
  deposit: () => select('a', ['الحساب', 'Account'], CHOICES.deposit(), { cls: 'full' }) + input('amt', ['المبلغ', 'Amount'], { hint: t(UNIT[asset(form.v.a)?.u || 'EGP']) }) + rateField(),
  withdraw: () => select('a', ['الحساب', 'Account'], CHOICES.withdraw(), { cls: 'full' }) + input('amt', ['المبلغ', 'Amount'], { hint: t(UNIT[asset(form.v.a)?.u || 'EGP']) }) + rateField(),
  transfer: () => select('a', ['من', 'From'], CHOICES.transfer()) + select('to', ['إلى', 'To'], names(targets())) + input('amt', ['المبلغ', 'Amount'], { hint: t(UNIT[asset(form.v.a)?.u || 'EGP']) }),
  dividend: () => select('a', ['من أصل', 'From which asset'], CHOICES.dividend(), { cls: 'full' }) + input('amt', ['المبلغ', 'Amount']) + currencyFields() + accountField(['نزلت على', 'Paid into'], 'dividend'),
  interest: () => select('a', ['من أصل', 'From which asset'], CHOICES.interest(), { cls: 'full' }) + input('amt', ['المبلغ', 'Amount']) + currencyFields() + accountField(['نزلت على', 'Paid into'], 'interest'),
  fee: () => select('a', ['على أصل', 'For which asset'], CHOICES.fee(), { cls: 'full' }) + input('amt', ['المبلغ', 'Amount']) + currencyFields() + accountField(['دفعت من', 'Paid from'], 'fee'),
  value: () => { const a = asset(form.v.a); return select('a', ['الأصل', 'Asset'], CHOICES.value(), { cls: 'full' }) + input('price', a ? PRICE_NAME[a.u] : ['السعر', 'Price'], { hint: a ? `${t(['السعر الحالي ', 'Current price '])}${num(money(pos(a).price))}` : '' }); },
  borrow: () => input('name', ['اسم الالتزام', 'Name of the liability'], { kind: 'text', cls: 'full', hint: t(['مثلًا: قرض البنك', 'For example: bank loan']) }) + input('amt', ['المبلغ المتبقي عليك', 'Amount you owe']) + currencyFields() + accountField(['الفلوس دخلت على', 'Money went into'], 'borrow'),
  repay: () => select('debt', ['الالتزام', 'Liability'], openDebts().map(d => [d.id, esc(t(d.n))]), { cls: 'full', hint: debtOf(form.v.debt) ? `${t(['المتبقي ', 'Still owed '])}${num(money(R.debt[form.v.debt].bal))}` : '' }) + input('amt', ['اللي بيخصم من الأصل', 'Amount off the balance']) + input('fee', ['فوايد ومصاريف (اختياري)', 'Interest and fees (optional)']) + accountField(['دفعت من', 'Paid from'], 'repay'),
};
const targets = () => data.assets.filter(a => a.c === 'cash' && pos(a).count && a.id !== form.v.a && a.ccy === asset(form.v.a)?.ccy);
const openDebts = () => data.debts.filter(d => R.debt[d.id].bal > 0 || (form.editing && d.id === form.v.debt));

/** Fills the choices a type needs, keeping what still makes sense. */
function settle() {
  const v = form.v, type = form.type, first = CHOICES[type]?.() || [];
  if (CHOICES[type] && !first.some(o => o[0] === v.a) && !form.editing) v.a = first[0]?.[0];
  if (type === 'transfer' && !targets().some(a => a.id === v.to)) v.to = targets()[0]?.id;
  if (type === 'repay' && !openDebts().some(d => d.id === v.debt)) v.debt = openDebts()[0]?.id;
  if (v.acct === undefined) v.acct = type === 'borrow' ? '' : type === 'interest' && asset(v.a) && isPound(asset(v.a)) ? v.a : accounts()[0]?.id || '';
  v.ccy ||= 'EGP';
  if (foreign() && ['deposit', 'withdraw'].includes(type)) v.rate ||= String(pos(foreign()).price);
  else if (v.ccy !== 'EGP') v.rate ||= String(SAMPLE_PRICE[v.ccy]);
}

function readRecord() {
  const v = form.v, type = form.type, errors = {}, old = form.editing && data.tx.find(x => x.id === form.editing);
  const x = { ...(old || { id: 'u' + data.next, no: data.next, at: TODAY, type }), d: day(errors) };
  for (const k of ['acct', 'fee', 'ccy', 'rate', 'memo']) delete x[k];
  const next = structuredClone(data);
  const usesCurrency = ['buy', 'sell', 'dividend', 'interest', 'fee', 'borrow'].includes(type), a = asset(v.a);
  if (type === 'borrow') {
    const n = (v.name || '').trim(); if (!n) errors.name = t(['اكتب اسم.', 'Enter a name.']);
    if (old) next.debts.find(d => d.id === old.debt).n = n === t(debtOf(old.debt).n) ? debtOf(old.debt).n : [n, n];
    else { x.debt = 'd' + data.next; next.debts.push({ id: x.debt, n: [n, n] }); }
  } else if (type === 'repay') { if (!v.debt) errors.debt = t(['مفيش التزام مفتوح.', 'There is no open liability.']); x.debt = v.debt; }
  else { if (!a) errors.a = t(['اختار أصل.', 'Choose an asset.']); x.a = v.a; }
  if (['buy', 'sell', 'open'].includes(type)) { x.qty = number('qty', true, errors); if (x.qty && a?.u === 'own') x.qty = round(x.qty / 100, 6); }
  if (type === 'value') x.price = number('price', true, errors);
  else if (type === 'open') { const c = number('cost', false, errors); if (c) x.cost = c; else delete x.cost; if (x.price) x.price = number('price', true, errors); }
  else x.amt = number('amt', true, errors);
  if (type === 'transfer') { x.to = v.to; if (!v.to) errors.to = t(['محتاج حساب تاني بنفس العملة.', 'You need another account in the same currency.']); }
  if (['buy', 'sell', 'repay'].includes(type)) { const f = number('fee', false, errors); if (f) x.fee = f; }
  if ((usesCurrency || type === 'repay') && v.acct) x.acct = v.acct;
  const ccy = usesCurrency ? v.ccy : foreign() && ['deposit', 'withdraw', 'transfer'].includes(type) ? a.ccy : 'EGP';
  if (ccy !== 'EGP') { x.ccy = ccy; if (type !== 'transfer') x.rate = number('rate', true, errors); }
  if (v.memo?.trim()) x.memo = v.memo.trim();
  if (old) {
    const i = next.tx.findIndex(y => y.id === old.id), was = {}; for (const k of ['d', 'amt', 'qty', 'price', 'cost', 'fee', 'acct', 'ccy', 'rate', 'a', 'to', 'debt']) if (old[k] !== undefined) was[k] = old[k];
    x.edits = [...(old.edits || []), { at: TODAY, was }]; next.tx[i] = x;
  } else { next.next++; next.tx.push(x); }
  let result;
  if (!Object.keys(errors).length) {
    result = calculate(next);
    // Names in the message come from the current data, so a brand-new debt never appears here with a problem.
    if (result.problems.length) {
      const p = result.problems[0], k = type === 'value' ? 'price' : p.asset && p.asset === x.acct ? 'acct' : type === 'sell' && p.asset === x.a ? 'qty' : ['buy', 'open'].includes(type) && p.asset === x.a ? 'qty' : 'amt';
      errors[k] = p.tx.id === x.id
        ? p.debt ? t([`أكبر من المتبقي عليك: ${money(R.debt[p.debt].bal)}.`, `That is more than you owe: ${money(R.debt[p.debt].bal)}.`]) : t([`«${esc(t(asset(p.asset).n))}» مكانش فيه كفاية يوم ${date(x.d)}.`, `“${esc(t(asset(p.asset).n))}” did not have enough on ${date(x.d)}.`])
        : esc(problemText(p));
    }
  }
  const twin = !old && data.tx.some(y => !y.del && ['type', 'd', 'a', 'debt', 'amt', 'qty', 'price', 'to'].every(k => y[k] === x[k]));
  return { errors, next, x, result, twin, ok: !Object.keys(errors).length };
}

function recordPreview() {
  const { ok, result, x, twin, errors } = readRecord(), type = form.type;
  if (!result) return waiting();
  if (!ok) return form.errors ? waiting() : `<span class="err">${Object.values(errors)[0]}</span>`;
  const a = x.a && asset(x.a), p = a && result.pos[a.id]; let more = '';
  if (type === 'buy' && p.cost !== null && p.q) more += line(['متوسط التكلفة بعدها', 'Average cost after'], num(money(round(p.cost / p.q))));
  if (type === 'sell' && result.saleGain[x.id] !== undefined) more += line(['مكسب أو خسارة البيع', 'Gain or loss on the sale'], gain(result.saleGain[x.id], 0));
  if (type === 'sell') more += line(['هيتبقى معاك', 'You will still hold'], qtyText(a, p.q));
  if (type === 'value') more += line(['قيمة الأصل بعدها', 'Asset value after'], num(fmt(result.value(a.id))));
  if (x.acct) more += line([`رصيد ${esc(t(asset(x.acct).n))} بعدها`, `${esc(t(asset(x.acct).n))} after`], num(money(result.pos[x.acct].q)));
  if (x.debt) more += line(['المتبقي عليك', 'Still owed'], num(money(result.debt[x.debt].bal)));
  if (type === 'value' && pos(a).priceDate > x.d) more += `</dl><div class="note warn"><span>${t(['عندك سعر أحدث من التاريخ ده، فالقيمة الحالية مش هتتغير.', 'You have a newer price than this date, so today’s value won’t change.'])}</span></div><dl>`;
  const say0 = type === 'transfer' ? `<div class="note"><span>${t(['تحويل بين حساباتك: مش فلوس جديدة ولا مكسب.', 'A move between your own accounts: not new money, and not a gain.'])}</span></div>` : '';
  return effect(result, more) + say0 + (twin ? `<div class="note warn"><span>${t(['فيه معاملة زي دي بالظبط في نفس اليوم. اتأكد إنها مش متكررة.', 'An identical transaction exists on the same day. Check it isn’t a duplicate.'])}</span></div>` : '');
}

views.record = h => pounds(() => recordView(h), true);
const recordView = h => {
  if (!form) form = openRecord(h);
  if (!form) return views.transactions();
  if (form.kind === 'balance') return balanceView();
  settle();
  const type = form.type, missing = !form.editing && (CHOICES[type] ? !CHOICES[type]().length : type === 'repay' && !openDebts().length), fixed = form.editing || h.startsWith('price-'), back = form.editing ? 'tx-' + form.editing : h.startsWith('price-') ? 'asset-' + form.v.a : 'transactions';
  const title = form.editing ? t(['عدّل: ', 'Edit: ']) + typeName(type) : h.startsWith('price-') ? `${t(['حدّث سعر ', 'Update the price of '])}${esc(t(asset(form.v.a).n))}` : t(['سجّل معاملة', 'Record a transaction']);
  const openFields = () => { const a = asset(form.v.a), x = data.tx.find(y => y.id === form.editing); return quantity(['الكمية', 'Quantity']) + (x.price && !isPound(a) ? input('price', PRICE_NAME[a.u]) : '') + (isPound(a) ? '' : input('cost', ['دفعت فيه كام؟ (اختياري)', 'What did you pay? (optional)'])); };
  return `<a class="back" href="#${back}">${t(['رجوع', 'Back'])}</a><h1 style="margin-bottom:20px">${title}</h1><form novalidate>${fixed ? '' : `<div class="fields" style="margin-bottom:16px">${pick('type', ['حصل إيه؟', 'What happened?'], Object.keys(TYPES).map(k => [k, t(TYPES[k])]))}</div>`}
${missing ? `<div class="note"><span>${type === 'repay' ? t(['مفيش التزام عليك تسدده.', 'You have no liability to repay.']) : t(['لسه مفيش أصل مناسب للنوع ده.', 'You have no asset that fits this type yet.'])}</span></div><div class="act" style="margin-top:16px">${type === 'repay' ? link('new-borrow', t(['أضف التزام', 'Add a liability'])) : link('add-asset', t(['أضف أصل', 'Add an asset']))}</div></form>` : `<div class="fields two">${type === 'open' ? openFields() : RECORD[type]()}${input('d', ['التاريخ', 'Date'], { kind: 'date' })}${input('memo', ['ملاحظة (اختياري)', 'Note (optional)'], { kind: 'text' })}</div>
<div class="preview" aria-live="polite">${recordPreview()}</div>${actions(form.editing ? t(['احفظ التعديل', 'Save changes']) : t(['سجّل', 'Save']), back)}</form>`}`;
};

/** Opens the form named by the address: new-…, edit-…, price-… or balance-…. */
function openRecord(h) {
  const base = { kind: 'record', v: { d: TODAY } };
  if (h.startsWith('price-')) { const a = asset(h.slice(6)); return a && pos(a).count && !isPound(a) ? { ...base, type: 'value', v: { ...base.v, a: a.id } } : null; }
  if (h.startsWith('balance-')) { const a = asset(h.slice(8)); return a && isPound(a) ? { kind: 'balance', a: a.id, v: { d: TODAY } } : null; }
  if (h.startsWith('edit-')) {
    const x = data.tx.find(y => y.id === h.slice(5) && !y.del); if (!x) return null;
    const v = { ccy: 'EGP', ...x, acct: x.acct || '', name: x.type === 'borrow' ? t(debtOf(x.debt).n) : '' };
    for (const k of ['qty', 'amt', 'price', 'fee', 'cost', 'rate']) if (x[k] !== undefined) v[k] = String(k === 'qty' && asset(x.a).u === 'own' ? round(x[k] * 100, 4) : x[k]);
    return { kind: 'record', type: x.type, editing: x.id, v };
  }
  const rest = h.slice(4);
  if (TYPES[rest]) return { ...base, type: rest };
  const id = rest.replace(/^transaction-?/, ''), a = asset(id);
  return { ...base, type: a?.c === 'cash' ? 'deposit' : 'buy', v: { ...base.v, a: a?.id } };
}

// A changed pound balance is recorded as the deposit or withdrawal that explains it.
function readBalance() {
  const errors = {}, now = pos(asset(form.a)).q, x = readNumber(form.v.balance);
  if (x === null || Number.isNaN(x)) errors.balance = t(BAD);
  else if (x === now) errors.balance = t(['ده نفس الرصيد الحالي.', 'That is the balance already.']);
  const next = structuredClone(data), diff = round((x || 0) - now);
  next.tx.push({ id: 'u' + data.next, no: data.next, at: TODAY, d: TODAY, type: diff > 0 ? 'deposit' : 'withdraw', a: form.a, amt: Math.abs(diff), memo: t(['تعديل الرصيد', 'Balance update']) }); next.next++;
  return { errors, next, diff, ok: !Object.keys(errors).length };
}
function balancePreview() {
  const r = readBalance(); if (!r.ok) return waiting();
  return effect(calculate(r.next)) + `<div class="note"><span>${t(r.diff > 0 ? ['الفرق هيتسجل إيداع: ', 'The difference is recorded as a deposit: '] : ['الفرق هيتسجل سحب: ', 'The difference is recorded as a withdrawal: '])}${num(money(r.diff))} ${cur()}</span></div>`;
}
const balanceView = () => `<a class="back" href="#asset-${form.a}">${t(['رجوع', 'Back'])}</a><h1 style="margin-bottom:20px">${t(['عدّل رصيد ', 'Update the balance of '])}${esc(t(asset(form.a).n))}</h1><form novalidate><div class="fields">${input('balance', ['الرصيد دلوقتي', 'Balance now'], { hint: `${t(['المسجّل عندنا ', 'On record '])}${num(money(pos(asset(form.a)).q))}` })}</div><div class="preview" aria-live="polite">${balancePreview()}</div>${actions(t(['احفظ الرصيد', 'Save balance']), 'asset-' + form.a)}</form>`;

// ---- Events -----------------------------------------------------------
const read = () => form.kind === 'asset' ? readAsset(form.c) : form.kind === 'balance' ? readBalance() : readRecord();
const preview = () => pounds(previewInPounds, true);
const previewInPounds = () => form.kind === 'asset' ? assetPreview(form.c) : form.kind === 'balance' ? balancePreview() : recordPreview();
const redraw = focus => { form.open = !!$('details.more')?.open; refocus(focus); };

function wireForms() {
  const view = $('#view');
  view.addEventListener('input', e => {
    if (!form || !e.target.name) return;
    form.v[e.target.name] = e.target.value;
    if (form.errors?.[e.target.name]) { delete form.errors[e.target.name]; $('#e-' + e.target.name)?.remove(); e.target.removeAttribute('aria-invalid'); }
    if (e.target.tagName !== 'SELECT') $('.preview').innerHTML = preview();
  });
  view.addEventListener('change', e => {
    if (!form || e.target.tagName !== 'SELECT' || !e.target.name) return;
    if (['a', 'ccy'].includes(e.target.name)) delete form.v.rate;
    form.errors = null; redraw('#' + e.target.id);
  });
  view.addEventListener('click', e => {
    const b = e.target.closest('[data-pick]'); if (!b || !form) return;
    const { pick: k, value } = b.dataset;
    if (k === 'type') { form.type = value; delete form.v.acct; delete form.v.rate; } else form.v[k] = value;
    if (k === 'ccy') form.v.price = String(SAMPLE_PRICE[value] || '');
    form.errors = null; redraw(`[data-pick="${k}"][data-value="${value}"]`);
  });
  view.addEventListener('submit', e => {
    e.preventDefault(); if (!form) return;
    const r = pounds(read, true);
    if (!r.ok) {
      form.errors = r.errors; form.open = true; const hidden = ['cost', 'bought', 'own'].some(k => r.errors[k]);
      render(); if (hidden && $('details.more')) $('details.more').open = true;
      $('[aria-invalid=true]')?.focus(); return;
    }
    const where = form.kind === 'asset' ? 'asset-' + r.a.id : form.kind === 'balance' ? 'asset-' + form.a : form.editing ? 'tx-' + form.editing : location.hash.startsWith('#price-') ? 'asset-' + form.v.a : 'transactions';
    const text = form.kind === 'asset' ? t(['اتضاف الأصل', 'Asset added']) : form.editing ? t(['اتحفظ التعديل', 'Changes saved']) : t(['اتسجلت المعاملة', 'Transaction saved']);
    commit(r.next, text); location.hash = where;
  });
}
