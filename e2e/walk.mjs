/** Answers a form that asks one question at a time, the way a person does: fills what is on screen, then goes on until the last page.
 *  Stops early when a question is refused, and leaves the final page for the caller to save. */
export async function walk(page, values, picks = []) {
  const left = new Map(Object.entries(values)), press = new Set(picks), next = page.locator('.stepform .act').getByRole('button', { name: /^(التالي|Next)$/ }), count = page.locator('.stepcount .s');
  const put = async () => { for (const [k, v] of left) { const x = page.locator(`#f-${k}`); if (!(await x.isVisible())) continue; if ((await x.evaluate(e => e.tagName)) === 'SELECT') await x.selectOption(/^[0-9a-f-]{36}$|^[A-Z]{3}$|^$/.test(v) ? v : { label: v }); else await x.fill(v); left.delete(k); } };
  // The page can be read a moment before it answers to a tap.
  await page.waitForFunction(() => { const f = document.querySelector('.stepform'); return f && Object.keys(f).some(k => k.startsWith('__react')); }); await count.waitFor();
  for (let i = 0; i < 12; i++) {
    for (const p of press) { const b = page.locator('.question').getByRole('button', { name: p, exact: true }); if (await b.count()) { await b.click(); press.delete(p); } }
    await put(); if (!(await next.count())) break;
    const was = await count.innerText(); await next.click(); await page.waitForFunction(w => document.querySelector('.stepcount .s')?.innerText !== w || document.querySelector('.stepform .err'), was);
    if (await page.locator('.stepform .err').count()) { if (press.size) throw new Error(`never offered: ${[...press]}`); return left; }
  }
  if (left.size) { await page.locator('.stepform details summary').click(); await put(); }
  if (left.size || press.size) throw new Error(`never asked: ${[...left.keys(), ...press].join()}`);
  return left;
}
/** Forms with every question on one page, or one at a time, the way the link under the form leaves them. */
export const allAtOnce = (context, site, on) => context.addCookies([{ name: 'forms', value: on ? 'all' : 'steps', url: site }]);
