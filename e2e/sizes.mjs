// Every page at every common screen width: nothing scrolls sideways, is cut off, is too small to read or to tap, or jumps while it loads.
import assert from 'node:assert/strict';
import { walk } from './walk.mjs';

export const WIDTHS = [320, 360, 375, 390, 414, 430, 768, 1024, 1280, 1440, 1920];
/** Runs in the page. Returns what is wrong with it at the width it has now. */
const inspect = () => {
  const bad = [], seen = e => { const r = e.getBoundingClientRect(), s = getComputedStyle(e); return r.width > 1 && r.height > 1 && s.visibility !== 'hidden' && s.opacity !== '0' && !e.closest('.sr, [hidden], dialog:not([open])') && e.checkVisibility(); };
  const name = e => `${e.tagName.toLowerCase()}.${e.className?.baseVal ?? e.className} “${(e.innerText ?? e.value ?? '').trim().slice(0, 30)}”`, within = e => { for (let p = e.parentElement; p; p = p.parentElement) if (/auto|scroll|hidden|clip/.test(getComputedStyle(p).overflowX) && p !== document.body && !p.matches('.main')) return true; return false; };
  if (document.documentElement.scrollWidth > innerWidth) bad.push('scrolls sideways');
  const zoom = Number(getComputedStyle(document.body).zoom) || 1;
  for (const e of document.querySelectorAll('body *')) {
    if (!seen(e) || e.closest('svg')) continue;
    const r = e.getBoundingClientRect(), s = getComputedStyle(e), words = [...e.childNodes].some(n => n.nodeType === 3 && n.data.trim());
    if ((r.right > innerWidth + 1 || r.left < -1) && !within(e) && !e.closest('.shapes, .skip')) bad.push(`outside the screen: ${name(e)}`);
    if (words && parseFloat(s.fontSize) * zoom < 12) bad.push(`text under 12px: ${name(e)}`);
    if (words && e.scrollWidth > e.clientWidth + 1 && s.overflowX !== 'visible' && s.textOverflow !== 'ellipsis' && !/auto|scroll/.test(s.overflowX) && e.clientWidth) bad.push(`cut off: ${name(e)}`);
    // A link inside a sentence is as tall as its line; anything that stands alone needs room for a finger.
    if (innerWidth < 1000 && e.matches('button, select, input:not([type=hidden]):not([type=checkbox]):not([type=radio]):not([type=range]):not([type=file]), a.btn, a.iconbtn, a.pill, a.line, a.item, a.back, a.cat, summary, .tabs a, .sectabs a') && !e.matches('.why, .slider') && (r.height < 40 || r.width < 32)) bad.push(`hard to tap (${Math.round(r.width)}×${Math.round(r.height)}): ${name(e)}`);
  }
  return [...new Set(bad)];
};
const outline = () => { const hs = [...document.querySelectorAll('h1,h2,h3,h4')].filter(h => h.checkVisibility() && !h.closest('dialog:not([open])')).map(h => Number(h.tagName[1])), bad = []; if (hs.filter(h => h === 1).length !== 1) bad.push(`${hs.filter(h => h === 1).length} main headings`); hs.forEach((h, i) => { if (i && h > hs[i - 1] + 1) bad.push(`a heading skips from ${hs[i - 1]} to ${h}`); }); return bad; };

/** Opens each page once as a phone, to see whether it jumps, then narrows and widens it through every width. */
export async function everySize(page, pages, { shot, prefix = 's', widths = WIDTHS } = {}) {
  const wrong = new Map(), note = (u, w, list) => { for (const x of list) { const k = `${u}: ${x}`; wrong.set(k, [...(wrong.get(k) ?? []), w]); } };
  await page.addInitScript(() => { window.jumps = 0; new PerformanceObserver(l => { for (const e of l.getEntries()) if (!e.hadRecentInput) window.jumps += e.value; }).observe({ type: 'layout-shift', buffered: true }); });
  for (const u of pages) {
    await page.setViewportSize({ width: 390, height: 844 }); await page.goto(u, { waitUntil: 'networkidle' });
    const jump = await page.evaluate(() => window.jumps); if (jump > 0.1) note(u, 390, [`jumps while loading (${jump.toFixed(2)})`]);
    note(u, 'any', await page.evaluate(outline));
    for (const w of widths) {
      await page.setViewportSize({ width: w, height: w < 768 ? 800 : 900 }); await page.evaluate(() => new Promise(r => requestAnimationFrame(() => requestAnimationFrame(r))));
      note(u, w, await page.evaluate(inspect)); if (shot && [320, 390, 768, 1440, 1920].includes(w)) await shot(page, `${prefix}${u === '/' ? '-front' : u.replace(/[/?=]/g, '-').replace(/[0-9a-f-]{36}/, 'one')}-${w}`);
    }
  }
  return [...wrong].map(([k, w]) => `${k} [${w.join(', ')}]`);
}

export default async function sizes({ person, join, day, owner, step, shot }) {
  const s = await person(), { page } = s, form = page.locator('main form').last(), save = () => form.locator('.act button.p').click(), one = /\/[0-9a-f-]{36}$/, months = n => { const d = new Date(); d.setMonth(d.getMonth() - n, 5); return d.toLocaleDateString('en-CA'); };
  const kept = {}, keep = async (key, path, values, picks) => { await page.goto(path); await walk(page, values, picks); await save(); await page.waitForURL(one); kept[key] = new URL(page.url()).pathname; };
  const fill = async values => { for (const [k, v] of Object.entries(values)) await page.fill(`#f-${k}`, v); };
  await step('someone with a bit of everything', async () => {
    await join(page, 'dina@example.com');
    await keep('cash', '/assets/new/cash', { quantity: '185000', name: 'حساب التوفير في البنك الأهلي' }); await keep('gold', '/assets/new/gold', { quantity: '60', cost: '240000', acquiredOn: '2025-11-11' }, ['مشغولات']);
    await keep('dollars', '/assets/new/cash', { quantity: '2000', name: 'دولارات', cost: '96000' }, ['دولار']); await keep('flat', '/assets/new/real_estate', { name: 'شقة التجمع الخامس، الدور التالت', price: '3200000', own: '50', cost: '1100000' });
    await keep('sale', '/transactions/new?type=sell', { assetId: kept.gold.split('/').pop(), quantity: '5', amount: '27000', accountId: 'حساب التوفير في البنك الأهلي' }); await keep('loan', '/transactions/new?type=borrow', { name: 'قرض العربية', amount: '228000' });
    await page.goto('/assets/new/savings'); await fill({ name: 'شهادة البنك', principal: '100000', startsOn: months(4), rate1: '24' }); await save(); await page.waitForURL(one); kept.certificate = new URL(page.url()).pathname;
    await page.goto('/assets/new/savings?kind=circle'); await fill({ name: 'جمعية الشغل', installment: '5000', members: '10', startsOn: months(2), turn: '3' }); await save(); await page.waitForURL(one); kept.circle = new URL(page.url()).pathname;
    await page.goto('/goals/new'); await fill({ name: 'مقدم شقة', target: '900000', dueOn: day(500) }); await page.locator('.pickrow input').first().check(); await save(); await page.waitForURL('**/goals');
    await page.goto('/plans/new?kind=wedding'); await fill({ dueOn: day(200), a0: '100000', a1: '60000' }); await page.getByRole('button', { name: 'احفظ الخطة' }).click(); await page.waitForURL(one); kept.plan = new URL(page.url()).pathname;
    await page.goto('/owed'); await fill({ name: 'أحمد', amount: '10000', dueOn: day(3) }); await page.locator('#new button.p').click(); await page.waitForURL(one); kept.owed = new URL(page.url()).pathname;
    await page.goto('/cars'); await fill({ name: 'Corolla', price: '900000', cost: '700000', acquiredOn: day(-400), licenceOn: day(5), servicedOn: day(-200) }); await page.locator('main form button.p').last().click(); await page.locator('section.card h2', { hasText: 'Corolla' }).waitFor();
    await page.goto('/challenges'); await fill({ name: 'المصيف', amount: '200', weeks: '20', startsOn: day(-15) }); await page.getByRole('button', { name: 'ابدأ التحدي' }).click(); await page.locator('.weeks').waitFor();
    await page.goto('/checkup'); await page.fill('#f-monthly', '15000'); await page.getByRole('button', { name: 'احسب' }).click(); await page.locator('.scorepart').first().waitFor();
    // Without official figures the inflation page is empty, and an empty page fits everywhere.
    for (const [y, v] of [[2024, 623.8], [2025, 711.6]]) await owner.query("insert into app.inflation (source, month, value) values ('World Bank', make_date($1, 7, 1), $2) on conflict do nothing", [y, v]);
    const { rows: [me] } = await owner.query("select user_id from app.profiles where display_name = 'dina'");
    for (let i = 60; i; i--) await owner.query("insert into app.snapshots (user_id, on_date, net_worth, total_assets, total_liabilities, contributed, categories, prices, missing) values ($1,$2,$3::numeric - 228000,$3,228000,$4,$5,$6,'[]')", [me.user_id, day(-i), 2380000 - i * 4300 + Math.round(Math.sin(i / 3) * 21000), 1900000 - i * 900, JSON.stringify({ gold: { value: String(310000 - i * 500), put: '240000', income: '0' }, cash: { value: '285000', put: '285000', income: '0' }, real_estate: { value: '1600000', put: '1100000', income: '0' } }), JSON.stringify({ gold: String(6000 - i * 6), USD: '50' })]);
  });
  const own = id => kept[id], debt = await page.goto('/debts').then(() => page.locator('a[href^="/debts/"]').first().getAttribute('href'));
  const inside = ['/overview', '/overview/edit', '/week', '/alerts', '/analytics', '/assets', own('gold'), own('cash'), own('flat'), own('certificate'), own('circle'), `${own('gold')}/sell`, '/assets/new', '/assets/new/gold', '/assets/new/savings', '/transactions', own('sale'), `${own('sale')}/edit`, '/transactions/new', '/assistant', '/assistant/chats', '/assistant/memory', '/calendar', '/cars', '/challenges', '/checkup', '/checkup/mix', '/debts', debt.split('?')[0], '/goals', '/goals/new', '/import', '/inflation', '/learn', '/learn/karats', '/legacy', '/markets', '/markets/gold', '/owed', own('owed'), '/plans', own('plan'), '/plans/new?kind=school', '/price-alerts', '/prices', '/property', '/purchase', '/quick', '/report', '/settings', '/settings/security', '/sharing', '/sharing/new', '/telegram', '/tools', '/what-if', '/year', '/zakat', '/feedback', '/nothing-here'];
  const outside = ['/', '/demo', '/sign-in', '/sign-up', '/forgot-password', '/goodbye', '/nothing-here'];
  await step('every page fits every screen from 320 to 1920, in Arabic and English', async () => {
    const wrong = await everySize(page, inside, { shot, prefix: 'z' });
    await page.setViewportSize({ width: 1280, height: 900 }); await page.goto('/overview'); await page.click('button[name=lang]'); await page.locator('html[lang=en]').waitFor(); await page.click('button[name=theme]'); await page.locator('html[data-theme=light], html[data-theme=dark]').waitFor();
    wrong.push(...(await everySize(page, inside, { shot, prefix: 'ze' })).map(x => `English ${x}`));
    const v = await person(); wrong.push(...(await everySize(v.page, outside, { shot, prefix: 'zo' }))); await v.page.goto('/'); await v.page.setViewportSize({ width: 1280, height: 900 }); await v.page.click('button[name=lang]'); await v.page.locator('html[lang=en]').waitFor(); wrong.push(...(await everySize(v.page, outside)).map(x => `English ${x}`)); await v.context.close();
    assert.equal(wrong.length, 0, wrong.join('\n'));
  });
  await step('the comfort mode fits a small phone on every page', async () => {
    await page.setViewportSize({ width: 1280, height: 900 }); await page.goto('/settings'); await page.getByRole('switch').click(); await page.locator('[role=switch][aria-checked=true]').waitFor();
    const wrong = await everySize(page, inside, { widths: [320, 375] }); assert.equal(wrong.length, 0, wrong.join('\n'));
  });
  await s.context.close();
}
