// Settings. Controls that need the real app (sign-in, sending notifications)
// say so instead of pretending to work.

const COUNTRY = { EG: ['مصر', 'Egypt'], SA: ['السعودية', 'Saudi Arabia'], AE: ['الإمارات', 'United Arab Emirates'], KW: ['الكويت', 'Kuwait'], QA: ['قطر', 'Qatar'], JO: ['الأردن', 'Jordan'], other: ['بلد تانية', 'Another country'] };
const NOTIFY = {
  price: [['سعر مش محدّث', 'A price is not current'], ['لما سعر أصل عندك يقف عن التحديث.', 'When the price of something you own stops updating.']],
  value: [['ميعاد مراجعة تقييم', 'A valuation is due'], ['لما يعدي 6 شهور على تقييم عقار.', 'When a property was last valued over 6 months ago.']],
  month: [['ملخص شهري', 'Monthly summary'], ['إيه اللي اتغيّر، ومن إيه.', 'What changed, and why.']],
};
const setting = (id, name, hint, control) => `<div class="set"><div><label for="${id}">${name}</label>${hint ? `<p class="s" id="${id}-h">${hint}</p>` : ''}</div>${control}</div>`;
const toggle = (id, on, hint) => `<button class="switch" id="${id}" role="switch" aria-checked="${on}" aria-labelledby="${id}-l"${hint ? ` aria-describedby="${id}-h"` : ''} data-toggle="${id}"><i></i></button>`;
const switchRow = (id, name, hint, on) => `<div class="set"><div><span id="${id}-l" class="lab">${name}</span><p class="s" id="${id}-h">${hint}</p></div>${toggle(id, on, hint)}</div>`;
const later = text => `<span class="s">${text}</span>`;

views.preferences = () => {
  const theme = document.documentElement.dataset.theme || 'auto', choose = (id, options, now) => `<select id="${id}">${options.map(([v, n]) => option(v, n, now)).join('')}</select>`;
  const card = (title, body) => `<section class="card"><h2>${t(title)}</h2>${body}</section>`;
  return `<div class="hero"><div><h1>${t(['الإعدادات', 'Settings'])}</h1><p class="s">${t(['بتتحفظ على المتصفح ده أول ما تغيّرها.', 'Saved in this browser as soon as you change them.'])}</p></div></div><div class="cards">
${card(['بياناتك', 'About you'], setting('p-name', t(['اسمك', 'Your name']), t(['بيظهر في الترحيب بس.', 'Only used in the greeting.']), `<input id="p-name" type="text" maxlength="40" autocomplete="off" value="${esc(prefs.name)}" aria-describedby="p-name-h">`) + setting('p-country', t(['البلد', 'Country']), t(['هتحدد وحدات الدهب ومصادر الأسعار لما نوصّلها.', 'Will set gold units and price sources once they are connected.']), choose('p-country', Object.entries(COUNTRY).map(([k, n]) => [k, t(n)]), prefs.country)))}
${card(['اللغة والعملة والمظهر', 'Language, currency and appearance'], setting('p-lang', t(['اللغة', 'Language']), '', choose('p-lang', [[0, 'العربية'], [1, 'English']], l)) + setting('p-base', t(['العملة الأساسية', 'Base currency']), t(['كل الإجماليات بتتعرض بيها. المعاملات بتفضل بعملتها.', 'All totals are shown in it. Transactions keep their own currency.']), choose('p-base', Object.keys(RATE).map(k => [k, t(UNIT[k])]), prefs.base)) + setting('p-theme', t(['المظهر', 'Appearance']), '', choose('p-theme', [['auto', t(['زي الجهاز', 'Match device'])], ['light', t(['فاتح', 'Light'])], ['dark', t(['داكن', 'Dark'])]], theme)))}
${card(['الخصوصية', 'Privacy'], switchRow('hide', t(['إخفاء المبالغ', 'Hide amounts']), t(['نقط مكان الأرقام، لو حد جنبك. النسب بتفضل ظاهرة.', 'Dots in place of amounts when someone is nearby. Percentages stay visible.']), prefs.hide) + switchRow('assistant', t(['المساعد يستخدم بياناتك', 'Let the assistant use your data']), t(['هنا الحسابات على جهازك بس. في التطبيق هنستأذنك الأول، ونبعت الإجماليات بس.', 'Here it all stays on your device. The real app will ask first and send only totals.']), prefs.assistant))}
${card(['الإشعارات', 'Notifications'], Object.entries(NOTIFY).map(([k, [n, h]]) => switchRow('n-' + k, t(n), t(h), prefs.notify[k])).join('') + `<div class="note"><span>${t(['النموذج بيحفظ اختيارك، بس مش بيبعت إشعارات.', 'The prototype keeps your choice but does not send notifications.'])}</span></div>`)}
${card(['بياناتك المسجّلة', 'Your data'], `<p class="s" style="margin-bottom:12px">${t(['انسخ كل اللي سجلته واحفظه عندك. في التطبيق هينزل ملف.', 'Copy everything you recorded and keep it. The real app will give you a file.'])}</p><div class="act"><button class="btn" data-copy="csv">${t(['انسخ المعاملات كجدول', 'Copy transactions as a table'])}</button><button class="btn" data-copy="json">${t(['انسخ كل البيانات', 'Copy all data'])}</button></div><div id="copied"></div>`)}
${card(['أمان الحساب', 'Account security'], [[['كلمة السر', 'Password']], [['التحقق بخطوتين', 'Two-step sign-in']], [['الأجهزة المفتوحة', 'Signed-in devices']]].map(([n]) => `<div class="set"><span class="lab">${t(n)}</span>${later(t(['مع تسجيل الدخول', 'Comes with sign-in']))}</div>`).join('') + `<p class="s">${t(['النموذج من غير حسابات، فمفيش كلمة سر هنا.', 'The prototype has no accounts, so there is no password here.'])} <a href="#sign-in" style="text-decoration:underline">${t(['شوف شكل شاشة الدخول', 'See the sign-in design'])}</a></p>`)}
<section class="card wide"><h2>${t(['امسح كل حاجة', 'Delete everything'])}</h2><p>${t(['بيمسح اللي أضفته، والمحادثات، والإعدادات من المتصفح ده، ويرجّع البيانات التجريبية. مفيش رجوع بعدها.', 'Removes what you added, your conversations and your settings from this browser, and brings back the sample data. This can’t be undone.'])}</p><p style="margin-top:14px"><button class="btn d" data-wipe>${armed === 'wipe' ? t(['أكّد: امسح كل حاجة', 'Confirm: delete everything']) : t(['امسح كل حاجة', 'Delete everything'])}</button></p></section></div>`;
};

/** Transactions as CSV, deleted ones included and marked. Leading = + - @ are quoted so a spreadsheet never runs them. */
function asCsv() {
  const cell = v => { let s = String(v ?? ''); if (typeof v === 'string' && /^[=+\-@\t]/.test(s)) s = "'" + s; return /[",\n]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s; };
  const name = id => id ? t(asset(id).n) : '', head = ['date', 'type', 'asset_or_liability', 'quantity', 'amount', 'currency', 'rate_to_egp', 'unit_price', 'cost', 'fee', 'account', 'to', 'note', 'deleted'];
  const rows = [...data.tx].sort((a, b) => (a.d < b.d ? -1 : a.d > b.d ? 1 : a.no - b.no)).map(x => [x.d, x.type, x.debt ? t(debtOf(x.debt).n) : name(x.a), x.qty, x.amt, x.ccy || 'EGP', x.rate, x.price, x.cost, x.fee, name(x.acct), name(x.to), x.memo, x.del || '']);
  return [head, ...rows].map(r => r.map(cell).join(',')).join('\n');
}

function wirePreferences() {
  $('#view').addEventListener('change', e => {
    const v = e.target.value, id = e.target.id;
    if (id === 'p-name') setPref('name', v.trim());
    if (id === 'p-country') setPref('country', v);
    if (id === 'p-base') { setPref('base', v); refocus('#p-base'); }
    if (id === 'p-lang') { l = +v; store('lang', l); refocus('#p-lang'); }
    if (id === 'p-theme') { if (v === 'auto') { delete document.documentElement.dataset.theme; store('theme'); } else { document.documentElement.dataset.theme = v; store('theme', v); } refocus('#p-theme'); }
  });
  $('#view').addEventListener('click', async e => {
    const d = e.target.closest('button')?.dataset; if (!d) return;
    if (d.toggle) {
      if (d.toggle.startsWith('n-')) { const k = d.toggle.slice(2); setPref('notify', { ...prefs.notify, [k]: !prefs.notify[k] }); } else setPref(d.toggle, !prefs[d.toggle]);
      refocus('#' + d.toggle);
    }
    if (d.copy) {
      const text = d.copy === 'csv' ? asCsv() : JSON.stringify({ exported: TODAY, note: 'Mahfazty prototype, sample data', ...data }, null, 2);
      let done = false; try { await navigator.clipboard.writeText(text); done = true; } catch {}
      if (done) return say(t(['اتنسخ. الصقه في أي ملف عندك.', 'Copied. Paste it into any file.']));
      $('#copied').innerHTML = `<label class="s" for="copytext" style="display:block;margin-top:12px">${t(['المتصفح منع النسخ. حدّد النص وانسخه:', 'The browser blocked copying. Select this text and copy it:'])}</label><textarea id="copytext" readonly rows="6" dir="ltr"></textarea>`;
      $('#copytext').value = text; $('#copytext').select();
    }
    if ('wipe' in d) {
      if (armed !== 'wipe') { armed = 'wipe'; return refocus('[data-wipe]'); }
      armed = null; for (const k of [STORE, PREFS, CHATS, 'theme', 'lang']) store(k);
      prefs = structuredClone(DEFAULTS); chats = { version: 1, current: null, next: 1, list: [] };
      use(sampleData()); l = 0; delete document.documentElement.dataset.theme;
      location.hash = 'overview'; say(t(['اتمسح كل حاجة، ورجعت البيانات التجريبية', 'Everything was deleted and the sample data is back']));
    }
  });
}
