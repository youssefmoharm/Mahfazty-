// What people do once they are inside. Prices in these journeys: gold 6,000 a pure gram, dollar 50, euro 55.
import assert from 'node:assert/strict';
import { writeFileSync } from 'node:fs';
import { allAtOnce, walk } from './walk.mjs';

export default async function journeys({ a, b, join, has, shot, day, owner, env, step, site, auth, main, copies, asked, newPhone }) {
  const { page } = a, form = page.locator('main form').last();
  const worth = async want => { await page.goto('/overview'); const s = await page.locator('.hero .big').innerText(); assert.ok(s.includes(want), `net worth is ${s}, expected ${want}`); };
  const pick = name => page.getByRole('button', { name, exact: true }).click(), save = () => form.locator('.act button.p').click();
  const fill = async values => { for (const [k, v] of Object.entries(values)) { const x = page.locator(`#f-${k}`); (await x.evaluate(e => e.tagName)) === 'SELECT' ? await x.selectOption(/^[0-9a-f-]{36}$|^[A-Z]{3}$|^$/.test(v) ? v : { label: v }) : await x.fill(v); } };
  const add = async (kind, picks, values) => { await page.goto(`/assets/new/${kind}`); await walk(page, values, picks); await save(); await page.waitForURL(/\/assets\/[0-9a-f-]{36}$/); return page.url().split('/').pop(); };
  const record = async (type, values) => { await page.goto(`/transactions/new?type=${type}`); await walk(page, values); await save(); await page.waitForURL(/\/transactions\/[0-9a-f-]{36}$/); return page.url().split('/').pop(); };
  const NAMES = /رخصة العربية|منى|عربية|شهادة البنك|جمعية الشغل|التوفير|المحفظة|دولارات|شقة المعادي|قرض البنك|العربية|ذهب عيار 21 مشغولات/g;
  /** Opens a page from “All tools”: its section first, then the page. */
  const tool = async href => { await page.goto('/tools'); const fold = page.locator('.folds details').filter({ has: page.locator(`a[href="${href}"]`) }); await fold.locator('summary').click(); await fold.locator(`a[href="${href}"]`).click(); };
  let gold, sale, first;

  await step('cash, gold and dollars add up', async () => {
    await allAtOnce(a.context, site, true); await page.goto('/assets/new/cash'); await save(); await page.locator('.err').first().waitFor(); await allAtOnce(a.context, site, false);
    await add('cash', [], { quantity: '١٠٠٬٠٠٠', name: 'التوفير' }); await worth('100,000');
    await page.goto('/assets/new/gold'); await walk(page, { quantity: '10', cost: '40000', acquiredOn: '2020-01-01' }, ['مشغولات']); await page.getByText('152,500').first().waitFor(); await shot(page, 'gold-form');
    gold = await add('gold', ['مشغولات'], { quantity: '10', cost: '40000', acquiredOn: '2020-01-01' }); await has(page, '52,500', '12,500', 'MetalCharts', 'المصنعية'); await worth('152,500');
    await add('cash', ['دولار'], { quantity: '1000', name: 'دولارات', cost: '48000' }); await worth('202,500');
    await add('real_estate', [], { name: 'شقة المعادي', price: '2000000', own: '50', cost: '900000' }); await worth('1,202,500');
  });
  await step('gold bought on a past day is split into metal and making charge', async () => {
    await allAtOnce(a.context, site, true); await page.goto('/assets/new/gold'); await pick('عيار 18'); await pick('جنيهات وعملات'); await fill({ quantity: '2' }); await save(); await page.locator('#e-cost').waitFor(); assert.match(page.url(), /new\/gold/);
    await fill({ cost: '11800', acquiredOn: '2025-11-11' }); await page.waitForFunction(() => document.querySelector('#f-dayPrice').value === '3750' && document.querySelector('#f-making').value === '4300'); await shot(page, 'gold-bought');
    await fill({ making: '1000' }); assert.equal(await page.inputValue('#f-dayPrice'), '5400'); await fill({ making: '' }); await pick('عيار 21');
    await fill({ cost: '8000' }); await page.getByText('اللي دفعته أقل من سعر المعدن').waitFor(); await shot(page, 'gold-short'); await fill({ cost: '9800' });
    await save(); await page.waitForURL(/\/assets\/[0-9a-f-]{36}$/); await has(page, '4,375', '8,750', '1,050', '9,800', '10,500', 'تقدير', 'currency-api'); await shot(page, 'gold-split');
    await allAtOnce(a.context, site, false); await page.getByRole('link', { name: 'عدّل بيانات الشرا' }).click(); await page.waitForURL('**/edit'); await fill({ making: '700' }); await shot(page, 'gold-edit'); await save(); await page.waitForURL(/transactions\/[0-9a-f-]{36}$/); await has(page, '700'); const tx = page.url();
    await page.getByRole('link', { name: /ذهب عيار 21/ }).click(); await page.waitForURL(/assets\//); await has(page, '4,550', '9,100', '700');
    // An asset saved before the price was required asks for it.
    await owner.query('update app.transactions set cost = null, making = null where id = $1', [tx.split('/').pop()]); await page.reload(); await page.getByRole('link', { name: 'اكتب سعر الشرا' }).waitFor(); await shot(page, 'gold-missing');
    await page.goto(tx); await page.getByRole('button', { name: 'احذف' }).click(); await page.getByRole('button', { name: 'أكّد الحذف' }).click(); await page.getByRole('button', { name: 'رجّع المعاملة' }).waitFor(); await worth('1,202,500');
  });
  await step('buying, selling, borrowing, repaying and moving money', async () => {
    await page.goto('/transactions'); first = await page.locator('main a[href^="/transactions/"]', { hasText: 'التوفير' }).first().getAttribute('href');
    await record('buy', { assetId: gold, quantity: '10', amount: '50000', accountId: 'التوفير' }); await worth('1,205,000');
    sale = await record('sell', { assetId: gold, quantity: '5', amount: '27000', accountId: 'التوفير' }); await has(page, '4,500'); await worth('1,205,750');
    await record('borrow', { name: 'قرض البنك', amount: '30000' }); await worth('1,175,750');
    await record('repay', { amount: '10000', accountId: 'التوفير' }); await worth('1,175,750');
    // The form remembers the dollars added last, so pounds are chosen again.
    await add('cash', ['جنيه'], { quantity: '1000', name: 'المحفظة' }); await worth('1,176,750');
    await record('transfer', { assetId: 'التوفير', toAssetId: 'المحفظة', amount: '5000' }); await has(page, 'مش بيتحسب فلوس جديدة'); await worth('1,176,750');
  });
  await step('selling more than you hold is refused', async () => {
    await page.goto('/transactions/new?type=sell'); await walk(page, { assetId: gold, quantity: '500', amount: '1' }); await page.locator('.err').first().waitFor(); assert.match(page.url(), /new/);
  });
  await step('editing, deleting and restoring keep a history', async () => {
    await page.goto(`/transactions/${sale}/edit`); await shot(page, 'edit'); await fill({ amount: '28000' }); await save(); await page.waitForURL(`**/transactions/${sale}`); await page.getByText('اتعدلت').waitFor(); await has(page, '27,000', '5,500'); await worth('1,177,750');
    await page.goto(`/transactions/${sale}`); await page.getByRole('button', { name: 'احذف' }).click(); await page.getByRole('button', { name: 'أكّد الحذف' }).click(); await page.getByRole('button', { name: 'رجّع المعاملة' }).waitFor(); await worth('1,176,000');
    await page.goto('/transactions?deleted=1'); await has(page, '28,000');
    await page.goto(`/transactions/${sale}`); await page.getByRole('button', { name: 'رجّع المعاملة' }).click(); await page.getByRole('button', { name: 'احذف' }).waitFor(); await worth('1,177,750');
    await page.goto(`/transactions/${sale}`); await has(page, 'اتحذفت', 'رجعت'); await shot(page, 'transaction');
    await page.goto(first); await page.getByRole('button', { name: 'احذف' }).click(); await page.getByRole('button', { name: 'أكّد الحذف' }).click(); await page.locator('.err').waitFor(); await worth('1,177,750');
  });
  await step('a price of your own replaces the market price until you go back', async () => {
    await page.goto(`/transactions/new?type=value&asset=${gold}`); await fill({ price: '5000' }); await save(); await page.waitForURL(`**/assets/${gold}`); await has(page, '75,000', 'سعر كتبته أنت'); await worth('1,174,000');
    await page.goto(`/assets/${gold}`); const back = page.getByRole('button', { name: 'ارجع لسعر السوق' }); await back.click(); await back.waitFor({ state: 'detached' }); await worth('1,177,750');
  });
  await step('daily records drive the chart and the change', async () => {
    const { rows: [me] } = await owner.query("select user_id from app.profiles where display_name = 'منى'");
    for (let i = 40; i > 0; i--) await owner.query("insert into app.snapshots (user_id, on_date, net_worth, total_assets, total_liabilities, contributed, categories, prices, missing) values ($1,$2,$3::numeric,$3,0,1000000,'{}',$4,'[]')", [me.user_id, day(-i), 1100000 + (40 - i) * 1800 + (i % 5) * 900, JSON.stringify({ USD: '49' })]);
    const r = await fetch(`${site}/api/cron/daily`, { headers: { authorization: `Bearer ${env.CRON_SECRET}` } }), out = await r.json(); assert.equal(out.snapshots.saved, 1, JSON.stringify(out)); console.log('     prices:', JSON.stringify(out.prices));
    const again = await (await fetch(`${site}/api/cron/daily`, { headers: { authorization: `Bearer ${env.CRON_SECRET}` } })).json(); assert.equal(again.snapshots.saved, 0);
    await page.goto('/overview'); await has(page, 'آخر أسبوع', 'آخر شهر'); await shot(page, 'overview-dark');
    await page.goto('/assets'); await has(page, 'قرض البنك', 'شقة المعادي'); await shot(page, 'assets'); await page.goto(`/assets/${gold}`); await shot(page, 'asset'); await page.goto('/transactions'); await shot(page, 'transactions');
  });
  await step('markets, analytics and alerts follow the prices, on a computer and a phone, in both languages', async () => {
    // A year of past prices, with a week nobody recorded.
    for (let i = 400; i > 0; i--) if (i < 100 || i > 107) for (const [s, p] of [['gold', 6000 - i * 4 + 150 * Math.sin(i / 9)], ['USD', 50 - i / 100]]) await owner.query("insert into app.day_prices (on_date, symbol, price, source) values ($1,$2,$3,'currency-api') on conflict do nothing", [day(-i), s, p.toFixed(4)]);
    await owner.query("insert into app.market_prices (symbol, price, source, observed_at) values ('gold', 5900, 'MetalCharts', now() - interval '25 hours')");
    assert.equal((await fetch(`${site}/api/cron/prices`)).status, 401); const r = await fetch(`${site}/api/cron/prices`, { headers: { authorization: `Bearer ${env.CRON_SECRET}` } }); const out = await r.json(); assert.equal(r.status, out.prices.saved.length ? 200 : 500); console.log('     hourly:', JSON.stringify(out));
    await page.goto('/analytics'); await has(page, 'مكسب'); await page.goto('/markets'); await has(page, '6,000.00', '5,250.00', '4,500.00', '+100.00', 'MetalCharts', 'شقة المعادي', 'مش بتتحدّث لوحدها');
    await page.locator('a.item', { hasText: 'عيار 21' }).click(); await page.waitForURL('**/markets/gold?k=875'); await has(page, '5,250.00', '+87.50', 'ذهب عيار 21'); assert.equal((await page.goto('/markets/nothing')).status(), 404);
    await page.goto('/analytics'); await has(page, 'الفلوس اللي حطيتها', 'أداء كل أصل', 'مش نصيحة استثمار', 'من غير تاريخ شرا'); await page.locator('a.pill', { hasText: '6 شهور' }).click(); await page.waitForURL('**/analytics?from=6m'); await page.locator('a.pill[aria-current=true]', { hasText: '6 شهور' }).waitFor();
    await page.goto('/alerts'); await has(page, 'عقارات'); await owner.query("update app.market_prices set observed_at = observed_at - interval '2 days' where symbol = 'gold'"); await page.reload(); await has(page, 'الدهب'); await page.goto('/markets'); await has(page, 'غير محدّث'); await shot(page, 'markets-old'); await owner.query("update app.market_prices set observed_at = observed_at + interval '2 days' where symbol = 'gold'");
    const size = page.viewportSize();
    for (const lang of ['ar', 'en']) for (const [name, width, height] of [['desktop', 1280, 900], ['phone', 375, 740]]) {
      await page.setViewportSize({ width, height });
      for (const [n, u] of [['markets', '/markets'], ['market', '/markets/gold?k=875'], ['analytics', '/analytics'], ['analytics-6m', '/analytics?from=6m'], ['alerts', '/alerts'], ['overview', '/overview'], ['asset', `/assets/${gold}`]]) {
        await page.goto(u); if ((await page.getAttribute('html', 'lang')) !== lang) { await page.setViewportSize({ width: 1280, height: 900 }); await page.click('button[name=lang]'); await page.locator(`html[lang=${lang}]`).waitFor(); }
        await shot(page, `new-${n}-${name}-${lang}`); assert.ok(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth), `${u} scrolls sideways on ${name} ${lang}`);
        if (lang === 'en') { const left = (await main(page)).replace(NAMES, '').match(/.*[\u0600-\u06ff].*/g); assert.equal(left, null, `Arabic left in ${u}: ${left}`); }
      }
    }
    await page.setViewportSize(size); await page.goto('/overview'); await page.setViewportSize({ width: 1280, height: 900 }); await page.click('button[name=lang]'); await page.locator('html[lang=ar]').waitFor();
  });
  await step('theme, language, base currency and hidden amounts', async () => {
    await page.goto('/overview'); await page.click('button[name=theme]'); await page.locator('html[data-theme=light]').waitFor(); await shot(page, 'overview-light');
    await page.setViewportSize({ width: 1280, height: 900 }); await page.click('button[name=lang]'); await page.locator('html[lang=en]').waitFor(); await has(page, 'Net worth', 'Total liabilities'); await shot(page, 'overview-en');
const left = (await main(page)).replace(NAMES, '').match(/.*[\u0600-\u06ff].*/g); assert.equal(left, null, `Arabic left in the English page: ${left}`);
    await page.goto('/settings'); await shot(page, 'settings'); await page.selectOption('#base', 'USD'); await page.click('main form button.p'); await page.getByText('Saved.').waitFor(); await page.goto('/overview'); await has(page, 'Converted at');
    await page.goto('/settings'); await page.check('#hide'); await page.click('main form button.p'); await page.getByText('Saved.').waitFor(); await page.goto('/overview'); await has(page, '••••'); await shot(page, 'hidden');
    const html = await page.content(); assert.ok(!html.includes('1177750') && !html.includes('1,177,750'), 'a hidden amount is still in the page');
  });
  await step('a session is renewed when its short-lived copy runs out', async () => {
    const left = (await a.context.cookies()).filter(c => !/session_data|local\./.test(c.name)); await a.context.clearCookies(); await a.context.addCookies(left);
    assert.equal((await page.goto('/assets')).status(), 200); assert.match(page.url(), /\/assets$/);
  });
  await step('a second person, on a phone, sees nothing of the first', async () => {
    const p = b.page; await p.goto('/'); await shot(p, 'phone-landing'); await join(p, 'karim@example.com', 'USD'); await has(p, 'محفظتك فاضية');
    assert.equal((await p.goto(`/assets/${gold}`)).status(), 404); assert.equal((await p.goto(`/transactions/${sale}`)).status(), 404); assert.equal((await p.goto(`/transactions/${sale}/edit`)).status(), 404);
    await p.goto('/transactions'); await has(p, 'لسه مفيش معاملات');
    const copy = await (await b.context.request.get('/api/export')).text(); assert.ok(!copy.includes('شقة المعادي') && copy.includes('karim'));
    assert.ok((await (await a.context.request.get('/api/export')).text()).includes('شقة المعادي'));
    await p.goto('/assets/new/cash'); await walk(p, { quantity: '5000', name: 'كاش' }); await p.locator('main form .act button.p').click(); await p.waitForURL(/assets\/[0-9a-f-]{36}$/);
    for (const u of ['/overview', '/assets', '/transactions', '/transactions/new', '/settings']) { await p.goto(u); await shot(p, `phone${u.replaceAll('/', '-')}`); assert.ok(await p.evaluate(() => document.documentElement.scrollWidth <= innerWidth), `${u} scrolls sideways on a phone`); }
  });
  await step('sign out, forgotten password, and back in', async () => {
    const p = b.page; await p.goto('/settings'); await p.getByRole('button', { name: 'تسجيل الخروج' }).click(); await p.waitForURL(`${site}/`); await p.goto('/overview'); assert.match(p.url(), /sign-in/);
    await p.goto('/forgot-password'); await p.fill('#email', 'karim@example.com'); await p.click('.fields button'); await p.waitForURL('**/reset-password?**');
    await p.fill('#code', auth.codes['karim@example.com']); await p.fill('#password', 'another long phrase'); await p.click('.fields button'); await p.waitForURL('**/sign-in?reset=1');
    await p.fill('#email', 'karim@example.com'); await p.fill('#password', 'a long pass phrase'); await p.click('.fields button'); await p.locator('.err').waitFor();
    await p.fill('#password', 'another long phrase'); await p.click('.fields button'); await p.waitForURL('**/overview');
    await p.goto('/settings'); await p.locator('summary', { hasText: 'كلمة السر' }).click(); await p.fill('#current', 'wrong wrong wrong'); await p.fill('#next', 'a third long phrase'); await p.getByRole('button', { name: 'غيّر كلمة السر' }).click(); await p.locator('.err').waitFor();
    await p.fill('#current', 'another long phrase'); await p.fill('#next', 'a third long phrase'); await p.getByRole('button', { name: 'غيّر كلمة السر' }).click(); await p.locator('.good').waitFor();
  });
  await step('when the database is out of reach, a page says so in both languages instead of a bare error', async () => {
    await owner.query('alter schema app rename to away');
    try { const p = await b.context.newPage(); assert.equal((await p.goto('/overview')).status(), 500); await p.locator('h1', { hasText: 'محفظتى مش بتفتح' }).waitFor(); assert.ok((await p.innerText('main')).includes('Your records are unchanged')); await p.close(); }
    finally { await owner.query('alter schema away rename to app'); }
  });
  await step('deleting an account removes that person’s records and nobody else’s', async () => {
    const p = b.page; await p.goto('/settings'); await p.getByText('امسح حسابي وكل بياناتي').click(); await p.fill('#password', 'wrong wrong wrong'); await p.getByRole('button', { name: 'امسح كل حاجة' }).click(); await p.locator('.err').waitFor();
    await p.fill('#password', 'a third long phrase'); await p.getByRole('button', { name: 'امسح كل حاجة' }).click(); await p.waitForURL('**/goodbye'); await p.goto('/overview'); assert.match(p.url(), /sign-in/);
    const { rows: [n] } = await owner.query('select (select count(*) from app.profiles)::int people, (select count(distinct user_id) from app.transactions)::int owners'); assert.deepEqual(n, { people: 1, owners: 1 });
  });
  await step('certificates and savings circles, on a computer and a phone', async () => {
    await page.goto('/settings'); await page.uncheck('#hide'); await page.selectOption('#base', 'EGP'); await page.click('main form button.p'); await page.getByText('Saved.').waitFor(); await page.setViewportSize({ width: 1280, height: 900 }); await page.click('button[name=lang]'); await page.locator('html[lang=ar]').waitFor();
    const net = async () => { await page.goto('/overview'); return Number((await page.locator('.hero .big').innerText()).replace(/[^\d]/g, '')); }, before = await net(), months = n => { const [y, m] = day(0).split('-').map(Number); return new Date(Date.UTC(y, m - 1 - n, 1)).toISOString().slice(0, 10); };
    await page.goto('/assets/new/savings'); await save(); await page.locator('.err').first().waitFor(); await fill({ name: 'شهادة البنك', principal: '10000', startsOn: months(4), rate1: '24' }); await page.getByText('7,200').waitFor(); await shot(page, 'certificate-form'); await save(); await page.waitForURL(/\/assets\/[0-9a-f-]{36}$/); const cert = page.url().split('/').pop();
    await has(page, '10,000', '24%', '200', 'العائد الجاي'); assert.equal(await net(), before + 10000);
    // Payments due after it was added are asked about; pretend it was added three months ago.
    await owner.query("update app.transactions set created_at = now() - interval '100 days' where asset_id = $1", [cert]); await page.goto(`/assets/${cert}`); await shot(page, 'certificate'); await page.getByRole('link', { name: 'سجّل إنه نزل' }).first().click(); await page.waitForURL(/type=interest/); assert.equal(await page.inputValue('#f-amount'), '200'); await save(); await page.waitForURL(/transactions\/[0-9a-f-]{36}$/); assert.equal(await net(), before + 10200);
    await page.goto(`/assets/${cert}/plan`); await page.waitForSelector('#f-rate1'); assert.equal(await page.inputValue('#f-rate1'), '24'); await pick('بتتغير كل سنة'); await fill({ rate1: '27', rate2: '22', rate3: '17' }); await save(); await page.waitForURL(`**/assets/${cert}`); await page.getByText('27% / 22% / 17%').waitFor();
    await page.goto('/assets/new/savings?kind=circle'); await fill({ name: 'جمعية الشغل', installment: '1000', members: '5', startsOn: months(2), turn: '3' }); await page.getByText('5,000').waitFor(); await shot(page, 'circle-form'); await save(); await page.waitForURL(/\/assets\/[0-9a-f-]{36}$/); const ring = page.url().split('/').pop();
    for (const n of [1, 2]) { await page.getByRole('button', { name: `سجّل القسط رقم ${n}` }).click(); if (n === 1) await shot(page, 'circle-step'); await fill({ accountId: 'التوفير' }); await page.locator('.act form button.p').click(); await page.getByText(`${n} / 5`).waitFor(); }
    assert.equal(await net(), before + 10200); await page.goto(`/assets/${ring}`); await shot(page, 'circle-before');
    await page.getByRole('button', { name: 'سجّل إني قبضت' }).click(); await fill({ accountId: 'التوفير' }); await page.locator('.act form button.p').click(); await page.getByText('ده اللي لسه عليك للجمعية').waitFor(); await has(page, '3,000'); assert.equal(await net(), before + 10200); await page.goto('/assets'); await has(page, 'جمعية الشغل', 'شهادة البنك'); await shot(page, 'assets-savings');
    const size = page.viewportSize(); for (const lang of ['ar', 'en']) { if (lang === 'en') { await page.setViewportSize({ width: 1280, height: 900 }); await page.click('button[name=lang]'); await page.locator('html[lang=en]').waitFor(); } for (const [w, h, n] of [[1280, 900, 'desktop'], [375, 740, 'phone']]) { await page.setViewportSize({ width: w, height: h }); for (const [k, u] of [['certificate', `/assets/${cert}`], ['circle', `/assets/${ring}`], ['circle-form', '/assets/new/savings?kind=circle'], ['certificate-form', '/assets/new/savings'], ['alerts2', '/alerts']]) { await page.goto(u); await shot(page, `s-${k}-${n}-${lang}`); assert.ok(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth), `${u} scrolls sideways`); if (lang === 'en') { const left = (await main(page)).replace(NAMES, '').match(/.*[\u0600-\u06ff].*/g); assert.equal(left, null, `Arabic left in ${u}: ${left}`); } } } }
    await page.setViewportSize(size); await page.goto(`/assets/${ring}`); await page.getByRole('button', { name: 'Clear this asset' }).click(); await page.getByRole('button', { name: 'Yes, clear it' }).click(); await page.waitForURL('**/assets'); await page.getByText('جمعية الشغل').first().waitFor({ state: 'detached' }); assert.equal(await net(), before + 13200);
    await page.goto(`/assets/${cert}`); await page.getByRole('button', { name: 'Clear this asset' }).click(); await page.getByRole('button', { name: 'Yes, clear it' }).click(); await page.waitForURL('**/assets');
  });
  // Opens each page on a phone and a computer in both languages; ends in Arabic on a computer.
  // What the person and the assistant wrote stays in the language it was written in.
  const everywhere = async pages => { const size = page.viewportSize(); for (const lang of ['en', 'ar']) { await page.goto('/overview'); if ((await page.locator('html').getAttribute('lang')) !== lang) { await page.setViewportSize({ width: 1280, height: 900 }); await page.click('button[name=lang]'); await page.locator(`html[lang=${lang}]`).waitFor(); } for (const [w, h, n] of [[1280, 900, 'desktop'], [375, 740, 'phone']]) { await page.setViewportSize({ width: w, height: h }); for (const [k, u] of pages) { await page.goto(u); await shot(page, `t-${k}-${n}-${lang}`); assert.ok(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth), `${u} scrolls sideways`); if (lang === 'en') { const own = await page.locator('.q, .words, .talk .card, .chips bdi, [dir=auto], .alert a bdi').allInnerTexts(), left = own.reduce((x, y) => x.replace(y, ''), await main(page)).replace(NAMES, '').match(/.*[\u0600-\u06ff].*/g); assert.equal(left, null, `Arabic left in ${u}: ${left}`); } } } } await page.setViewportSize(size); };
  await step('zakat follows the rules the person picks, and goals show how far along they are', async () => {
    await everywhere([['tools', '/tools'], ['zakat', '/zakat'], ['goals-empty', '/goals'], ['goal-form', '/goals/new'], ['steps-gold', '/assets/new/gold'], ['steps-tx', '/transactions/new'], ['assets-rows', '/assets'], ['transactions-rows', '/transactions'], ['kinds', '/assets/new']]);
    await tool('/zakat'); await page.waitForURL('**/zakat'); await has(page, 'النصاب النهارده', '446,250', 'مش فتوى'); await page.selectOption('#nisab', 'silver'); await page.fill('#since', '2025-01-01'); await page.selectOption('#dates', 'together'); await page.getByRole('button', { name: 'احفظ واحسب' }).click(); await page.waitForFunction(() => document.querySelector('#nisab')?.value === 'silver' && document.querySelector('#since')?.value === '2025-01-01');
    const box = page.locator('.pickrow input[type=checkbox]:checked').first(), id = await box.getAttribute('value'); await box.uncheck(); await page.getByRole('button', { name: 'احفظ واحسب' }).click(); await page.locator(`input[name=own-${id}]`).waitFor({ state: 'attached' }); assert.equal(await page.locator(`input[value="${id}"][name=pick]`).isChecked(), false); await page.locator(`input[value="${id}"][name=pick]`).check(); await page.getByRole('button', { name: 'احفظ واحسب' }).click(); await page.locator(`input[name=own-${id}]`).waitFor({ state: 'detached' });
    await page.goto('/goals'); await page.getByRole('link', { name: 'أضف هدف' }).click(); await page.waitForURL('**/goals/new'); await save(); await page.locator('.err').first().waitFor(); await fill({ name: 'عربية', target: '10000000' }); await page.fill('#f-dueOn', day(365)); await page.locator('.pickrow input').first().check(); await save(); await page.waitForURL('**/goals'); await has(page, 'عربية', '10,000,000', 'محتاج توفّر في الشهر');
    await everywhere([['goals', '/goals'], ['zakat2', '/zakat']]);
    await everywhere([['report', '/report']]); for (const lang of ['ar', 'en']) { const r = await page.request.get(`/api/report?month=${day(0).slice(0, 7)}&lang=${lang}`); assert.equal(r.headers()['content-type'], 'application/pdf'); const file = await r.body(); assert.equal(file.subarray(0, 5).toString(), '%PDF-'); if (process.env.SHOTS) writeFileSync(`${process.env.SHOTS}/report-${lang}.pdf`, file); }
    assert.equal((await page.request.get('/api/report?month=2020-01')).status(), 404);
    await page.goto('/goals'); await page.getByRole('link', { name: 'عدّل عربية' }).click(); await page.waitForURL(/goals\/[0-9a-f-]{36}/); await page.waitForSelector('#f-target'); await fill({ target: '1' }); await save(); await page.getByText('مبروك').waitFor(); await page.getByRole('link', { name: 'عدّل عربية' }).click(); await page.getByRole('button', { name: 'امسح الهدف' }).click(); await page.getByRole('button', { name: 'أكّد المسح' }).click(); await page.getByText('لسه مفيش أهداف').waitFor();
  });
  await step('invoice photos are saved for one person only, and a price alert fires once its price comes', async () => {
    await page.goto('/assets'); await page.locator('a.item', { hasText: 'ذهب' }).first().click(); await page.waitForURL(/assets\/[0-9a-f-]{36}$/); const gold = page.url();
    await page.locator('input[type=file]').setInputFiles({ name: 'x.txt', mimeType: 'text/plain', buffer: Buffer.from('not a picture') }); await page.getByText('مش صورة').waitFor();
    await page.locator('input[type=file]').setInputFiles({ name: 'invoice.png', mimeType: 'image/png', buffer: await page.screenshot() }); await page.locator('.photos img').waitFor(); await page.waitForFunction(() => document.querySelector('.photos img').naturalWidth > 0); const src = await page.locator('.photos img').getAttribute('src'), mine = await page.request.get(src), body = await mine.body();
    assert.deepEqual([...body.subarray(0, 3)], [0xff, 0xd8, 0xff]); assert.equal(copies.size, 1); const [[path, copy]] = [...copies]; assert.match(path, /^photos\/[0-9a-f-]{36}\.mhfp$/); assert.ok(!copy.includes(body.subarray(0, 40)), 'the copy is encrypted'); await shot(page, 'photos');
    const outside = await (await page.context().browser().newContext({ baseURL: site })).newPage(); assert.ok(!(await outside.request.get(src)).headers()['content-type'].startsWith('image')); await outside.context().close(); assert.equal((await page.request.post(`/api/photos?asset=${gold.split('/').pop()}`, { headers: { 'content-type': 'image/jpeg' }, data: body })).status(), 403);
    await everywhere([['photo-asset', gold], ['price-alerts', '/price-alerts']]); await page.goto(gold); await page.locator('.photos button').click(); await page.locator('dialog.photo[open] img').waitFor(); await shot(page, 'photo-open'); await page.getByRole('button', { name: 'امسحها' }).click(); await page.getByRole('button', { name: 'أكّد المسح' }).click(); await page.locator('.photos').waitFor({ state: 'detached' }); assert.equal((await page.request.get(src)).status(), 404); assert.equal((await owner.query('select 1 from app.photo_trash')).rowCount, 1);
    await page.goto('/price-alerts'); await fill({ what: 'الدولار', price: '50' }); await save(); await page.locator('.err').first().waitFor(); await fill({ price: '52' }); await save(); await page.getByText('مستنيين يطلع لـ 52 جنيه').waitFor(); const check = () => fetch(`${site}/api/cron/prices`, { headers: { authorization: 'Bearer test-cron' } }).then(r => r.json()); assert.equal((await check()).alerts.reached, 0);
    await owner.query("insert into app.market_prices (symbol, price, source, observed_at) values ('USD', '52.5', 'ExchangeRate-API', now() + interval '1 second')"); assert.equal((await check()).alerts.reached, 1); assert.equal((await check()).alerts.reached, 0); await page.goto('/alerts'); await has(page, 'الدولار وصل 52.5 جنيه'); await page.goto('/price-alerts'); await shot(page, 'price-alert'); await page.getByRole('button', { name: 'امسح تنبيه الدولار' }).click(); await page.getByText('لسه مفيش تنبيهات').waitFor(); await owner.query("delete from app.market_prices where price = 52.5");
  });
  await step('the assistant talks, keeps the conversation, and remembers across conversations', async () => {
    await page.goto('/tools'); await page.getByRole('link', { name: /المساعد/ }).click(); await page.waitForURL('**/assistant'); assert.equal(await page.locator('.askbar').count(), 0);
    await page.getByRole('button', { name: 'صافي ثروتي كام؟' }).click(); await page.locator('.turn .total').waitFor(); const worth = await page.locator('.turn .total').innerText(); assert.equal(asked.length, 0); await page.goto('/overview'); assert.ok(worth.includes((await page.locator('.hero .big').innerText()).match(/[\d,]{4,}/)[0]));
    await page.goto('/assistant'); await shot(page, 'chat-consent'); await page.locator('.agree input').check(); await page.getByRole('button', { name: 'موافق، ابدأ' }).click(); await page.locator('.askbar').waitFor(); await shot(page, 'chat-welcome'); { const z = page.viewportSize(); await page.setViewportSize({ width: 375, height: 740 }); await shot(page, 'chat-welcome-phone'); await page.setViewportSize(z); }
    const box = page.locator('.askbar textarea'), send = async text => { await box.fill(text); await page.getByRole('button', { name: 'ابعت' }).click(); await page.locator('.talk[aria-busy=false]').waitFor(); }, last = () => page.locator('.turn').last();
    await send('عندي دهب بكام وعليا كام؟'); await page.waitForURL(/assistant\/[0-9a-f-]{36}/); const first = page.url(), text = await last().innerText(); assert.match(text, /قيمة دهبك/); assert.ok(!text.includes('9,876,543'), 'an invented figure was shown'); assert.match(text, /شلت جملة/);
    await page.locator('.from summary').click(); await has(page, 'قيمة ذهب', 'اللي عليك', 'من سجلاتك'); await shot(page, 'chat-figures');
    await send('كلمني عن التاني'); assert.match(await last().innerText(), /أهلًا بيك/); assert.ok(asked.at(-1).messages.some(m => m.content?.includes('عندي دهب بكام')), 'the follow-up lost the conversation');
    for (const x of ['منى', 'mona', '@example.com']) assert.ok(!JSON.stringify(asked).includes(x), `${x} was sent out`);
    await send('افتكر إني بجمّع لمقدم شقة'); await has(page, 'هفتكر: بجمّع لمقدم شقة');
    for (const [q, said] of [['خلص الحد', 'وصلت لحدها'], ['عطل', 'مش بيرد دلوقتي']]) { await send(q); await last().locator('.err', { hasText: said }).waitFor(); }
    await page.goto(first); assert.equal(await page.locator('.talk .q').count(), 3); assert.match(await page.locator('.turn').first().innerText(), /قيمة دهبك/); await everywhere([['chat', first], ['chat-list', '/assistant/chats'], ['chat-memory', '/assistant/memory']]);
    await owner.query("update app.chats set updated_at = now() - interval '30 days'"); await owner.query("update app.chat_messages set created_at = now() - interval '30 days'");
    await page.goto('/assistant'); await page.getByRole('link', { name: /عندي دهب بكام/ }).waitFor(); await send('أهلًا'); assert.match(await last().innerText(), /فاكر إنك بتجمّع لشقة/); const second = page.url(); assert.notEqual(first, second); await send('اتكلمنا في إيه قبل كده؟'); assert.match(await last().innerText(), /مقدم شقة/);
    const before = asked.length, other = await b.page.request.post('/api/chat', { headers: { origin: site }, maxRedirects: 0, data: { chat: first.split('/').pop(), text: 'x' } }); assert.ok([307, 403, 404].includes(other.status()), `another person got ${other.status()}`); assert.equal(asked.length, before);
    await b.page.goto(first); assert.equal(await b.page.getByText('عندي دهب بكام').count(), 0);
    assert.equal((await page.request.post('/api/chat', { headers: { origin: 'https://evil.example' }, data: { text: 'x' } })).status(), 403);
    await page.goto('/assistant/memory'); await page.getByRole('button', { name: 'عدّل' }).click(); await page.locator('.filters input').fill('بجمّع لعربية'); await page.getByRole('button', { name: 'احفظ' }).click(); await page.getByText('بجمّع لعربية').waitFor(); await page.locator('.agree input').click(); await page.waitForTimeout(500);
    await page.goto('/assistant'); await send('أهلًا'); assert.ok(!JSON.stringify(asked.at(-1)).includes('عربية')); assert.match(asked.at(-1).messages[0].content, /turned off/);
    await page.goto('/assistant/memory'); await page.getByRole('button', { name: 'انسى دي' }).click(); await page.getByRole('button', { name: 'أكّد' }).click(); await page.getByText('لسه مش فاكر حاجة').waitFor(); await page.getByRole('button', { name: 'اسحب موافقتي' }).click(); await page.getByRole('button', { name: 'أكّد، ووقّف' }).click(); await page.getByRole('button', { name: 'اسحب موافقتي' }).waitFor({ state: 'detached' });
    await page.goto('/assistant/chats'); await page.getByRole('button', { name: 'امسح كل المحادثات' }).click(); await page.getByRole('button', { name: 'أكّد مسحها كلها' }).click(); await page.getByText('لسه مفيش محادثات').waitFor(); assert.equal((await owner.query('select 1 from app.chat_messages')).rowCount, 0); await page.goto('/assistant'); assert.equal(await page.locator('.askbar').count(), 0);
  });
  await step('one add button, filters that apply at once, and the language in settings', async () => {
    const size = page.viewportSize(), html = l => page.locator(`html[lang=${l}]`).waitFor(), links = ['/quick', '/assets/new', '/transactions/new', '/transactions/new?type=borrow', '/import'];
    for (const [w, h, n, bar] of [[1280, 900, 'desktop', '.side'], [375, 740, 'phone', '.tabs']]) {
      await page.setViewportSize({ width: w, height: h }); await page.goto('/overview');
      for (const href of links) { await page.locator(bar).getByRole('button', { name: 'إضافة' }).click(); const menu = page.locator('dialog[open]'); await menu.waitFor(); if (href === links[0]) await shot(page, `add-${n}`); await menu.locator(`a[href="${href}"]`).click(); await page.waitForURL(`**${href}`); assert.equal(await page.locator('dialog[open]').count(), 0); }
      await page.locator(bar).getByRole('button', { name: 'إضافة' }).click(); await page.keyboard.press('Escape'); await page.locator('dialog[open]').waitFor({ state: 'detached' });
      await page.goto('/transactions'); await page.locator('.filters select').first().selectOption({ index: 1 }); await page.waitForURL(/\/transactions\?.+=./); await shot(page, `filtered-${n}`);
      await page.goto('/settings'); await page.locator('.pick button[name=lang][value=en]').click(); await html('en'); await page.locator('.pick button[name=lang][value=ar]').click(); await html('ar');
      await page.goto('/overview'); assert.equal(await page.locator('.top button[name=lang]').isVisible(), n === 'desktop');
    }
    for (const u of ['/transactions', '/markets', '/analytics', '/settings']) { await tool(u); await page.waitForURL(`**${u}`); }
    await page.setViewportSize(size);
  });
  await step('the search finds pages, assets and questions, and the tabs lead around a section', async () => {
    const size = page.viewportSize(), finder = page.locator('dialog.finder'), before = asked.length;
    for (const [w, h, n, open] of [[1280, 900, 'desktop', () => page.keyboard.press('/')], [375, 740, 'phone', () => page.locator('.top').getByRole('button', { name: 'دوّر أو اسأل' }).click()]]) {
      await page.setViewportSize({ width: w, height: h }); await page.goto('/overview'); await page.locator('.hero .big').waitFor(); await page.waitForTimeout(300);
      await open(); await finder.waitFor(); await shot(page, `find-${n}`); await finder.locator('input').fill('الزكاه'); await shot(page, `find-typed-${n}`); await page.keyboard.press('Enter'); await page.waitForURL('**/zakat'); assert.equal(await finder.count(), 0);
      await open(); await finder.locator('input').fill('ذهب عيار'); await page.keyboard.press('ArrowDown'); await page.keyboard.press('Enter'); await page.waitForURL(/assets\/[0-9a-f-]{36}/);
      await open(); await finder.locator('input').fill('أنا كسبان كام؟'); await finder.getByRole('button', { name: /اسأل المساعد/ }).click(); await page.waitForURL('**/assistant'); await page.locator('.chat').waitFor();
      await page.goto('/assets'); if (n === 'phone') { assert.equal(await page.locator('.sectabs > :visible').count(), 4); await page.locator('.sectabs').getByRole('button', { name: 'المزيد' }).click(); await page.locator('dialog[open]').getByRole('link', { name: /تقويم الفلوس/ }).click(); } else await page.locator('.sectabs').getByRole('link', { name: 'المواعيد' }).click(); await page.waitForURL('**/calendar'); const tab = page.locator('.sectabs [aria-current=page]'); await tab.filter({ hasText: 'المواعيد' }).waitFor(); const b = await tab.boundingBox(); assert.ok(b.x >= 0 && b.x + b.width <= w, 'the open tab is in view');
    }
    for (const u of ['/assets', '/analytics', '/week', '/goals', '/what-if']) { await page.goto(u); assert.ok(await page.locator('.sectabs').evaluate(e => e.scrollWidth <= e.clientWidth), `the tabs of ${u} do not fit a phone`); }
    assert.equal(asked.length, before, 'a question was sent before the person pressed send');
    await page.goto('/overview'); const big = page.locator('.hero .big'); await page.getByRole('button', { name: 'اخفي المبالغ' }).click(); await big.filter({ hasText: '••••' }).waitFor(); await page.getByRole('button', { name: 'اظهر المبالغ' }).click(); await big.filter({ hasNotText: '••••' }).waitFor();
    await page.setViewportSize(size);
  });
  await step('a chart shows the value and the trade of any day, by mouse, finger and keyboard', async () => {
    await page.goto('/overview'); const plot = page.locator('.worthchart .plot'), tip = plot.locator('.tip'), box = await plot.boundingBox(); assert.equal(await page.locator('.worthchart .ranges button').count(), 4);
    await page.mouse.move(box.x + 60, box.y + 90); await tip.waitFor(); const early = await tip.innerText(); await page.mouse.move(box.x + box.width - 60, box.y + 90); assert.notEqual(await tip.innerText(), early); await shot(page, 'chart-tip'); await page.mouse.move(5, 5); await tip.waitFor({ state: 'detached' });
    await plot.locator('.slider').focus(); await page.keyboard.press('ArrowLeft'); await tip.waitFor(); assert.match(await plot.locator('.slider').getAttribute('aria-valuetext'), /\d.*: .*\d/); assert.ok((await page.locator('.worthchart path.bought').count()) > 0, 'purchases are marked');
    await page.goto('/assets'); await page.locator('a.item', { hasText: 'ذهب' }).first().click(); await page.waitForURL(/assets\/[0-9a-f-]{36}$/); await page.locator('.plot path.sold').first().waitFor(); await page.locator('.marks .sold').waitFor(); await shot(page, 'chart-marks');
  });
  await step('a row slides aside to be deleted, and what was just done can be taken back', async () => {
    const net = async () => { await page.goto('/overview'); return page.locator('.hero .big .n').innerText(); }, was = await net(), undo = page.getByRole('button', { name: 'تراجع' }), size = page.viewportSize();
    await add('cash', ['جنيه'], { quantity: '777', name: 'كاش' }); await undo.click(); await page.waitForURL('**/assets'); await page.getByText('رجعت زي ما كانت').waitFor(); assert.equal(await net(), was);
    await record('withdraw', { assetId: 'التوفير', amount: '250' }); assert.notEqual(await net(), was); await page.goto('/transactions'); const row = page.locator('.swipe', { hasText: '250 جنيه' }).first(); await row.hover(); await shot(page, 'row-hover'); await row.getByRole('button', { name: /^احذف/ }).click(); await undo.waitFor(); await shot(page, 'undo'); await row.waitFor({ state: 'detached' }); assert.equal(await net(), was);
    await page.goto('/transactions?deleted=1'); assert.equal(await page.locator('.swipe').count(), 0); await page.goto('/transactions');
    const p = await newPhone({ hasTouch: true, isMobile: true, storageState: await a.context.storageState() }); await p.page.goto('/transactions'); const first = p.page.locator('.swipe').first(), red = first.locator('.red'); assert.ok((await red.boundingBox()).x < 0, 'the buttons wait off the side'); await first.evaluate(e => e.scrollTo({ left: -e.scrollWidth })); await p.page.waitForFunction(() => document.querySelector('.swipe .red').getBoundingClientRect().left >= 0); await shot(p.page, 'row-swiped'); assert.ok(await p.page.evaluate(() => document.documentElement.scrollWidth <= innerWidth));
    await red.click(); await p.page.getByRole('button', { name: 'تراجع' }).click(); await p.page.getByText('رجعت زي ما كانت').waitFor(); await p.context.close(); assert.equal(await net(), was);
    // A typed price stops following the market; taking it back goes back to it.
    await page.goto(`/transactions/new?type=value&asset=${gold}`); await fill({ price: '5100' }); await save(); await undo.click(); await page.getByText('رجعت زي ما كانت').waitFor(); assert.equal(await net(), was); assert.equal((await owner.query('select price_mode from app.assets where id = $1', [gold])).rows[0].price_mode, 'market'); await page.setViewportSize(size);
  });
  await step('forms ask one question at a time, remember the last choices, and can show everything', async () => {
    await page.goto('/assets/new/gold'); assert.equal(await page.locator('.pick [aria-pressed=true]', { hasText: 'عيار 21' }).count(), 1); await pick('التالي'); await pick('التالي'); await page.locator('#e-quantity').waitFor(); await page.fill('#f-quantity', '3'); await shot(page, 'steps-2'); await pick('التالي'); await page.locator('#f-acquiredOn').waitFor(); await pick('رجوع'); assert.equal(await page.inputValue('#f-quantity'), '3');
    await walk(page, { acquiredOn: '2025-11-11', cost: '14000' }); await has(page, 'راجع واحفظ', 'المصنعية'); await shot(page, 'steps-review'); await pick('كل الأسئلة في صفحة واحدة'); assert.equal(await page.inputValue('#f-cost'), '14000'); await page.waitForTimeout(500); await page.goto('/transactions/new'); await page.locator('#f-date').waitFor(); await pick('سؤال سؤال'); await page.locator('.stepcount').waitFor(); await page.waitForTimeout(500);
  });
  await step('the comfort mode enlarges the text and keeps to the essentials, on this device', async () => {
    const size = page.viewportSize(), wide = () => page.evaluate(() => document.documentElement.scrollWidth <= innerWidth), toggle = async on => { await page.goto('/settings'); await page.getByRole('switch', { name: 'الوضع المريح' }).click(); await page.locator(`[role=switch][aria-checked=${on}]`).waitFor(); };
    await toggle(true); for (const [w, h, n] of [[1280, 900, 'desktop'], [375, 740, 'phone']]) { await page.setViewportSize({ width: w, height: h }); for (const u of ['/overview', '/assets', '/analytics', '/tools', '/settings', '/transactions', '/assets/new/gold', '/assistant', '/calendar']) { await page.goto(u); await shot(page, `comfort${u.replaceAll('/', '-')}-${n}`); assert.ok(await wide(), `${u} scrolls sideways in comfort mode on ${n}`); } }
    await page.goto('/overview'); assert.equal(await page.locator('.worthchart, .worth .changes').count(), 0); assert.equal(await page.locator('[data-card=week]').count(), 0); await page.setViewportSize({ width: 1280, height: 900 }); assert.equal(await page.locator('.side .navgroup a').count(), 5);
    await page.goto('/analytics'); const plot = page.locator('.plot').first(), box = await plot.boundingBox(); await plot.scrollIntoViewIfNeeded(); const at = await plot.boundingBox(); await page.mouse.move(at.x + at.width - 12, at.y + 60); await plot.locator('.tip').waitFor(); const line = await plot.locator('svg > path').last().boundingBox(); assert.ok(Math.abs(line.x - (at.x + at.width - 12)) < 30, 'the line is under the pointer'); assert.ok(box);
    await toggle(false); await page.setViewportSize(size);
  });
  await step('the real return shows its source and its date', async () => {
    await everywhere([['inflation-empty', '/inflation']]); for (const [y, v] of [[2019, 288.6], [2020, 303.1], [2021, 318.9], [2022, 363.3], [2023, 486.3], [2024, 623.8], [2025, 711.6]]) await owner.query("insert into app.inflation (source, month, value) values ('World Bank', make_date($1, 7, 1), $2)", [y, v]);
    await tool('/inflation'); await page.waitForURL('**/inflation'); await has(page, 'متوسط سنة 2025', 'البنك الدولي', 'المكسب الحقيقي', 'لو دهب', 'النقد بالجنيه'); await everywhere([['inflation', '/inflation']]);
  });
  await step('installments, rent and own dates meet in the calendar, and are recorded from there', async () => {
    await owner.query("update app.transactions set occurred_on = occurred_on - 40 where type = 'borrow'");
    await page.goto('/debts'); await page.getByRole('link', { name: 'اكتب القسط' }).first().click(); await page.waitForURL(/debts\/[0-9a-f-]{36}/); const debt = page.url();
    await fill({ installment: '5000', startsOn: day(-20), rate: '24', earlyFee: '1' }); await save(); await page.getByText('فايدة فاضلة').waitFor(); await has(page, 'القسط الجاي', 'فايدة فاضلة', 'ميعادها جه'); await page.locator('#e-more').fill('5000'); await has(page, 'توفير في الفايدة'); await shot(page, 'debt');
    await page.goto('/property'); await page.locator('summary', { hasText: 'عقد الإيجار' }).first().click(); await fill({ rent: '9000', startsOn: day(5), increase: '10' }); await save(); await page.getByText('الإيجار الجاي').waitFor(); await has(page, 'الإيجار الجاي', 'متوقع السنة الجاية');
    await page.goto('/calendar'); await fill({ title: 'رخصة العربية', onDate: day(3), every: 'كل سنة', amount: '900' }); await page.getByRole('button', { name: 'ضيفه للتقويم' }).click(); await page.locator('.alert', { hasText: 'رخصة العربية' }).waitFor(); await has(page, 'قسط قرض البنك', 'إيجار شقة المعادي', 'ميعاده جه ولسه ما اتسجلش');
    const file = await page.request.get('/api/calendar'), ics = (await file.text()).replaceAll('\r\n ', ''); assert.match(file.headers()['content-type'], /text\/calendar/); assert.ok(ics.includes('رخصة العربية') && !ics.includes('9000'));
    await everywhere([['calendar', '/calendar'], ['debts', '/debts'], ['debt', debt], ['property', '/property'], ['tools', '/tools']]);
    await page.goto('/calendar'); await page.getByRole('link', { name: 'سجّله' }).first().click(); await page.getByRole('heading', { name: 'سجّل قسط' }).waitFor(); await fill({ accountId: '' }); await page.getByRole('button', { name: 'سجّل', exact: true }).click(); await page.waitForURL('**/debts/**').catch(async e => { await shot(page, 'failed'); throw new Error(`${e.message}\n${await main(page)}`); }); assert.equal(await page.getByText('ميعادها جه').count(), 0);
    await page.goto('/property'); await page.getByRole('link', { name: 'سجّل إيجار' }).first().click(); await page.getByRole('heading', { name: /إيجار شقة المعادي/ }).waitFor(); await fill({ accountId: '' }); await page.getByRole('button', { name: 'سجّل', exact: true }).click(); await page.waitForURL('**/property'); await has(page, '9,000');
  });
  await step('selling gold and moving prices are tried without changing anything', async () => {
    const count = async () => (await owner.query('select count(*) as n from app.transactions')).rows[0].n, before = await count(), worth = async () => (await page.locator('.total').first().innerText());
    await page.goto('/assets'); await page.locator('a.item', { hasText: 'ذهب' }).first().click(); await page.getByRole('link', { name: 'لو بعته؟' }).click(); await page.waitForURL('**/sell'); const full = await worth(); await page.locator('#s-cut').fill('2'); assert.notEqual(await worth(), full); await has(page, 'خصم المحل', 'مش نصيحة'); await shot(page, 'sell'); const sell = page.url();
    await page.goto('/what-if'); const now = await worth(); await page.locator('#w-gold').fill('-10'); assert.notEqual(await worth(), now); await page.locator('#w-monthly').fill('1000'); await has(page, 'التوفير', 'افتراض'); await shot(page, 'what-if'); await everywhere([['sell', sell], ['what-if', '/what-if']]); assert.equal(await count(), before);
  });
  await step('a file of assets is checked first, added at once, and can be taken back', async () => {
    const send = (name, text) => page.setInputFiles('input[type=file]', { name, mimeType: 'text/csv', buffer: Buffer.from(text) }), count = async () => (await owner.query('select count(*)::int as n from app.assets')).rows[0].n, before = await count();
    await page.setViewportSize({ width: 1280, height: 900 }); await page.goto('/import'); await send('x.pdf', 'x'); await page.getByText('الملف لازم يكون').waitFor(); await send('x.csv', 'x'); await page.getByText('مالقيناش جدول').waitFor();
    await send('أصولي.csv', 'أصولي\nالنوع;الاسم;الكمية;العيار;العملة;دفعت كام;السعر دلوقتي;تاريخ الشرا\nأسهم;سهم تجربة;100;;;8,000;95;01/06/2025\nدهب;;٥;عيار 21;;20000;;13/02/2025\nأسهم;سهم ناقص;10;;;;50;\nنقد;التوفير;5;;;;;\nأسهم;سهم تجربة;100;;;8,000;95;01/06/2025\n');
    await page.getByText('ناقصهم بيانات: 1').waitFor(); await has(page, 'شكله موجود عندك', 'مكرر جوه الملف', 'ضيف لمحفظتي (2)', '9,500'); await shot(page, 'import');
    await page.locator('#r2-cost').fill('400'); await page.getByRole('button', { name: 'ضيف لمحفظتي (3)' }).waitFor(); await everywhereImport();
    await page.getByRole('button', { name: 'ضيف لمحفظتي (3)' }).click(); await page.getByText('اتضافت لمحفظتك: 3').waitFor(); assert.equal(await count(), before + 3); await page.getByText('أصول موجودة منه: 3').waitFor();
    await page.goto('/assets'); await has(page, 'سهم تجربة', 'سهم ناقص'); await page.goto('/import');
    await page.getByRole('button', { name: 'الغي الاستيراد' }).click(); await page.getByRole('button', { name: 'أيوه، امسح اللي جه منه' }).click(); await page.getByText('أصول موجودة منه').waitFor({ state: 'detached' }); assert.equal(await count(), before);
    const book = new URL('./holdings.xlsx', import.meta.url).pathname; await page.setInputFiles('input[type=file]', book); await page.getByText('Test share').first().waitFor(); await has(page, 'ضيف لمحفظتي (2)', '1 يونيو 2025');
    const got = page.waitForEvent('download'); await page.getByRole('button', { name: 'نزّل ملف مثال' }).click(); assert.match((await got).suggestedFilename(), /\.csv$/);
    async function everywhereImport() { for (const [w, h, n] of [[375, 740, 'phone'], [1280, 900, 'desktop']]) { await page.setViewportSize({ width: w, height: h }); assert.ok(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth), 'the page is wider than the screen'); await shot(page, `t-import-${n}`); } }
  });
  await step('one sentence, typed or spoken, fills in the form and saves nothing by itself', async () => {
    const sizes = [[375, 740, 'phone'], [1280, 900, 'desktop']], count = async () => (await owner.query('select count(*)::int as n from app.transactions')).rows[0].n, before = await count(), sent = asked.length, say = async s => { await page.locator('#q-text').fill(s); await page.getByRole('button', { name: 'املى البيانات' }).click(); };
    await page.goto('/quick'); await say('اشتريت 5 جرام دهب عيار 21 بـ 30,000 من التوفير'); await page.locator('#f-quantity').waitFor(); assert.deepEqual([await page.inputValue('#f-quantity'), await page.inputValue('#f-cost'), await page.inputValue('#f-acquiredOn')], ['5', '30000', day(0)]); assert.equal(await page.getByRole('button', { name: 'عيار 21', exact: true }).getAttribute('aria-pressed'), 'true'); await has(page, 'مش هتخصم من حسابك');
    for (const [w, h, n] of sizes) { await page.setViewportSize({ width: w, height: h }); assert.ok(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth), 'the page is wider than the screen'); await shot(page, `t-quick-${n}`); }
    await say('خدت من عمي سبعة جرام وكام'); await page.getByText('مافهمناش الجملة').waitFor(); assert.equal(asked.length, sent, 'a sentence was sent before the person agreed'); await shot(page, 'quick-agree');
    await page.getByRole('button', { name: 'قولها بصوتك' }).click(); await page.locator('.agree input').check(); await page.getByRole('button', { name: 'شغّلها' }).click(); await page.getByText('الخصوصية').waitFor();
    await say('خدت من عمي سبعة جرام وكام'); await page.locator('#f-cost').waitFor(); assert.equal(await page.inputValue('#f-cost'), '33000'); assert.ok(!JSON.stringify(asked.slice(sent)).includes('التوفير'), 'account names were sent');
    await page.getByRole('button', { name: 'قولها بصوتك' }).click(); await page.waitForTimeout(600); await page.getByRole('button', { name: 'بنسمعك' }).click(); await page.locator('#f-amount').waitFor(); assert.equal(await page.inputValue('#f-amount'), '700'); assert.ok(asked.at(-1).sound > 1000); assert.equal(await count(), before);
    await page.getByRole('button', { name: 'سجّل', exact: true }).click(); await page.waitForURL(/transactions\/[0-9a-f-]{36}$/); assert.equal(await count(), before + 1); await owner.query('delete from app.transactions where id = $1', [page.url().split('/').pop()]);
    await page.goto('/quick'); await page.getByText('الخصوصية').click(); await page.getByRole('button', { name: 'وقّف الصوت' }).click(); await page.getByText('الخصوصية').waitFor({ state: 'detached' });
  });
  await step('the inheritance file says where the papers are, and only its owner gets it', async () => {
    await page.goto('/legacy'); await page.locator('#l-people').fill('المحامي: أ. سامي\nأختي منى'); await page.getByLabel(/شقة المعادي/).fill('درج المكتب، الملف الأزرق'); await page.locator('#l-notes').fill('المفاتيح مع البواب.\n\nالإيجار بيتدفع أول الشهر.'); await page.getByRole('button', { name: 'احفظ' }).click(); await page.getByRole('button', { name: 'محفوظ' }).waitFor();
    await page.reload(); assert.equal(await page.getByLabel(/شقة المعادي/).inputValue(), 'درج المكتب، الملف الأزرق');
    for (const [w, h, n] of [[375, 740, 'phone'], [1280, 900, 'desktop']]) { await page.setViewportSize({ width: w, height: h }); assert.ok(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth), 'the page is wider than the screen'); await shot(page, `t-legacy-${n}`); }
    for (const [lang, amounts] of [['ar', 'yes'], ['en', 'no']]) { const r = await page.request.get(`/api/legacy?lang=${lang}&amounts=${amounts}`); assert.equal(r.headers()['content-type'], 'application/pdf'); const file = await r.body(); assert.equal(file.subarray(0, 5).toString(), '%PDF-'); if (process.env.SHOTS) writeFileSync(`${process.env.SHOTS}/legacy-${lang}.pdf`, file); }
    const other = await fetch(`${site}/api/legacy`, { redirect: 'manual' }); assert.ok(other.status >= 300 && other.status < 500, 'the file opened without signing in');
  });
  await step('someone in the family sees the chosen asset only, until sharing stops', async () => {
    await page.goto('/sharing'); await everywhere([['sharing-empty', '/sharing'], ['sharing-new', '/sharing/new']]); await page.goto('/sharing/new'); await fill({ email: 'Sara@example.com' }); await save(); await page.locator('.err').first().waitFor(); await page.locator('.pickrow', { hasText: 'التوفير' }).locator('input').check(); await page.locator('.agree input').check(); await save(); await page.waitForURL('**/sharing'); await has(page, 'sara@example.com', 'لسه ما قبلش');
    // This address is not on the private test's list; the invitation alone lets it in.
    const g = (await newPhone()).page; await join(g, 'sara@example.com'); await g.goto('/sharing'); await has(g, 'بيدعوك'); await shot(g, 'phone-invited'); await g.getByRole('button', { name: 'اقبل الدعوة' }).click(); await g.waitForURL(/sharing\/[0-9a-f-]{36}$/); await has(g, 'التوفير', 'منى'); await shot(g, 'phone-shared');
    const html = await g.content(); for (const x of ['شقة المعادي', 'قرض البنك', 'المحفظة</b>', 'دولارات']) assert.ok(!html.includes(x), `${x} reached the family member`);
    for (const u of [`/assets/${gold}`, '/sharing/00000000-0000-4000-8000-000000000000']) assert.equal((await g.goto(u)).status(), 404); await g.goto('/overview'); await has(g, 'محفظتك فاضية');
    await page.goto('/sharing'); await has(page, 'قبل الدعوة'); await everywhere([['sharing', '/sharing']]); await g.goto('/sharing'); const link = await g.getByRole('link', { name: 'افتح' }).getAttribute('href'); assert.equal((await page.goto(link)).status(), 404);
    await page.goto('/sharing'); await page.getByRole('button', { name: 'وقّف المشاركة' }).click(); await page.getByRole('button', { name: 'أكّد الإيقاف' }).click(); await page.getByText('مش بتشارك حاجة مع حد').waitFor(); assert.equal((await g.goto(link)).status(), 404); await g.goto('/sharing'); await has(g, 'مفيش حد بيشارك معاك');
  });
  await step('one asset can be cleared from its own page, and what it was linked to keeps its value', async () => {
    await page.goto('/assets');
    await add('cash', [], { quantity: '700', name: 'محفظة مؤقتة' }); const count = async () => (await owner.query('select count(*)::int n from app.assets')).rows[0].n, before = await count();
    await page.goto('/assets'); await page.locator('a.item', { hasText: 'محفظة مؤقتة' }).click(); await page.getByRole('heading', { name: 'محفظة مؤقتة' }).waitFor();
    await page.getByRole('button', { name: 'امسح الأصل ده' }).click(); await page.locator('dialog.ask[open]').waitFor(); await shot(page, 'clear-one'); await page.getByRole('button', { name: 'لأ، سيبه' }).click(); await page.locator('dialog.ask[open]').waitFor({ state: 'detached' }); assert.equal(await count(), before);
    await page.getByRole('button', { name: 'امسح الأصل ده' }).click(); await page.getByRole('button', { name: 'أيوه، امسحه' }).click(); await page.waitForURL('**/assets'); await page.getByText('محفظة مؤقتة').waitFor({ state: 'detached' }); assert.equal(await count(), before - 1);
  });
  await step('clearing all assets is asked right there on the assets page, on a phone and a computer, in both languages', async () => {
    const size = page.viewportSize();
    for (const [lang, word] of [['en', 'Clear all assets'], ['ar', 'امسح كل الأصول']]) for (const [name, width, height] of [['phone', 375, 700], ['desktop', 1280, 800]]) {
      await page.setViewportSize({ width, height }); await page.goto('/assets');
      if ((await page.locator('html').getAttribute('lang')) !== lang) { await page.setViewportSize({ width: 1280, height: 900 }); await page.click('button[name=lang]'); await page.locator(`html[lang=${lang}]`).waitFor(); }
      const button = page.getByRole('button', { name: word, exact: true }), at = await button.boundingBox(), area = await page.locator('main').boundingBox(); assert.ok(at.y < 250 && at.x + at.width > area.x + area.width - 60, `${name} ${lang}: the button is at the top right`);
      await button.click(); await page.locator('dialog.ask[open]').waitFor(); assert.match(page.url(), /\/assets$/); await shot(page, `clear-${name}-${lang}`); await page.keyboard.press('Escape'); await page.locator('dialog.ask[open]').waitFor({ state: 'detached' });
    }
    await page.setViewportSize(size); await page.goto('/assets'); await page.getByRole('button', { name: 'امسح كل الأصول', exact: true }).click(); await page.getByRole('button', { name: 'أيوه، امسح كل أصولي' }).click(); await page.getByText('لسه مفيش أصول').waitFor(); await has(page, 'لسه مفيش أصول', 'قرض البنك'); await worth('−15,400');
    const { rows: [n] } = await owner.query('select (select count(*) from app.assets)::int assets, (select count(*) from app.snapshots)::int days, (select count(*) from app.liabilities)::int debts'); assert.deepEqual(n, { assets: 0, days: 0, debts: 1 });
    await add('cash', [], { quantity: '1000', name: 'كاش' }); await page.goto('/settings'); await page.getByRole('button', { name: 'امسح كل الأصول', exact: true }).click(); await page.locator('dialog.ask input[type=checkbox]').check(); await page.getByRole('button', { name: 'أيوه، امسح كل أصولي' }).click(); await page.waitForURL('**/assets'); await page.getByText('مفيش التزامات').waitFor();
  });
}
