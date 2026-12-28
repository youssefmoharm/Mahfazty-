// What to do next, for someone who has just started. Each step is checked against the records, so nothing is ticked by hand.
import type { Checkup } from './checkup';
import type { Goal } from './goals';
import type { Pair } from './i18n';
import type { Totals } from './ledger';

export interface Step { key: 'first' | 'more' | 'checkup' | 'goal'; done: boolean; name: Pair; why: Pair; href: string; go: Pair }
export function steps({ totals, checkup, goals }: { totals: Totals; checkup: Checkup; goals: Goal[] }): Step[] {
  return [
    { key: 'first', done: totals.holdings.length > 0, name: ['سجّل أول أصل', 'Record your first asset'], why: ['عشان صافي ثروتك يبدأ يظهر.', 'So your net worth starts to show.'], href: '/assets/new', go: ['أضف أصل', 'Add an asset'] },
    { key: 'more', done: [...totals.byCategory.values()].filter(v => v.gt(0)).length > 1, name: ['كمّل باقي اللي تملكه', 'Add the rest of what you own'], why: ['حساب في البنك، شقة، شهادة. الصورة بتكمل لما كل حاجة تبقى موجودة.', 'A bank account, a home, a certificate. The picture is complete once everything is in it.'], href: '/assets/new', go: ['أضف أصل', 'Add an asset'] },
    { key: 'checkup', done: checkup.monthly !== null, name: ['اكشف على فلوسك', 'Give your money a check-up'], why: ['سؤال واحد عن مصروفك، وتعرف فلوسك تكفيك كام شهر.', 'One question about your spending tells you how many months your money lasts.'], href: '/checkup', go: ['ابدأ الكشف', 'Start'] },
    { key: 'goal', done: goals.length > 0, name: ['حدد هدف', 'Set a goal'], why: ['عربية أو شقة أو أي مبلغ، ونقولك وصلت لفين.', 'A car, a home or any amount, and see how close you are.'], href: '/goals/new', go: ['أضف هدف', 'Add a goal'] },
  ];
}
