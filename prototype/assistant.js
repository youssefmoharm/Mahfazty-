// A demo of the assistant. No AI service is connected: each question is matched
// to one of the calculations below, and the answer is built from its result.
// Every line is marked as a fact, an estimate, an assumption or a scenario.

const CHATS = 'mahfazty-prototype-chats';
let chats = { version: 1, current: null, next: 1, list: [] };
try { const c = JSON.parse(localStorage[CHATS] || 'null'); if (c?.version === 1) chats = c; } catch {}
const keepChats = () => store(CHATS, JSON.stringify(chats));

const KIND = { fact: ['من بياناتك', 'From your data'], est: ['تقدير', 'Estimate'], assume: ['افتراض', 'Assumption'], what: ['سيناريو', 'Scenario'], limit: ['حدود الإجابة', 'Limits'] };
const percent = x => num(fmt(x, 1) + '%');
const amt = x => `${num(neg(round(x, 0)))} ${cur()}`;
const signed = x => `${num(sg(round(x, 0)))} ${cur()}`;
const monthChange = () => SNAPSHOTS[10] && explain(SNAPSHOTS[10], snapshot(data, TODAY), addedAfter(10), lateFor(10));
const monthName11 = () => `${t(['آخر ', 'the end of '])}${MONTHS[l][10]}`;
const estimateLine = () => { const v = sum(held().filter(a => statusOf(a) === 'est')); return v ? [['est', t([`منهم ${amt(v)} بتقديرك أنت، مش بسعر سوق.`, `${amt(v)} of your assets is your own estimate, not a market price.`])]] : []; };
const staleLine = () => { const old = held().filter(a => statusOf(a) === 'old'); return old.length ? [['limit', t([`سعر ${old.map(a => esc(t(a.n))).join('، ')} مش محدّث.`, `The price of ${old.map(a => esc(t(a.n))).join(', ')} is not current.`])]] : []; };
const shareBars = () => `${allocation()}${cats().sort((a, b) => b.v - a.v).map(c => `<div class="row">${dot(c.k)}<span>${t(c.n)}</span><b>${percent(c.v / R.totalAssets * 100)}</b><span class="v">${whole(c.v)}</span></div>`).join('')}`;

// Each answer returns { say: [[kind, text]], show: html, how: [[label, value]] }.
const ANSWERS = {
  summary: () => {
    const e = monthChange(), big = cats().sort((a, b) => b.v - a.v)[0];
    return { say: [['fact', t([`صافي ثروتك ${amt(R.netWorth)}. عندك أصول بقيمة ${amt(R.totalAssets)} وعليك ${amt(R.totalDebts)}.`, `Your net worth is ${amt(R.netWorth)}. You own ${amt(R.totalAssets)} and owe ${amt(R.totalDebts)}.`])],
      ...(e ? [['fact', t([`من ${monthName11()} لدلوقتي الفرق ${signed(e.change)}.`, `Since ${monthName11()} it has changed by ${signed(e.change)}.`])]] : []),
      ...(big ? [['fact', t([`أكبر نوع هو ${t(big.n)}: ${percent(big.v / R.totalAssets * 100)} من أصولك.`, `Your largest type is ${t(big.n).toLowerCase()}, at ${percent(big.v / R.totalAssets * 100)} of your assets.`])]] : []), ...estimateLine(), ...staleLine()],
    show: shareBars(), how: [[t(['إجمالي الأصول', 'Total assets']), amt(R.totalAssets)], [t(['ناقص الالتزامات', 'Minus liabilities']), amt(R.totalDebts)], [t(['صافي الثروة', 'Net worth']), amt(R.netWorth)]] };
  },
  month: () => {
    const e = monthChange(); if (!e) return { say: [['limit', noPast()]], show: '', how: [] };
    const rows = e.cats.filter(c => Math.abs(c.gain) >= 1).sort((a, b) => b.gain - a.gain), top = rows[0], low = rows[rows.length - 1];
    return { say: [['fact', t([`صافي ثروتك اتغيّر ${signed(e.change)} من ${monthName11()}.`, `Your net worth has changed by ${signed(e.change)} since ${monthName11()}.`])],
      ['fact', t([`منهم ${signed(e.added)} فلوس أضفتها أو سحبتها، و${signed(e.market)} من السوق والأرباح.`, `${signed(e.added)} is money you added or took out, and ${signed(e.market)} is the market and income.`])],
      ...(e.late ? [['fact', t([`و${signed(e.late)} من معاملات سجلتها بتاريخ أقدم.`, `${signed(e.late)} comes from entries you recorded with earlier dates.`])]] : []),
      ...(top && top.gain > 0 ? [['fact', t([`أكتر نوع كسب هو ${t(CATS[top.k][1])}: ${signed(top.gain)}.`, `${t(CATS[top.k][1])} gained the most: ${signed(top.gain)}.`])]] : []),
      ...(low && low.gain < 0 ? [['fact', t([`وأكتر نوع خسر هو ${t(CATS[low.k][1])}: ${signed(low.gain)}.`, `${t(CATS[low.k][1])} lost the most: ${signed(low.gain)}.`])]] : []), ...staleLine()],
    show: rows.length ? signedBars(rows.map(c => ({ n: t(CATS[c.k][1]), v: c.gain, base: c.start + Math.max(0, c.moved) }))) : '',
    how: [[snapshotName(10), amt(e.change ? R.netWorth - e.change : R.netWorth)], [t(['فلوس أضفتها أو سحبتها', 'Money added or taken out']), signed(e.added)], ...(e.late ? [[t(['معاملات بتاريخ أقدم', 'Entries with earlier dates']), signed(e.late)]] : []), [t(['السوق والأرباح', 'Market and income']), signed(e.market)], [t(['دلوقتي', 'Now']), amt(R.netWorth)]] };
  },
  spread: () => {
    const own = held().sort((a, b) => val(b) - val(a)), c = cats().sort((a, b) => b.v - a.v);
    return { say: [['fact', t([`أصولك على ${num(c.length)} أنواع، وأكبرهم ${t(c[0].n)} بنسبة ${percent(c[0].v / R.totalAssets * 100)}.`, `Your assets cover ${num(c.length)} types. The largest is ${t(c[0].n).toLowerCase()}, at ${percent(c[0].v / R.totalAssets * 100)}.`])],
      ['fact', t([`أكبر أصل لوحده هو ${esc(t(own[0].n))}: ${percent(share(own[0]))}. أي تغيير في سعره بيأثر على ثروتك أكتر من غيره.`, `Your largest single asset is ${esc(t(own[0].n))}, at ${percent(share(own[0]))}. A change in its price affects you more than any other.`])], ...estimateLine(),
      ['limit', t(['مفيش نسبة صح للكل. ده وصف لوضعك، مش نصيحة.', 'There is no single right split. This describes where you stand and is not advice.'])]],
    show: shareBars(), how: c.map(x => [t(x.n), `${amt(x.v)} ÷ ${amt(R.totalAssets)}`]) };
  },
  category: ({ c }) => {
    const own = held().filter(a => a.c === c), v = sum(own), name = t(CATS[c][1]), g = monthChange()?.cats.find(x => x.k === c);
    if (!v) return { say: [['fact', t([`معندكش ${name} متسجل.`, `You have no ${name.toLowerCase()} recorded.`])]], show: '', how: [] };
    return { say: [['fact', t([`عندك ${name} بقيمة ${amt(v)}، يعني ${percent(v / R.totalAssets * 100)} من أصولك.`, `You hold ${amt(v)} in ${name.toLowerCase()}, which is ${percent(v / R.totalAssets * 100)} of your assets.`])],
      ...(g && Math.abs(g.gain) >= 1 ? [['fact', t([`من ${monthName11()}، المكسب أو الخسارة عليه ${signed(g.gain)}.`, `Since ${monthName11()}, its gain or loss is ${signed(g.gain)}.`])]] : []),
      ...(own.some(a => statusOf(a) === 'est') ? [['est', t(['القيمة دي بتقديرك أنت.', 'This value is your own estimate.'])]] : []), ...(own.some(a => statusOf(a) === 'old') ? staleLine() : [])],
    show: own.map(itemRow).join(''), how: own.map(a => [esc(t(a.n)), amt(val(a))]).concat([[t(['من إجمالي', 'Out of']), amt(R.totalAssets)]]) };
  },
  currency: ({ ccy = 'USD' }) => {
    const own = held().filter(a => a.ccy === ccy), v = sum(own), metal = sum(held().filter(a => ['gold', 'silver'].includes(a.c))), name = t(ccy === 'USD' ? ['الدولار', 'dollars'] : ['اليورو', 'euros']);
    return { say: [['fact', t([`اللي عندك ب${name} مباشرة ${amt(v)}، يعني ${percent(R.totalAssets ? v / R.totalAssets * 100 : 0)} من أصولك.`, `You hold ${amt(v)} directly in ${name}, which is ${percent(R.totalAssets ? v / R.totalAssets * 100 : 0)} of your assets.`])],
      ...(metal && ccy === 'USD' ? [['assume', t([`الدهب والفضة سعرهم العالمي بالدولار. لو حسبناهم معاه، النسبة تبقى ${percent((v + metal) / R.totalAssets * 100)}.`, `Gold and silver are priced in dollars worldwide. Counting them too, the share is ${percent((v + metal) / R.totalAssets * 100)}.`])]] : [])],
    show: own.map(itemRow).join(''), how: [[name, `${amt(v)}`], [t(['دهب وفضة', 'Gold and silver']), amt(metal)], [t(['إجمالي الأصول', 'Total assets']), amt(R.totalAssets)]] };
  },
  scenario: ({ c = 'gold', pct = -10, ccy }) => {
    const v = ccy ? sum(held().filter(a => a.ccy === ccy)) : sum(held().filter(a => a.c === c)), d = v * pct / 100, after = R.netWorth + d, name = ccy ? t(ccy === 'USD' ? ['الدولار', 'the dollar'] : ['اليورو', 'the euro']) : t(CATS[c][1]);
    const p = `${pct < 0 ? '−' : '+'}${fmt(pct, pct % 1 ? 1 : 0)}%`;
    return { say: [['what', t([`لو سعر ${name} اتغيّر ${num(p)}، صافي ثروتك يتغيّر ${signed(d)} ويبقى ${amt(after)}.`, `If the price of ${name.toLowerCase()} moved ${num(p)}, your net worth would change by ${signed(d)} to ${amt(after)}.`])],
      ...(R.netWorth > 0 ? [['what', t([`ده تغيير ${percent(Math.abs(d) / R.netWorth * 100)} من صافي ثروتك دلوقتي.`, `That is ${percent(Math.abs(d) / R.netWorth * 100)} of your net worth today.`])]] : []),
      ['assume', t([ccy ? 'كل الأسعار التانية ثابتة، حتى الدهب والفضة.' : 'كل الأسعار التانية ثابتة، ومش هتبيع ولا تشتري.', ccy ? 'Every other price stays the same, gold and silver included.' : 'Every other price stays the same, and you neither buy nor sell.'])],
      ['limit', t(['ده حساب لو حصل كده، مش توقع إنه هيحصل.', 'This shows what would happen. It does not predict that it will.'])]],
    show: '', how: [[t(['القيمة دلوقتي', 'Value now']), amt(v)], [t(['التغيير', 'Change']), `${amt(v)} × ${num(p)} = ${signed(d)}`], [t(['صافي الثروة بعده', 'Net worth after']), `${amt(R.netWorth)} ${num(d < 0 ? '−' : '+')} ${amt(Math.abs(d))} = ${amt(after)}`]] };
  },
  best: () => {
    const x = held().filter(a => gainOf(a) !== null).sort((a, b) => gainOf(b) - gainOf(a)), top = x[0], low = x[x.length - 1], unknown = held().filter(a => !isPound(a) && pos(a).cost === null);
    if (!top) return { say: [['limit', t(['محتاج تكلفة الشراء عشان أحسب المكسب، ومفيش أصل مكتوب تكلفته.', 'A gain needs a purchase cost, and none of your assets has one.'])]], show: '', how: [] };
    return { say: [['fact', t([`أكبر مكسب من وقت الشراء على ${esc(t(top.n))}: ${signed(gainOf(top))}.`, `Your largest gain since buying is on ${esc(t(top.n))}: ${signed(gainOf(top))}.`])], ...(low !== top ? [['fact', gainOf(low) < 0 ? t([`وأكبر خسارة على ${esc(t(low.n))}: ${signed(gainOf(low))}.`, `Your largest loss is on ${esc(t(low.n))}: ${signed(gainOf(low))}.`]) : t([`ومفيش أصل خسران.`, 'None of your assets is at a loss.'])]] : []), ...(statusOf(top) === 'est' ? [['est', t([`مكسب ${esc(t(top.n))} مبني على تقييمك أنت.`, `The gain on ${esc(t(top.n))} rests on your own valuation.`])]] : []),
      ...(unknown.length ? [['limit', t([`مش محسوب: ${unknown.map(a => esc(t(a.n))).join('، ')}، لأن التكلفة مش مكتوبة.`, `Left out because the cost is not entered: ${unknown.map(a => esc(t(a.n))).join(', ')}.`])]] : [])],
    show: signedBars(x.map(a => ({ n: esc(t(a.n)), v: gainOf(a), base: pos(a).cost }))), how: x.slice(0, 3).map(a => [esc(t(a.n)), `${amt(val(a))} − ${amt(pos(a).cost)} = ${signed(gainOf(a))}`]) };
  },
  debts: () => {
    const d = data.debts.filter(x => R.debt[x.id].bal > 0);
    return { say: d.length ? [['fact', t([`عليك ${amt(R.totalDebts)}، يعني ${percent(R.totalAssets ? R.totalDebts / R.totalAssets * 100 : 0)} من قيمة أصولك.`, `You owe ${amt(R.totalDebts)}, which is ${percent(R.totalAssets ? R.totalDebts / R.totalAssets * 100 : 0)} of what you own.`])], ['limit', t(['الفوايد ومواعيد الأقساط الجاية مش متسجلة، فمش محسوبة.', 'Interest and upcoming instalment dates are not recorded, so they are not included.'])]] : [['fact', t(['مفيش التزامات متسجلة عليك.', 'You have no liabilities recorded.'])]],
      show: d.map(x => `<div class="item"><b>${esc(t(x.n))}</b><b class="n">${neg(-R.debt[x.id].bal)}</b></div>`).join(''), how: d.map(x => [esc(t(x.n)), amt(R.debt[x.id].bal)]) };
  },
  review: () => {
    const x = held().filter(a => ['old', 'est'].includes(statusOf(a)));
    return { say: x.length ? [['fact', t([`فيه ${num(x.length)} من أصولك سعرهم قديم أو تقديري:`, `${num(x.length)} of your assets have an old or estimated price:`])]] : [['fact', t(['كل أسعارك محدّثة.', 'All your prices are current.'])]], show: x.map(a => `<a class="item" href="#price-${a.id}"><b>${esc(t(a.n))}</b><span>${chip(statusOf(a))}</span><span class="s">${t(['آخر سعر ', 'Last priced '])}${date(pos(a).priceDate)}</span></a>`).join(''), how: [] };
  },
  advice: () => ({ say: [['limit', t(['مقدرش أقولك تشتري أو تبيع. ده محتاج مستشار مالي مرخّص يعرف ظروفك.', 'I can’t tell you to buy or sell. That needs a licensed adviser who knows your situation.'])], ['fact', t(['أقدر أوريك توزيع أصولك، أو تأثير تغيّر سعر معيّن على ثروتك.', 'I can show how your assets are split, or what a price change would do to your net worth.'])]], show: '', how: [] }),
  future: () => ({ say: [['limit', t(['محدش يقدر يعرف الأسعار هتروح فين، ومش هخمّن.', 'Nobody can know where prices will go, and I won’t guess.'])], ['fact', t(['لو عايز، اسألني «لو» بنسبة معيّنة، وأحسبلك تأثيرها.', 'You can ask a “what if” with a percentage, and I will work out the effect.'])]], show: '', how: [] }),
  unknown: () => ({ say: [['limit', t(['السؤال ده برّه اللي العرض التجريبي يعرف يحسبه، فمش هخمّن إجابة. جرّب سؤال من اللي تحت.', 'That is beyond what this demo can calculate, so I won’t guess. Try one of the questions below.'])]], show: '', how: [] }),
};

const SUGGEST = [
  ['لخّصلي وضعي المالي', 'Summarize my financial position'], ['إيه اللي اتغيّر عن الشهر اللي فات؟', 'What changed compared with last month?'],
  ['كام في المية من أصولي دهب؟', 'What percentage of my assets is in gold?'], ['لو الدهب نزل 10% هيحصل إيه؟', 'What happens if gold drops by 10%?'],
  ['أصولي متنوعة قد إيه؟', 'How diversified is my portfolio?'], ['إيه أكتر أصل كسبت فيه؟', 'Which asset has gained the most?'],
  ['عندي كام بالدولار؟', 'What is my exposure to dollars?'], ['عليّ كام؟', 'How much do I owe?'], ['إيه الأسعار اللي محتاجة تحديث؟', 'Which prices need updating?'],
];

/** Picks the calculation that a question asks for. */
function understand(question) {
  const s = question.toLowerCase().replace(/[\u064B-\u0652\u0640]/g, '').replace(/[أإآ]/g, 'ا').replace(/ة/g, 'ه').replace(/ى/g, 'ي').replace(/[٠-٩]/g, c => c.charCodeAt() - 1632).replace('٫', '.');
  const has = r => r.test(s);
  const c = has(/ذهب|دهب|\bgold\b/) ? 'gold' : has(/فضه|\bsilver\b/) ? 'silver' : has(/اسهم|سهم|\bstocks?\b|\bshares\b/) ? 'stocks' : has(/صندوق|صناديق|وثايق|\bfunds?\b/) ? 'funds' : has(/عقار|شقه|شقتي|propert|real estate|apartment/) ? 're' : has(/كاش|نقد|سيوله|\bcash\b/) ? 'cash' : null;
  const ccy = has(/دولار|\busd\b|dollar/) ? 'USD' : has(/يورو|\beuros?\b|\beur\b/) ? 'EUR' : undefined;
  const pct = s.match(/(\d+(?:\.\d+)?)\s*(?:%|٪|في الميه|بالميه|في المئه|percent)/), down = has(/نزل|ينزل|قل|يقل|خسر|وقع|انخفض|drop|fall|fell|decrease|down|lose/), up = has(/زاد|يزيد|طلع|ارتفع|يطلع|rise|rose|increase|up\b|gain/);
  if (pct && (c || ccy) && (down || up || has(/لو |\bif\b/))) {
    const n = Math.min(+pct[1], down ? 100 : 1000) * (down ? -1 : 1);
    return ['scenario', ccy ? { ccy, pct: n } : { c, pct: n }];
  }
  if (has(/اشتري|ابيع|استثمر|انصح|تنصح|should i|recommend|advice|invest in/)) return ['advice'];
  if (has(/هيزيد|هيطلع|هينزل|هيوصل|هيبقي|توقع|المستقبل|السنه الجايه|الشهر الجاي|predict|forecast|will .*(rise|fall|go|reach|be)|next (year|month)/)) return ['future'];
  if (has(/تحديث|قديم|تقدير|updat|stale|out of date/)) return ['review'];
  if (has(/اتغير|تغير|الشهر|قارن|زادت|زاد|chang|month|recent|الاخيره|اخر فتره|compare/)) return ['month'];
  if (has(/عليا|علي كام|ديون|دين|قرض|اقساط|التزام|\bowe\b|debt|loan|liabilit/)) return ['debts'];
  if (has(/متنوع|تنوع|توزيع|مركز|تركز|diversif|allocation|concentrat|split/)) return ['spread'];
  if (ccy || has(/عمله|عملات|currenc/)) return ['currency', { ccy }];
  if (has(/كسب|مكسب|خسار|خسران|gain|profit|perform|best|worst|\bloss/) && !c) return ['best'];
  if (c) return ['category', { c }];
  if (has(/لخص|ملخص|وضعي|ثروت|املك|امتلك|summar|net worth|wealth|position|how much/)) return ['summary'];
  return ['unknown'];
}

const kindChip = k => `<span class="kind ${k}">${t(KIND[k])}</span>`;
const answerHtml = r => `${r.say.map(([k, s]) => `<p>${kindChip(k)} ${s}</p>`).join('')}${r.show ? `<div class="show">${r.show}</div>` : ''}${r.how.length ? `<details class="more"><summary>${t(['اتحسبت إزاي؟', 'How was this worked out?'])}</summary><dl style="padding-bottom:10px">${r.how.map(([a, b]) => `<dt>${a}</dt><dd>${b}</dd>`).join('')}</dl></details>` : ''}<p class="s">${t(['بأرقام ', 'Figures as of '])}${date(TODAY)}${unit === 'EGP' ? '' : t([`، محوّلة بسعر ${fmt(RATE[unit], 2)} جنيه`, `, converted at EGP ${fmt(RATE[unit], 2)}`])}</p>`;

/** Answers are kept as they were given, so an old conversation never changes when the data does. */
function ask(question) {
  const text = question.trim().slice(0, 200); if (!text) return;
  const [name, args] = held().length ? understand(text) : ['summary'], keep = [l, unit, veil], out = [];
  unit = prefs.base;
  for (const lang of [0, 1]) out.push([false, true].map(v => { l = lang; veil = v; return answerHtml(ANSWERS[name](args || {})); }));
  [l, unit, veil] = keep;
  let chat = chats.list.find(c => c.id === chats.current);
  if (!chat) { chat = { id: chats.next++, title: text, d: TODAY, items: [] }; chats.list.unshift(chat); chats.current = chat.id; }
  chat.items.push({ q: text, name, out }); keepChats();
}

views.assistant = () => {
  if (!prefs.assistant) return nothing(t(['المساعد مقفول', 'The assistant is off']), t(['إنت قافل استخدام بياناتك في المساعد.', 'You turned off its use of your data.']), `<p style="margin-top:14px">${link('preferences', t(['افتح الإعدادات', 'Open settings']), 'btn')}</p>`);
  const chat = chats.list.find(c => c.id === chats.current), asked = new Set((chat?.items || []).map(x => x.q)), ideas = SUGGEST.filter(s => !asked.has(s[0]) && !asked.has(s[1])).slice(0, chat ? 4 : 9);
  const context = [[t(['صافي ثروتك', 'Net worth']), amt(R.netWorth)], [t(['أصول', 'Assets']), num(held().length)], [t(['التزامات', 'Liabilities']), num(data.debts.filter(d => R.debt[d.id].bal > 0).length)], [t(['لقطات شهرية', 'Monthly snapshots']), num(SNAPSHOTS.filter(Boolean).length)]];
  return `<div class="hero" style="margin-bottom:14px"><div><h1>${t(['المساعد', 'Assistant'])}</h1><p class="s">${t(['اسأل عن فلوسك، وكل رقم في الإجابة محسوب من بياناتك.', 'Ask about your money. Every number in an answer is calculated from your data.'])}</p></div></div>
<div class="note" style="margin:0 0 20px"><span>${t(['ده عرض تجريبي من غير ذكاء اصطناعي: بيفهم أسئلة محددة، وبيجاوب بحسابات النموذج.', 'This is a demo with no AI service. It understands a set of questions and answers with the prototype’s own calculations.'])}</span></div>
<div class="talk"><section class="chat" aria-label="${t(['المحادثة', 'Conversation'])}">${chat ? chat.items.map(x => `<div class="ask"><span class="sr">${t(['سؤالك: ', 'You asked: '])}</span>${esc(x.q)}</div><div class="card reply">${x.out[l][+veil]}</div>`).join('') : ''}
<div class="ideas"><h2>${chat ? t(['اسأل كمان', 'Ask next']) : t(['ابدأ بسؤال', 'Start with a question'])}</h2><div class="pick">${ideas.map(s => `<button type="button" data-ask="${esc(t(s))}">${t(s)}</button>`).join('')}</div></div>
<form class="askbar" data-chat novalidate><label class="sr" for="question">${t(['سؤالك', 'Your question'])}</label><input id="question" type="text" maxlength="200" autocomplete="off" placeholder="${t(['اكتب سؤالك', 'Type your question'])}"><button class="btn p" type="submit">${t(['اسأل', 'Ask'])}</button></form></section>
<aside class="stack"><section class="card"><h2>${t(['المساعد شايف إيه؟', 'What the assistant can see'])}</h2><dl>${context.map(([a, b]) => `<dt>${a}</dt><dd>${b}</dd>`).join('')}</dl><p class="s" style="margin-top:10px">${t(['مفيش حاجة بتخرج من متصفحك.', 'Nothing leaves your browser.'])} <a href="#preferences" style="text-decoration:underline">${t(['غيّر ده', 'Change this'])}</a></p></section>
<section class="card"><div class="ghead"><h2>${t(['المحادثات', 'Conversations'])}</h2>${chat ? `<button class="btn t" data-newchat>${t(['محادثة جديدة', 'New'])}</button>` : ''}</div>${chats.list.map(c => `<div class="hist"><button data-chatid="${c.id}"${c.id === chats.current ? ' aria-current="true"' : ''}>${esc(c.title)}</button><button class="x" data-dropchat="${c.id}" aria-label="${t(['امسح المحادثة: ', 'Delete conversation: '])}${esc(c.title)}">×</button></div>`).join('') || `<p class="s">${t(['لسه مفيش محادثات.', 'No conversations yet.'])}</p>`}</section></aside></div>`;
};

function wireAssistant() {
  const latest = () => { render(); const r = [...document.querySelectorAll('.ask')].pop(); r?.scrollIntoView({ block: 'start' }); $('#question')?.focus({ preventScroll: true }); };
  $('#view').addEventListener('submit', e => { if (e.target.matches('[data-chat]')) { e.preventDefault(); if ($('#question').value.trim()) { ask($('#question').value); latest(); } } });
  $('#view').addEventListener('click', e => {
    const d = e.target.closest('button')?.dataset; if (!d) return;
    if (d.ask) { ask(d.ask); latest(); }
    if ('newchat' in d) { chats.current = null; keepChats(); refocus('#question'); }
    if (d.chatid) { chats.current = +d.chatid; keepChats(); refocus(`[data-chatid="${d.chatid}"]`); }
    if (d.dropchat) { chats.list = chats.list.filter(c => c.id !== +d.dropchat); if (chats.current === +d.dropchat) chats.current = null; keepChats(); refocus('#question'); say(t(['اتمسحت المحادثة', 'Conversation deleted'])); }
  });
}
