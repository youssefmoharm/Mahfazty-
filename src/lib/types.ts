// Shapes shared by the database layer, the calculations and the screens.
// Amounts travel as decimal strings, never as floating-point numbers.

export const CATEGORIES = ['real_estate', 'gold', 'silver', 'stocks', 'funds', 'cash', 'other'] as const;
export type Category = (typeof CATEGORIES)[number];

export const CURRENCIES = ['EGP', 'USD', 'EUR', 'GBP', 'SAR', 'AED', 'KWD'] as const;
export type Currency = (typeof CURRENCIES)[number];

/** `own` is a share of a whole thing: a quantity of 0.5 is half of it. */
export type Unit = 'gram' | 'share' | 'unit' | 'own' | 'money';

export const TX_TYPES = ['open', 'buy', 'sell', 'deposit', 'withdraw', 'transfer', 'dividend', 'interest', 'fee', 'value', 'borrow', 'repay'] as const;
export type TxType = (typeof TX_TYPES)[number];

export interface Asset {
  id: string;
  category: Category;
  name: string;
  unit: Unit;
  /** Currency its price is quoted in. For cash, the currency held. */
  currency: Currency;
  /** Metal purity in thousandths, for example 875 for 21K gold. */
  fineness: string | null;
  form: string | null;
  kind: string | null;
  location: string | null;
  /** Purchase date, for the person's own reference. */
  acquiredOn: string | null;
  /** `market` follows stored market prices; `manual` uses the last price the person entered. */
  priceMode: 'market' | 'manual';
}

export interface Liability { id: string; name: string; currency: Currency }

export interface Tx {
  id: string;
  /** Order of entry, used to order transactions on the same day. */
  seq: number;
  type: TxType;
  /** YYYY-MM-DD */
  date: string;
  assetId: string | null;
  toAssetId: string | null;
  /** The person's own cash account the money moved through; null means money from or to outside. */
  accountId: string | null;
  liabilityId: string | null;
  quantity: string | null;
  amount: string | null;
  /** Currency of `amount` and `fee`. */
  currency: Currency;
  /** Pounds per unit of `currency` on the day. */
  rate: string;
  price: string | null;
  /** Total cost in pounds, for an asset that was already owned. */
  cost: string | null;
  fee: string | null;
  memo: string | null;
  createdAt: string;
  deletedAt: string | null;
  edits: number;
}

export interface Portfolio { assets: Asset[]; liabilities: Liability[]; transactions: Tx[] }

/** `gold` and `silver` are pounds per gram of pure metal; currencies are pounds per unit. */
export type MarketSymbol = 'gold' | 'silver' | Exclude<Currency, 'EGP'>;
export interface MarketPrice { price: string; source: string; observedAt: string }
export type Market = Partial<Record<MarketSymbol, MarketPrice>>;

export interface CategorySnapshot { value: string; put: string; income: string }
export interface Snapshot {
  date: string;
  netWorth: string;
  totalAssets: string;
  totalLiabilities: string;
  /** All money added from outside, less all money taken out, up to this day. */
  contributed: string;
  categories: Partial<Record<Category, CategorySnapshot>>;
  /** Market prices in force that day, so the day can be shown in another currency later. */
  prices: Partial<Record<MarketSymbol, string>>;
  /** Names of holdings left out because they had no price. */
  missing: string[];
}
