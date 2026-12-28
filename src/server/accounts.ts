import 'server-only';
import { problemText } from '@/lib/entry';
import type { Lang } from '@/lib/i18n';
import { calculate } from '@/lib/ledger';
import type { Asset, Portfolio } from '@/lib/types';
import type { Result } from './change';

/** Refuses anything that would take an account, a holding or a debt below zero on any day. */
export function broken(p: Portfolio, lang: Lang): Result | null {
  const problem = calculate(p, {}).ledger.problems[0];
  return problem ? { ok: false, errors: { [problem.assetId && problem.assetId === problem.tx.accountId ? 'accountId' : 'form']: problemText(problem, p, lang) } } : null;
}
/** The chosen cash account; null when none was chosen, and undefined when the choice does not fit. */
export const cashAccount = (p: Portfolio, id: string | undefined, currency: Asset['currency']) => (id ? p.assets.find(a => a.id === id && a.category === 'cash' && a.currency === currency) : null);
export const WRONG_ACCOUNT = ['اختار حساب بنفس العملة.', 'Choose an account in the same currency.'] as const;
