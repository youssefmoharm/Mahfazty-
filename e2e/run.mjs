// Walks through the built app in a real browser, as two people who must never see each other's records.
// Needs: a build (npm run build), PostgreSQL tools, and Playwright with Chromium.
import assert from 'node:assert/strict';
import { execFileSync, spawn } from 'node:child_process';
import { mkdirSync } from 'node:fs';
import { createServer } from 'node:http';
import { createRequire } from 'node:module';
import pg from 'pg';
import { startAuth } from './auth-server.mjs';
import journeys from './journeys.mjs';
import growing from './growing.mjs';
import newer from './newer.mjs';
import sizes from './sizes.mjs';

const { chromium } = createRequire(import.meta.url)('playwright');
const APP = Number(process.env.E2E_PORT ?? 54331), AUTH = APP + 1, DB = `e2e_${APP}_${Date.now()}`, at = role => `postgres://${role}@127.0.0.1:${process.env.PGPORT_LOCAL ?? 54329}/${DB}`, site = `http://localhost:${APP}`, shots = process.env.SHOTS;
execFileSync('./scripts/local-db.sh', [DB], { stdio: 'inherit' });
if (shots) mkdirSync(shots, { recursive: true });
const owner = new pg.Client({ connectionString: at('owner') }); await owner.connect();
const auth = await startAuth(AUTH);
// Stands in for the private storage that keeps the encrypted copies.
const copies = new Map(), BLOB = APP + 2, blob = createServer(async (q, r) => { const path = new URL(q.url, 'http://x').searchParams.get('pathname'), parts = []; for await (const c of q) parts.push(c); if (q.method === 'PUT') copies.set(path, Buffer.concat(parts)); r.setHeader('content-type', 'application/json'); r.end(JSON.stringify({ url: `http://localhost/${path}`, downloadUrl: '', pathname: path, contentType: '', contentDisposition: '', etag: '' })); }).listen(BLOB);
// Stands in for the model: streams words and tool calls the way the provider does, and records what it was sent.
const asked = [], AI = APP + 3, line = delta => `data: ${JSON.stringify({ choices: [{ delta }] })}\n\n`, call = (name, args) => line({ tool_calls: [{ index: 0, id: 'c1', function: { name, arguments: JSON.stringify(args) } }] });
const ai = createServer(async (q, r) => {
  const parts = []; for await (const c of q) parts.push(c);
  // Speech comes back as text, and one sentence comes back as an entry.
  if (q.url.endsWith('/audio/transcriptions')) { asked.push({ sound: Buffer.concat(parts).length }); r.setHeader('content-type', 'application/json'); return r.end(JSON.stringify({ text: 'سحبت 700 جنيه من التوفير', language: 'arabic', segments: [{ no_speech_prob: 0 }] })); }
  if (JSON.parse(Buffer.concat(parts)).stream !== true) { asked.push(JSON.parse(Buffer.concat(parts))); r.setHeader('content-type', 'application/json'); return r.end(JSON.stringify({ choices: [{ message: { tool_calls: [{ function: { name: 'entry', arguments: JSON.stringify({ action: 'buy', kind: 'gold', quantity: 7, karat: 18, amount: '33000' }) } }] } }] })); }
  const body = JSON.parse(Buffer.concat(parts)), last = body.messages.at(-1), question = body.messages.findLast(m => m.role === 'user').content, system = body.messages[0].content; asked.push(body);
  if (/خلص الحد/.test(question) || (/التاني/.test(question) && body.model.includes('120b'))) { r.statusCode = 429; return r.end('{}'); }
  if (/عطل/.test(question)) { r.statusCode = 500; return r.end('{}'); }
  r.setHeader('content-type', 'text/event-stream'); const say = async (...texts) => { for (const t of texts) { r.write(line({ content: t })); await new Promise(f => setTimeout(f, 30)); } r.end('data: [DONE]\n\n'); };
  if (last.role === 'system') return say('قيمة دهبك 78,750 ج.م. ', 'وهيوصل 9,876,543 جنيه قريب.');
  if (last.role === 'tool') {
    if (/"saved"/.test(last.content)) return say('تمام، ', 'هفتكر ده.');
    if (/"history"/.test(last.content)) return say('قلت قبل كده: ', JSON.parse(last.content).history.find(m => m.role === 'user')?.content ?? 'مش لاقي');
    return say('قيمة دهبك ', `**${JSON.parse(last.content)[0].value}**.`, ' وهيوصل 9,876,543 جنيه قريب.', '\n- دي من سجلاتك');
  }
  if (/دهب/.test(question)) return r.end(call('look_up', { asks: [{ topic: 'holdings', kind: 'gold' }, { topic: 'debts' }] }) + 'data: [DONE]\n\n');
  if (/افتكر/.test(question)) return r.end(call('remember', { note: 'بجمّع لمقدم شقة' }) + 'data: [DONE]\n\n');
  if (/اتكلمنا/.test(question)) return r.end(call('search_past', { words: 'مقدم شقة' }) + 'data: [DONE]\n\n');
  return say(/شقة/.test(system.split('Remembered')[1] ?? '') ? 'فاكر إنك بتجمّع لشقة.' : 'أهلًا بيك. ', ' نتكلم في إيه؟');
}).listen(AI);
// Stands in for Telegram: keeps what the bot was told to do.
const told = [], TELEGRAM = APP + 4, telegram = createServer(async (q, r) => { const parts = []; for await (const c of q) parts.push(c); const method = q.url.split('/').at(-1), body = JSON.parse(Buffer.concat(parts).toString() || '{}'); told.push({ method, ...body }); const hook = told.findLast(x => x.method === 'setWebhook')?.url ?? ''; r.setHeader('content-type', 'application/json'); r.end(JSON.stringify({ ok: true, result: method === 'getMe' ? { username: 'mahfazty_test_bot' } : method === 'getWebhookInfo' ? { url: hook } : true })); }).listen(TELEGRAM);
const env = { ...process.env, TELEGRAM_API_URL: `http://localhost:${TELEGRAM}`, TELEGRAM_BOT_TOKEN: '1:only-for-local-tests', NODE_OPTIONS: `--import ${new URL('./offline.mjs', import.meta.url)}`, GROQ_API_URL: `http://localhost:${AI}`, GROQ_API_KEY: 'test', VERCEL_BLOB_API_URL: `http://localhost:${BLOB}`, BLOB_READ_WRITE_TOKEN: 'vercel_blob_rw_test_only', BACKUP_KEY: Buffer.alloc(32, 7).toString('base64'), DATABASE_URL: at('mahfazty_app'), JOBS_DATABASE_URL: at('mahfazty_jobs'), NEON_AUTH_BASE_URL: `http://localhost:${AUTH}/neondb/auth`, NEON_AUTH_COOKIE_SECRET: 'only-for-local-tests-0123456789abcdef', CRON_SECRET: 'test-cron', ALLOWED_EMAILS: 'mona@example.com, karim@example.com, salma@example.com, dina@example.com, nour@example.com, amr@example.com, boss@example.com, owner@example.com', OWNER_EMAILS: 'owner@example.com, boss@example.com' };
const app = spawn('node_modules/.bin/next', ['start', '-p', String(APP)], { env, stdio: ['ignore', 'pipe', 'pipe'] });
let log = ''; app.stdout.on('data', d => (log += d)); app.stderr.on('data', d => (log += d));
for (let i = 0; i < 60; i++) { if (await fetch(site).then(r => r.ok, () => false)) break; await new Promise(r => setTimeout(r, 250)); }

// Prices are placed by hand, so the expected totals are exact and no provider is called.
const day = n => new Date(Date.now() + n * 864e5).toLocaleDateString('en-CA', { timeZone: 'Africa/Cairo' }), price = (s, p, src) => owner.query('insert into app.market_prices (symbol, price, source, observed_at) values ($1,$2,$3,now())', [s, p, src]);
await price('USD', '50', 'ExchangeRate-API'); await price('EUR', '55', 'ExchangeRate-API'); await price('gold', '6000', 'MetalCharts');
for (const [symbol, p] of [['gold', '5000'], ['USD', '48']]) await owner.query("insert into app.day_prices (on_date, symbol, price, source) values ('2025-11-11', $1, $2, 'currency-api')", [symbol, p]);

const browser = await chromium.launch({ args: ['--use-fake-device-for-media-stream', '--use-fake-ui-for-media-stream'] }), problems = [];
let failed = false;
const step = async (name, f) => { const t = Date.now(); await f(); console.log(`ok   ${name} (${Date.now() - t} ms)`); };
async function person(options = {}) {
  const context = await browser.newContext({ baseURL: site, locale: 'ar-EG', viewport: { width: 1280, height: 900 }, ...options }), page = await context.newPage();
  page.setDefaultTimeout(8000);
  page.on('pageerror', e => problems.push(`${page.url()}: ${e.message}`));
  page.on('console', m => { if (m.type() === 'error' && !/404|401/.test(m.text())) problems.push(`${page.url()}: ${m.text()}`); });
  return { context, page };
}
/** Cards settle into place before anything is photographed or measured. */
const still = p => p.evaluate(() => Promise.all(document.getAnimations().filter(a => a.timeline === document.timeline && a.effect?.getComputedTiming().iterations !== Infinity).map(a => a.finished.catch(() => {}))));
const main = p => p.locator('main').innerText(), shot = async (p, n) => { if (shots) await still(p); if (shots) await p.screenshot({ path: `${shots}/${n}.png`, fullPage: true }); };
const has = async (p, ...words) => { const s = await main(p); for (const w of words) assert.ok(s.includes(w), `“${w}” is missing from ${p.url()}:\n${s}`); };
async function join(page, email, base = 'EGP') {
  await page.goto('/sign-up'); await page.fill('#email', email); await page.fill('#password', 'a long pass phrase'); await page.click('.fields button');
  await page.waitForURL('**/verify?**'); await page.fill('#code', auth.codes[email]); await page.click('.fields button');
  await page.waitForURL('**/start'); await page.fill('#name', email.split('@')[0]); await page.selectOption('#base', base); await page.check('[name=consent]'); await page.click('.fields button');
  await page.waitForURL('**/overview');
}

try {
  // `ONLY=main`, `newer`, `growing` or `sizes` before `npm run test:e2e` runs just those journeys, which do not build on the others.
  // With a different `E2E_PORT` for each, ten apart, they can run side by side.
  if (!process.env.ONLY || process.env.ONLY === 'main') {
  const a = await person(), b = await person({ viewport: { width: 390, height: 844 } }), { page } = a;
  await step('pages before the app open in both languages', async () => {
    await page.goto('/'); await shot(page, 'landing-ar'); await has(page, 'كل اللي تملكه');
    await page.click('button[name=lang]'); await page.locator('h1 b', { hasText: 'One Clear' }).waitFor(); assert.equal(await page.getAttribute('html', 'dir'), 'ltr'); await shot(page, 'landing-en');
    await page.click('button[name=lang]'); await page.locator('h1 b', { hasText: 'في صورة' }).waitFor();
    assert.equal((await page.goto('/nothing-here')).status(), 404);
  });
  await step('the privacy page, the tab titles and the shared link follow the language', async () => {
    await page.goto('/'); await page.click('.foot a'); await page.waitForURL('**/privacy'); await has(page, 'محفوظ فين', 'Neon', '60 يوم'); assert.equal(await page.title(), 'الخصوصية | محفظتى'); await shot(page, 'privacy-ar');
    await page.click('button[name=lang]'); await page.locator('h1', { hasText: 'Privacy' }).waitFor(); await has(page, 'Where it is kept', 'delete your whole account'); assert.doesNotMatch(await page.locator('article').innerText(), /[\u0600-\u06ff]/);
    await page.goto('/sign-in'); assert.equal(await page.title(), 'Sign in | Mahfazty'); await page.goto('/'); assert.match(await page.title(), /^Mahfazty/);
    for (const [s, a] of [['meta[property="og:image"]', 'content'], ['link[rel="apple-touch-icon"]', 'href']]) { const url = await page.locator(s).first().getAttribute(a); assert.equal((await fetch(site + new URL(url, site).pathname)).status, 200, url); }
    assert.equal(await page.locator('meta[name=robots]').first().getAttribute('content'), 'noindex');
    await page.click('button[name=lang]'); await page.locator('h1 b', { hasText: 'في صورة' }).waitFor();
  });
  await step('a page can only load from and talk to our own address', async () => {
    const policy = (await fetch(site)).headers.get('content-security-policy'); for (const rule of ["default-src 'self'", "connect-src 'self'", "frame-ancestors 'none'"]) assert.ok(policy.includes(rule), rule); assert.ok(!policy.includes('unsafe-eval'));
    const other = await a.context.newPage(); await other.goto('/'); assert.equal(await other.evaluate(url => fetch(url, { mode: 'no-cors' }).then(() => 'sent', () => 'blocked'), `http://localhost:${AUTH}/`), 'blocked'); await other.close();
  });
  await step('the app is closed to anyone without an account', async () => {
    for (const path of ['/overview', '/assets', '/transactions/new', '/settings', '/api/export']) { await page.goto(path); assert.match(page.url(), /\/sign-in/, path); }
    assert.equal((await fetch(`${site}/api/cron/daily`)).status, 401);
  });
  await step('an address outside the private test is turned away', async () => {
    await page.goto('/sign-up'); await page.fill('#email', 'stranger@example.com'); await page.fill('#password', 'a long pass phrase'); await page.click('.fields button');
    await page.locator('.err').waitFor(); await has(page, 'تجربة خاصة'); await shot(page, 'sign-up');
  });
  await step('sign-up, email code, consent and an empty start', async () => {
    await page.goto('/sign-up'); await page.fill('#email', 'mona@example.com'); await page.fill('#password', 'a long pass phrase'); await page.click('.fields button');
    await page.waitForURL('**/verify?**'); await page.fill('#code', '000000'); await page.click('.fields button'); await page.locator('.err').waitFor(); await shot(page, 'verify');
    await page.fill('#code', [...auth.codes['mona@example.com']].map(c => '٠١٢٣٤٥٦٧٨٩'[c]).join('')); await page.click('.fields button');
    await page.waitForURL('**/start'); await page.fill('#name', 'منى'); await shot(page, 'start'); await page.check('[name=consent]'); await page.click('.fields button');
    await page.waitForURL('**/overview'); await has(page, 'منى', 'محفظتك فاضية'); await shot(page, 'empty');
  });
  await step('forms render for every kind of asset', async () => {
    for (const k of ['gold', 'cash', 'real_estate', 'stocks', 'funds', 'silver', 'other']) { await page.goto(`/assets/new/${k}`); await page.locator('form button.p').waitFor(); await shot(page, `new-${k}`); }
  });
  await journeys({ a, b, join, has, shot, day, owner, env, step, site, auth, main, copies, asked, newPhone: more => person({ viewport: { width: 390, height: 844 }, ...more }) });
  }
  const run = k => !process.env.ONLY || process.env.ONLY === k;
  if (run('newer')) await newer({ person, join, has, shot, day, owner, step, site, auth, main });
  if (run('growing')) await growing({ person, join, has, shot, day, owner, step, site, main, told });
  if (run('sizes')) await sizes({ person, join, day, owner, step, shot });
  assert.deepEqual(problems, [], 'the browser reported errors');
  console.log('All journeys passed.');
} catch (e) {
  failed = true; console.error(e); console.error('--- app log ---\n' + log.slice(-3000));
} finally { await browser.close(); app.kill(); auth.close(); blob.close(); ai.close(); telegram.close(); await owner.end(); }
process.exit(failed ? 1 : 0);
