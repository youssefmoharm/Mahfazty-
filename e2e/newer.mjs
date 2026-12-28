// The guided start, the personal home page, the weekly summary, the explanations, two-step login, reports and the public demo.
// Prices here are the ones set in run.mjs: gold 6,000 a pure gram and the dollar 50.
import assert from 'node:assert/strict';
import { createHmac } from 'node:crypto';
import { createRequire } from 'node:module';
import { walk } from './walk.mjs';

const ABC = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ234567';
/** What an authenticator app would show, written apart from the app's own code. */
function totp(secret, step) {
  const bits = [...secret].map(c => ABC.indexOf(c).toString(2).padStart(5, '0')).join(''), key = Buffer.from(bits.match(/.{8}/g).map(b => parseInt(b, 2))), n = Buffer.alloc(8); n.writeBigUInt64BE(BigInt(step));
  const h = createHmac('sha1', key).update(n).digest(), at = h.at(-1) & 15; return String((h.readUInt32BE(at) & 0x7fffffff) % 1e6).padStart(6, '0');
}

export default async function newer({ person, join, has, shot, day, owner, step, site, main }) {
  const s = await person(), { page } = s, pick = name => page.getByRole('button', { name, exact: true }).click(), box = page.locator('dialog[open]');
  const flat = async (p, name) => assert.ok(await p.evaluate(() => document.documentElement.scrollWidth <= innerWidth), `${name} scrolls sideways at ${p.viewportSize().width}`);
  const speak = async (p, lang) => { if ((await p.getAttribute('html', 'lang')) !== lang) { const z = p.viewportSize(); await p.setViewportSize({ width: 1280, height: 900 }); await p.click('button[name=lang]'); await p.locator(`html[lang=${lang}]`).waitFor(); await p.setViewportSize(z); } };
  /** Each page in both languages, on a computer and a phone: nothing off the side, and no Arabic left on the English page. */
  const everywhere = async (p, pages, names = /$^/g) => { for (const lang of ['en', 'ar']) { for (const [w, h, n] of [[1280, 900, 'desktop'], [375, 740, 'phone']]) for (const [k, u] of pages) { await p.goto(u); await speak(p, lang); await p.setViewportSize({ width: w, height: h }); await shot(p, `n-${k}-${n}-${lang}`); await flat(p, u); if (lang === 'en') { const left = (await main(p)).replace(/العربية|عربية/g, '').replace(names, '').match(/.*[\u0600-\u06ff].*/g); assert.equal(left, null, `Arabic left in ${u}: ${left}`); } } } await p.setViewportSize({ width: 1280, height: 900 }); };

  await step('anyone can try the demo, and nothing they do there is sent', async () => {
    const v = await person(), p = v.page, posts = []; p.on('request', r => { if (r.method() === 'POST') posts.push(r.url()); });
    await p.goto('/'); await p.getByRole('link', { name: 'جرّبها من غير حساب' }).click(); await p.waitForURL('**/demo'); await has(p, 'محفظة تجريبية', 'ملخص الأسبوع', 'ماذا لو؟');
    const worth = async () => Number((await p.locator('.demo .hero .big').innerText()).replace(/[^\d]/g, '')), was = await worth(); assert.ok(was > 0);
    await p.locator('.demo .hero .big .why').click(); await p.locator('dialog[open]').getByText('MetalCharts').waitFor(); await shot(p, 'n-demo-why'); await p.keyboard.press('Escape'); await p.locator('dialog[open]').waitFor({ state: 'detached' });
    await p.getByRole('button', { name: 'جرّب تضيف أصل' }).click(); await p.locator('.starts button').first().click(); await p.fill('#f-quantity', '50000'); await p.getByRole('button', { name: 'التالي' }).click(); await p.getByRole('button', { name: 'ضيفه للتجربة' }).click(); await p.getByText('اتضاف، والأرقام').waitFor(); assert.equal(await worth(), was + 50000);
    await p.locator('#w-gold').fill('20'); await p.getByRole('button', { name: 'رجّع المثال' }).click(); assert.equal(await worth(), was); assert.deepEqual(posts, [], 'the demo sent something');
    await p.setViewportSize({ width: 375, height: 740 }); for (const u of ['/', '/demo']) { await p.goto(u); await flat(p, u); await shot(p, `n-out${u.replace('/', '-')}-phone-ar`); }
    await p.setViewportSize({ width: 1280, height: 900 }); await p.click('button[name=lang]'); await p.locator('html[lang=en]').waitFor(); for (const u of ['/', '/demo']) { await p.goto(u); await shot(p, `n-out${u.replace('/', '-')}-desktop-en`); const left = (await main(p)).replace('العربية', '').match(/.*[\u0600-\u06ff].*/g); assert.equal(left, null, `Arabic left in ${u}: ${left}`); }
    await v.context.close();
  });
  await step('a new person records gold in three explained steps and lands on their net worth', async () => {
    await join(page, 'salma@example.com'); await has(page, 'محفظتك فاضية', 'عندك إيه من دول؟'); await everywhere(page, [['guide', '/overview']]);
    const t = Date.now(); await page.goto('/overview'); await page.locator('.starts button', { hasText: 'دهب' }).click(); await has(page, 'الوزن والعيار عشان'); await pick('التالي'); await page.locator('#e-quantity').waitFor(); assert.equal(await page.locator('.guide .err').count(), 3);
    await page.fill('#f-quantity', '٢٠'); await page.fill('#f-cost', '90000'); await page.fill('#f-acquiredOn', day(-20)); await shot(page, 'n-guide-2'); await pick('التالي'); await has(page, '105,000', '15,000', 'MetalCharts', '875 / 1000'); await shot(page, 'n-guide-3');
    await pick('عدّل'); assert.equal(await page.inputValue('#f-cost'), '90000'); await pick('التالي'); await pick('احفظ وشوف ثروتي'); await page.waitForURL('**/overview?first=1'); await has(page, 'أول أصل اتسجل', '105,000'); await shot(page, 'n-first'); assert.ok(Date.now() - t < 60_000);
  });
  await step('any main figure opens its sum, its price and the time of that price', async () => {
    await page.goto('/overview'); await page.locator('.hero .big .why').click(); await box.waitFor(); for (const w of ['إجمالي أصولك', '105,000', '6,000 جنيه', 'MetalCharts', 'اتحدّث']) assert.ok((await box.innerText()).includes(w), w); await shot(page, 'n-why');
    await page.keyboard.press('Escape'); await box.waitFor({ state: 'detached' }); assert.ok(await page.evaluate(() => document.activeElement.classList.contains('why')), 'the keyboard goes back to the figure');
    for (const u of ['/assets', '/analytics', '/markets/gold?k=875']) { await page.goto(u); await page.locator('main .why').first().click(); await box.waitFor(); assert.ok((await box.locator('.whysum div').count()) > 0, u); await page.keyboard.press('Escape'); }
    await page.goto('/assets'); await page.locator('a.item').first().click(); await page.waitForURL(/assets\/[0-9a-f-]{36}/); await page.locator('.hero .big .why').click(); await box.getByText('875 / 1000').waitFor(); await page.keyboard.press('Escape');
  });
  await step('several prices are typed on one page and saved once', async () => {
    for (const [kind, name, n, p, c] of [['stocks', 'سهم أول', '100', '80', '7000'], ['funds', 'صندوق أول', '10', '250', '2000']]) { await page.goto(`/assets/new/${kind}`); await walk(page, { name, quantity: n, price: p, cost: c }); await page.locator('main form .act button.p').click(); await page.waitForURL(/assets\/[0-9a-f-]{36}$/); }
    await page.goto('/prices'); await pick('احفظ الأسعار'); await page.locator('.err').waitFor(); await page.getByLabel('سهم أول').fill('٩٠'); await page.getByLabel('صندوق أول').fill('x'); await pick('احفظ الأسعار'); await page.locator('.f .err').waitFor(); assert.equal((await owner.query("select 1 from app.transactions where type = 'value' and price = 90")).rowCount, 0, 'all or nothing');
    await page.getByLabel('صندوق أول').fill('260'); await pick('احفظ الأسعار'); await page.locator('.good').waitFor(); await page.waitForFunction(() => [...document.querySelectorAll('.priceform input')].map(i => i.placeholder).join() === '90,260'); await page.goto('/overview'); await has(page, '116,600');
    await everywhere(page, [['prices', '/prices']], /سهم أول|صندوق أول/g);
  });
  await step('the week is told in sentences, with the reason', async () => {
    await page.goto('/week'); await has(page, 'تاني يوم'); const { rows: [me] } = await owner.query("select user_id from app.profiles where display_name = 'salma'");
    for (let i = 21; i > 0; i--) await owner.query("insert into app.snapshots (user_id, on_date, net_worth, total_assets, total_liabilities, contributed, categories, prices, missing) values ($1,$2,$3::numeric,$3,0,105000,$4,$5,'[]')", [me.user_id, day(-i), 101500 - i * 100, JSON.stringify({ gold: { value: String(101500 - i * 100), put: '105000', income: '0' } }), JSON.stringify({ gold: String(5800 - i * 5), USD: '49' })]);
    await page.goto('/overview'); await has(page, 'ملخص الأسبوع', 'ثروتك زادت', 'أكتر حاجة كسّبتك: ذهب', 'لأن جرام الدهب'); await shot(page, 'n-overview'); await page.goto('/week'); assert.equal(await page.locator('details').count(), 2); await page.locator('details summary').first().click(); await everywhere(page, [['week', '/week'], ['home', '/overview']], /سهم أول|صندوق أول|ذهب عيار 21 مشغولات/g);
  });
  await step('the home page keeps the cards and the order someone chose', async () => {
    const order = () => page.locator('.home [data-card]').evaluateAll(l => l.sort((a, b) => a.style.order - b.style.order).map(e => e.dataset.card)); assert.deepEqual(await order(), ['next', 'week', 'alerts', 'split', 'recent']);
    await everywhere(page, [['arrange', '/overview/edit']]); await page.goto('/overview'); await page.getByRole('link', { name: 'رتّب الصفحة' }).click(); await page.waitForURL('**/overview/edit');
    await page.getByRole('checkbox', { name: /أسعار النهارده/ }).check(); await page.getByRole('checkbox', { name: /خطوتك الجاية/ }).uncheck(); const up = page.getByRole('button', { name: 'حرّك «توزيع أصولك» لفوق' }); for (let i = 0; i < 4; i++) await up.click(); assert.equal(await up.isDisabled(), true); await page.waitForFunction(() => document.activeElement.id === 'down-split');
    await pick('احفظ'); await page.waitForURL('**/overview'); await page.locator('[data-card=prices]').waitFor(); assert.deepEqual(await order(), ['split', 'week', 'alerts', 'health', 'recent', 'prices']); await page.reload(); assert.equal(await page.locator('[data-card=next]').count(), 0);
    await page.setViewportSize({ width: 375, height: 740 }); const tops = await page.locator('.home [data-card]').evaluateAll(l => l.map(e => [e.dataset.card, e.getBoundingClientRect().top]).sort((a, b) => a[1] - b[1]).map(x => x[0])); assert.deepEqual(tops, ['split', 'week', 'alerts', 'health', 'recent', 'prices']); await shot(page, 'n-home-mine-phone'); await page.setViewportSize({ width: 1280, height: 900 });
    await page.goto('/overview/edit'); for (const c of await page.locator('.arrange input:checked').all()) await c.isChecked(); await page.locator('.arrange input').evaluateAll(l => l.forEach(i => i.checked && i.click())); await pick('احفظ'); await page.waitForURL('**/overview'); await has(page, 'خبّيت كل الكروت'); await page.goto('/overview/edit'); await pick('ارجع للترتيب الأصلي'); await page.waitForURL('**/overview'); await page.locator('[data-card=next]').waitFor();
  });
  await step('a report leaves from any page, and only the people who run the app read it', async () => {
    await page.goto('/assets'); await page.locator('a.item').first().click(); await page.waitForURL(/assets\/[0-9a-f-]{36}/); const report = page.getByRole('button', { name: 'بلّغ عن مشكلة أو اقترح' }); await report.click(); await box.getByRole('button', { name: 'ابعت' }).click(); await box.locator('.err').waitFor();
    await box.getByRole('button', { name: 'رقم شكله غلط' }).click(); await box.locator('textarea').fill('الرقم ده غريب'); await box.locator('.agree input').check(); await shot(page, 'n-report'); await box.getByRole('button', { name: 'ابعت' }).click(); await box.getByText('هنرد عليك').or(box.getByText('ونرد عليك')).waitFor(); await box.getByRole('button', { name: 'تمام' }).click();
    const { rows: [r] } = await owner.query('select kind, page, email from app.feedback'); assert.deepEqual(r, { kind: 'number', page: '/assets/…', email: 'salma@example.com' }); assert.equal((await page.goto('/feedback')).status(), 404);
    const o = await person(); await join(o.page, 'owner@example.com'); await o.page.goto('/settings'); await o.page.getByRole('link', { name: 'بلاغات المستخدمين' }).click(); await o.page.waitForURL('**/feedback'); await has(o.page, 'الرقم ده غريب', 'مفتوح (1)'); await shot(o.page, 'n-inbox'); await o.page.getByRole('button', { name: 'خلص' }).click(); await o.page.getByRole('button', { name: 'افتحه تاني' }).waitFor(); await o.context.close();
  });
  await step('two-step login asks every other device, and a device can be signed out from here', async () => {
    const other = await person({ viewport: { width: 390, height: 844 } }), p = other.page, now = () => Math.floor(Date.now() / 30000), enter = async (password = 'a long pass phrase') => { await p.goto('/sign-in'); await p.fill('#email', 'salma@example.com'); await p.fill('#password', password); await p.click('.fields button'); };
    await enter(); await p.waitForURL('**/overview');
    await page.goto('/settings/security'); await has(page, 'الجهاز ده'); assert.equal(await page.getByRole('button', { name: /سجّل خروج/ }).count(), 1); await page.getByRole('link', { name: 'شغّله' }).click(); await page.locator('.qr').waitFor(); await everywhere(page, [['setup', '/settings/security?setup=1']]);
    const secret = (await page.locator('code.secret').innerText()).replace(/\s/g, ''); await page.fill('#code', '000000'); await pick('شغّل الدخول بخطوتين'); await page.locator('.err').waitFor(); const used = now(); await page.fill('#code', totp(secret, used)); await pick('شغّل الدخول بخطوتين'); await page.locator('.spare li').first().waitFor(); const codes = await page.locator('.spare li').allInnerTexts(); assert.equal(codes.length, 10); await shot(page, 'n-codes'); await pick('حفظتهم'); await page.getByText('فاضل معاك 10').waitFor();
    const { rows: [f] } = await owner.query('select secret from app.second_factors'); assert.ok(!f.secret.includes(secret), 'the secret is stored encrypted');
    // The other device was already in, and is asked now. So is every way into someone's records.
    await p.goto('/overview'); await p.waitForURL('**/second-step'); await shot(p, 'n-second-phone'); for (const u of ['/assets', '/settings/security', '/transactions/new', '/start']) { await p.goto(u); assert.match(p.url(), /second-step/, u); } for (const u of ['/api/export', '/api/report', '/api/calendar', '/api/legacy']) assert.ok(!(await (await other.context.request.get(u)).text()).includes('سهم أول'), u);
    await p.goto('/second-step'); await p.fill('#code', totp(secret, used)); await p.click('.fields button'); await p.locator('.err').waitFor(); await p.fill('#code', codes[0].toUpperCase()); await p.click('.fields button'); await p.waitForURL('**/overview'); await page.reload(); await page.getByText('فاضل معاك 9').waitFor();
    // A used recovery code never works again, and five wrong tries close the door for a while, even to the right code.
    await page.getByRole('button', { name: /سجّل خروج/ }).first().click(); await page.waitForFunction(() => document.querySelectorAll('.alert').length === 1); await p.goto('/assets'); assert.match(p.url(), /sign-in/);
    // Each try waits for its own answer, so the message on screen is never the one from the try before.
    const tryCode = async c => { await p.fill('#code', c); await Promise.all([p.waitForResponse(r => r.request().method() === 'POST'), p.click('.fields button')]); await p.locator('.fields button:not([disabled])').waitFor(); };
    await enter(); await p.waitForURL('**/second-step'); for (const c of [codes[0], '111111', '222222', '333333', '444444']) { await tryCode(c); await p.locator('.err').waitFor(); }
    await tryCode(codes[1]); assert.ok(p.url().endsWith('/second-step')); await p.getByText('استنى نص ساعة').waitFor(); await owner.query("update app.second_factors set locked_until = now() - interval '1 second'"); await p.fill('#code', codes[1]); await p.click('.fields button'); await p.waitForURL('**/overview');
    // Changing the password signs the other device out and leaves this one in, without a new code.
    await page.goto('/settings'); await page.locator('summary', { hasText: 'كلمة السر' }).click(); await page.fill('#current', 'a long pass phrase'); await page.fill('#next', 'a brand new phrase'); await pick('غيّر كلمة السر'); await page.locator('.good').waitFor(); await page.goto('/assets'); assert.match(page.url(), /assets$/); await p.goto('/assets'); assert.match(p.url(), /sign-in/);
    await everywhere(page, [['security', '/settings/security']]); await page.goto('/settings/security'); await page.getByText('وقّف الدخول بخطوتين').click(); await page.fill('#off-code', codes[2]); await pick('وقّفه'); await page.getByRole('link', { name: 'شغّله' }).waitFor(); await enter('a brand new phrase'); await p.waitForURL('**/overview'); await other.context.close();
    const copy = await (await s.context.request.get('/api/export')).text(); assert.ok(copy.includes('الرقم ده غريب') && !copy.includes('second_factors'));
  });
  await step('every page passes the automatic accessibility rules, in both themes', async () => {
    const axe = createRequire(import.meta.url).resolve('axe-core'), bad = [];
    // Cards settle into place first, so colours are read as people see them.
    const still = p => p.evaluate(() => Promise.all(document.getAnimations().filter(a => a.timeline === document.timeline && a.effect?.getComputedTiming().iterations !== Infinity).map(a => a.finished.catch(() => {}))));
    const look = async (p, u, name) => { await p.goto(u); await still(p); await p.addScriptTag({ path: axe }); const r = await p.evaluate(() => window.axe.run(document, { runOnly: ['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa', 'wcag22aa'], resultTypes: ['violations'] })); for (const v of r.violations) bad.push(`${u} ${name}: ${v.id}: ${v.nodes.slice(0, 3).map(n => `${n.target.join(' ')} (${n.any[0]?.message ?? ''})`).join(' | ')}`); };
    await page.goto('/assets'); const asset = await page.locator('a.item').first().getAttribute('href');
    const pages = ['/overview', '/overview/edit', '/week', '/prices', '/settings/security', '/settings', '/assets', asset, '/transactions', '/transactions/new', '/assets/new/gold', '/markets', '/markets/gold', '/analytics', '/alerts', '/tools', '/zakat', '/goals', '/inflation', '/report', '/sharing', '/calendar', '/debts', '/property', '/what-if', '/import', '/quick', '/legacy', '/price-alerts', '/assistant'];
    for (const theme of ['dark', 'light']) { await page.goto('/overview'); if ((await page.getAttribute('html', 'data-theme')) !== theme) { await page.click('button[name=theme]'); await page.locator(`html[data-theme=${theme}]`).waitFor(); } await page.setViewportSize(theme === 'dark' ? { width: 1280, height: 900 } : { width: 375, height: 740 }); for (const u of pages) await look(page, u, theme); await page.setViewportSize({ width: 1280, height: 900 }); }
    const v = await person({ viewport: { width: 375, height: 740 } }); for (const u of ['/', '/demo', '/sign-in', '/sign-up', '/forgot-password']) await look(v.page, u, 'outside'); await v.context.close();
    assert.deepEqual(bad, []);
  });
  await s.context.close();
}
