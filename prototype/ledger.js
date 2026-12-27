// Pure calculations. Holdings, costs, gains and debts are always worked out
// again from the transactions, so an edit or a deletion can never leave a
// total out of step with the history. No screen code in this file.

const isPound = a => a.c === 'cash' && a.ccy === 'EGP';
const round = (x, places = 2) => { const k = 10 ** places; return Math.round((x + Number.EPSILON) * k) / k; };
const inPounds = x => round(x.amt * (x.rate || 1));

/**
 * @param data  { assets, debts, tx }
 * @param until only count transactions up to this date (YYYY-MM-DD)
 */
function calculate(data, until = '9999') {
  const pos = {}, debt = {}, added = {}, saleGain = {}, problems = [];
  for (const a of data.assets) {
    pos[a.id] = { q: 0, cost: isPound(a) ? null : 0, realised: 0, income: 0, fees: 0, put: 0, price: isPound(a) ? 1 : a.price || 0, priceDate: a.pd || '', written: null, count: 0 };
  }
  for (const d of data.debts) debt[d.id] = { bal: 0, last: null, count: 0 };

  const asset = id => data.assets.find(a => a.id === id);
  const live = data.tx
    .filter(x => !x.del && x.d <= until)
    .sort((a, b) => (a.d < b.d ? -1 : a.d > b.d ? 1 : a.no - b.no));

  for (const x of live) {
    const p = pos[x.a], fee = x.fee || 0;
    // Money moving through one of the user's own pound accounts.
    const account = amount => { if (x.acct) { pos[x.acct].q = round(pos[x.acct].q + amount); pos[x.acct].count++; } };
    // Money entering (+) or leaving (−) the portfolio from outside.
    const outside = amount => { const m = x.d.slice(0, 7); added[m] = round((added[m] || 0) + amount); };
    // Net money put into this asset, so that a gain over a period can leave it out.
    const put = amount => { p.put = round(p.put + amount); };
    // Takes units out at average cost, which leaves the average unchanged.
    const takeOut = q => {
      const share = p.cost === null || !p.q ? null : p.cost * q / p.q;
      p.q = round(p.q - q, 6);
      if (p.cost !== null) p.cost = round(p.cost - share);
      if (!p.q && !isPound(asset(x.a))) p.cost = 0;
      return share;
    };
    const putIn = (q, cost) => { p.q = round(p.q + q, 6); if (p.cost !== null) p.cost = cost === null ? null : round(p.cost + cost); };
    const setPrice = () => { if (x.price && x.d >= p.priceDate) { p.price = x.price; p.priceDate = x.d; p.written = x.d; } };

    if (x.type === 'open') { putIn(x.qty, x.cost ?? null); setPrice(); const v = round(x.qty * (x.price || p.price)); put(v); outside(v); }
    if (x.type === 'buy') { const paid = inPounds(x) + fee; putIn(x.qty, paid); put(paid); x.acct ? account(-paid) : outside(paid); }
    if (x.type === 'sell') {
      const net = inPounds(x) - fee, cost = takeOut(x.qty);
      if (cost !== null) { saleGain[x.id] = round(net - cost); p.realised += saleGain[x.id]; }
      put(-net); x.acct ? account(net) : outside(-net);
    }
    if (x.type === 'deposit') { putIn(x.amt, inPounds(x)); put(inPounds(x)); outside(inPounds(x)); }
    if (x.type === 'withdraw') { const cost = takeOut(x.amt); if (cost !== null) p.realised += round(inPounds(x) - cost); put(-inPounds(x)); outside(-inPounds(x)); }
    // A transfer carries its cost along: no added money and no gain.
    if (x.type === 'transfer') {
      const cost = takeOut(x.amt), to = pos[x.to];
      to.q = round(to.q + x.amt, 6); to.count++;
      put(-round(x.amt * p.price)); to.put = round(to.put + x.amt * p.price);
      if (to.cost !== null) to.cost = cost === null ? null : round(to.cost + cost);
    }
    if (x.type === 'dividend' || x.type === 'interest') { p.income += inPounds(x); account(inPounds(x)); }
    if (x.type === 'fee') { p.fees += inPounds(x); account(-inPounds(x)); }
    if (x.type === 'value') setPrice();
    if (x.type === 'borrow') { const d = debt[x.debt]; d.bal = round(d.bal + inPounds(x)); d.count++; x.acct ? account(inPounds(x)) : outside(-inPounds(x)); }
    if (x.type === 'repay') { const d = debt[x.debt]; d.bal = round(d.bal - inPounds(x)); d.last = x.d; d.count++; x.acct ? account(-inPounds(x) - fee) : outside(inPounds(x)); }
    if (p) p.count++;

    if (x.debt && debt[x.debt].bal < -0.005) problems.push({ tx: x, debt: x.debt });
    for (const id of [x.a, x.acct, x.to]) if (id && pos[id].q < -1e-6) problems.push({ tx: x, asset: id });
  }

  const value = id => round(pos[id].q * pos[id].price, 0);
  const totalAssets = data.assets.reduce((s, a) => s + value(a.id), 0);
  const totalDebts = data.debts.reduce((s, d) => s + debt[d.id].bal, 0);
  return { pos, debt, added, saleGain, problems, value, totalAssets, totalDebts, netWorth: totalAssets - totalDebts };
}

/** A record of one day's totals by category. Snapshots are stored and never rebuilt from today's prices. */
function snapshot(data, date) {
  const r = calculate(data, date), s = { date, netWorth: r.netWorth, totalAssets: r.totalAssets, totalDebts: r.totalDebts, cats: {} };
  for (const a of data.assets) {
    const c = s.cats[a.c] ??= { value: 0, put: 0, income: 0 }, p = r.pos[a.id];
    c.value += r.value(a.id); c.income = round(c.income + p.income - p.fees);
    // A pound account is only ever moved by its transactions, so it has no market gain.
    c.put = round(c.put + (isPound(a) ? r.value(a.id) : p.put));
  }
  return s;
}

/**
 * Splits the change between two snapshots into money added and everything else,
 * and gives each category's own gain with the money moved in or out removed.
 */
function explain(from, to, added, late = 0) {
  const change = to.netWorth - from.netWorth, market = round(change - added - late), none = { value: 0, put: 0, income: 0 };
  const cats = Object.keys({ ...from.cats, ...to.cats }).map(k => {
    const a = from.cats[k] || none, b = to.cats[k] || none, moved = round(b.put - a.put);
    const gain = round(b.value - a.value - moved + b.income - a.income), base = a.value + Math.max(0, moved);
    return { k, start: a.value, end: b.value, moved, gain, rate: base > 0 ? gain / base * 100 : null };
  });
  return { change, added, late, market, cats, rest: round(market - cats.reduce((s, c) => s + c.gain, 0)) };
}

if (typeof module !== 'undefined') module.exports = { calculate, snapshot, explain, isPound, round, inPounds };
