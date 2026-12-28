// What the Telegram bot understands and says. No network or database code here.
import { READY, type Answer, type Ask } from './assistant';
import type { Values } from './entry';
import { digits } from './format';
import { CATEGORY, CURRENCY, TYPE, dateText, purityName, tr, type Lang, type Pair } from './i18n';
import { D } from './ledger';
import type { Asset, Category, Portfolio, Tx } from './types';

export const TELEGRAM_CONSENT: Pair = [
  'موافق إن اللي بكتبه للبوت، وردوده اللي فيها أصولي وصافي ثروتي، تعدي على تليجرام وتفضل محفوظة في المحادثة عنده. تليجرام شركة برّه محفظتى، وشات البوت مش متشفّر بين الطرفين. وعارف إن اللي يفتح تليجرام بتاعي يقدر يسأل البوت ويسجّل فيه من غير باسورد محفظتى ولا خطوتين. أقدر أفصل البوت في أي وقت.',
  'I agree that what I write to the bot, and its replies about my assets and net worth, pass through Telegram and stay in the chat there. Telegram is a company outside Mahfazty, and bot chats are not end-to-end encrypted. I know that anyone who opens my Telegram can ask the bot and record with it, without my Mahfazty password or two-step login. I can disconnect the bot at any time.',
];

export type Draft = { id: string; other: string; values: Values } & ({ form: 'asset'; category: Category } | { form: 'tx' });
export type Order = { do: 'start'; code: string } | { do: 'help' } | { do: 'stop' } | { do: 'ask'; ask: Ask } | { do: 'write'; text: string };

const flat = (s: string) => s.normalize('NFKC').toLowerCase().replace(/[\u064b-\u0652\u0640]/g, '').replace(/[أإآ]/g, 'ا').replace(/ى/g, 'ي').replace(/ة/g, 'ه').replace(/[^\p{L}\p{N}/%]+/gu, ' ').trim();
const TOPIC: [RegExp, Ask][] = [
  [/صافي|ثروت|معايا كام|net worth|worth/, { topic: 'net_worth' }], [/زكاه|zakat/, { topic: 'zakat' }], [/عليا كام|ديون|التزام|owe|debt/, { topic: 'debts' }],
  [/اتغير|الشهر|change/, { topic: 'change', period: 'month' }], [/اهداف|goal/, { topic: 'goals' }], [/متوزع|توزيع|split/, { topic: 'split' }], [/خسر|lost|worst/, { topic: 'profit', order: 'worst' }], [/كسب|مكسب|profit|gain|best/, { topic: 'profit', order: 'best' }],
  [/قسط|اقساط|عوائد|الجايه|coming|payment/, { topic: 'savings' }],
  [/فضه|silver/, { topic: 'price', symbol: 'silver' }], [/دهب|ذهب|gold/, { topic: 'price', symbol: 'gold' }], [/دولار|dollar|usd/, { topic: 'price', symbol: 'USD' }], [/يورو|euro/, { topic: 'price', symbol: 'EUR' }], [/ريال|riyal/, { topic: 'price', symbol: 'SAR' }], [/استرليني|sterling/, { topic: 'price', symbol: 'GBP' }], [/درهم|dirham/, { topic: 'price', symbol: 'AED' }], [/دينار|dinar/, { topic: 'price', symbol: 'KWD' }],
];
const KARAT = /(?:^|\s)(18|21|22|24)(?=\s|$)/, QUESTION = /[؟?]|(?:^|\s)(?:كام|بكام|ايه|ازاي|what|how|which)(?=\s|$)/;
/** What a message is for. A question never records anything, and a sentence with an amount is never read as a question unless it asks one. */
export function orderOf(message: string): Order {
  const text = message.trim(), command = /^\/([a-z]+)(?:@\w+)?(?:\s+([\w-]{1,64}))?\s*$/i.exec(text), word = command?.[1]!.toLowerCase();
  if (word === 'start') return command![2] ? { do: 'start', code: command![2] } : { do: 'help' };
  if (word === 'stop') return { do: 'stop' }; if (word === 'worth') return { do: 'ask', ask: { topic: 'net_worth' } }; if (word || text.startsWith('/')) return { do: 'help' };
  const said = flat(text), ready = READY.find(([, q]) => q.some(x => flat(x) === said)); if (ready) return { do: 'ask', ask: ready[2] };
  if (QUESTION.test(text.toLowerCase()) || QUESTION.test(said) || !/\p{N}/u.test(said)) {
    const karat = KARAT.exec(said), found = TOPIC.find(([r]) => r.test(said))?.[1];
    if (found) return { do: 'ask', ask: found.symbol === 'gold' && karat ? { ...found, karat: Number(karat[1]) } : found };
    if (QUESTION.test(text.toLowerCase()) || QUESTION.test(said)) return { do: 'help' };
  }
  return { do: 'write', text };
}

const RTL = '\u200f';
/** Plain text: nothing in it is read as formatting, whatever an asset is called. */
export const answerText = (a: Answer, lang: Lang, hidden: boolean): string => [`${a.title}${a.big ? `: ${a.big}` : ''}`, ...a.rows.slice(0, 10).map(([k, v]) => `${k}: ${v}`), a.note ? `\n${a.note}` : '',
  hidden ? `\n${tr(lang)(['المبالغ مخفية لأنك مخفيها في إعدادات محفظتى.', 'Amounts are hidden because you hide them in Mahfazty’s settings.'])}` : ''].filter(Boolean).map(l => (lang === 'ar' ? RTL + l : l)).join('\n');

export const helpText = (lang: Lang) => tr(lang)([
  'ابعت جملة زي ما بتقولها، وهتراجعها قبل ما تتسجل:\n• اشتريت 5 جرام دهب عيار 21 بـ 32 ألف\n• قبضت 8000 جنيه إيجار الشقة\n• سحبت 500 جنيه من البنك\n\nأو اسأل:\n• صافي ثروتي كام؟\n• الدهب بكام؟\n• عليّا كام؟\n\nلفصل البوت ابعت /stop',
  'Write a sentence the way you would say it, and check it before it is recorded:\n• Bought 5 grams of 21 karat gold for 32,000\n• Received 8,000 rent\n• Withdrew 500 from the bank\n\nOr ask:\n• What is my net worth?\n• What is gold at?\n• How much do I owe?\n\nTo disconnect the bot, send /stop',
]);

/** Everything that would be saved, one line each. Amounts show even when the app hides them: the person has just typed them here. */
export function draftText(x: Tx, asset: Asset | undefined, p: Portfolio, lang: Lang, note: { unlinked?: boolean; twin?: boolean }): string {
  const t = tr(lang), of = (id: string | null) => p.assets.find(a => a.id === id), a = asset ?? of(x.assetId), out: [Pair, string][] = [], money = (n: string) => `${digits(n, 2, true)} ${t(CURRENCY[x.currency])}`;
  const debt = p.liabilities.find(l => l.id === x.liabilityId), purity = a && purityName(a);
  out.push([['العملية', 'Entry'], t(TYPE[x.type])]);
  if (a) out.push([['الأصل', 'Asset'], asset ? `${a.name} (${t([`جديد، ${CATEGORY[a.category][0]}`, `new, ${CATEGORY[a.category][1].toLowerCase()}`])})` : a.name]); if (debt) out.push([['الالتزام', 'Liability'], debt.name]);
  if (asset && purity) out.push([['العيار', 'Purity'], t(purity)]);
  if (x.quantity) out.push([['الكمية', 'Quantity'], a?.unit === 'own' ? `${digits(new D(x.quantity).times(100), 2, true)}%` : digits(x.quantity, 6, true)]);
  if (x.amount) out.push([['المبلغ', 'Amount'], money(x.amount)]); if (x.cost && x.type === 'open') out.push([['التكلفة', 'Cost'], money(x.cost)]); if (x.type === 'value' && x.price) out.push([['السعر', 'Price'], digits(x.price, 4, true)]);
  const account = of(x.accountId), to = of(x.toAssetId); if (account) out.push([['الحساب', 'Account'], account.name]); if (to) out.push([['إلى', 'To'], to.name]);
  out.push([['التاريخ', 'Date'], dateText(asset?.acquiredOn ?? x.date, lang)]);
  return [t(['راجعها قبل ما تتسجل:', 'Check it before it is recorded:']), ...out.map(([k, v]) => `${t(k)}: ${v}`), ...(note.unlinked ? [`\n${t(['مش هتتخصم من حسابك. لو عايز كده سجّلها من التطبيق.', 'It will not be taken from your account. To do that, record it in the app.'])}`] : []), ...(note.twin ? [`\n${t(['فيه معاملة زيها بالظبط في نفس اليوم.', 'There is already an identical transaction on that day.'])}`] : [])].map(l => (lang === 'ar' ? RTL + l : l)).join('\n');
}
/** The keyboard under the chat. */
export const keysOf = (lang: Lang): string[][] => { const q = (k: string) => tr(lang)(READY.find(r => r[0] === k)![1]); return [[q('worth')], [q('gold'), q('month')], [q('debts'), q('next')]]; };
