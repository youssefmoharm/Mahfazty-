import 'server-only';
import type { Metadata } from 'next';
import type { Pair } from '@/lib/i18n';
import { locale } from './locale';

/** The page's name in the browser tab, in the language the person reads. Also what a screen reader says first when a page opens. */
export const titled = (name: Pair, about?: Pair) => async (): Promise<Metadata> => { const { t } = await locale(); return { title: t(name), ...(about ? { description: t(about) } : {}) }; };
/** The app's own name around it. */
export const NAME: Pair = ['محفظتى', 'Mahfazty'];
