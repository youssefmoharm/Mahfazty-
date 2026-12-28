import 'server-only';
import { snapshot } from '@/lib/ledger';
import { weeks } from '@/lib/week';
import type { Book } from './book';

/** The weeks behind the signed-in person, newest first, ending with this moment. */
export const weeksOf = ({ portfolio, market, snapshots, today }: Book, count?: number) => weeks(snapshots, snapshot(portfolio, market, today), count);
