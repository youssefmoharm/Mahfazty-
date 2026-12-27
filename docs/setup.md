# Setting up Mahfazty

## Run it locally

Needs Node 22+ and PostgreSQL.

```sh
npm ci
./scripts/local-db.sh          # a throwaway database on port 54329, with every migration applied
cp .env.example .env.local     # then fill in the Neon Auth values
npm run dev
```

Locally, Neon Auth accepts sign-ins from `localhost` only while "allow localhost" is on in its settings.

## Checks

```sh
npm run typecheck
./scripts/local-db.sh mahfazty_test && TEST_DATABASE_URL=postgres://owner@127.0.0.1:54329/mahfazty_test npm test
npm run build && npm run test:e2e   # a real browser, two people, and a local stand-in for Neon Auth; needs Playwright
```

## Hosted database (Neon)

1. Apply the migrations as the owner: `OWNER_DATABASE_URL=… npm run db:migrate`. The app never gets this address.
2. Give the two roles a password, in SQL: `alter role mahfazty_app login password '…'`, and the same for `mahfazty_jobs`.
   Don't create or reset them in the Neon console: roles made there can bypass row-level security.
3. Use the pooled address for both. Each query runs inside its own transaction, which is what the pooler needs.

Neon Auth settings: email and password on, email verification required with a **code**, sign in after verification on,
and the site's address in the trusted domains.

## Hosting (Vercel)

Import the repository, and set the variables from `.env.example` for Production and Preview. `vercel.json` places the app in
Frankfurt, beside the database, and runs `/api/cron/daily` at 20:00 UTC, which is 22:00 or 23:00 in Cairo.
Vercel runs scheduled jobs on the production deployment only.

## What the daily job does

It fetches prices, then stores one snapshot of each person's totals. A day that already has one keeps it. If a price is
missing, the snapshot lists what was left out, and that day is not used in comparisons or drawn on the chart.

| Price | Source | Notes |
|---|---|---|
| Currencies | ExchangeRate-API, open access | Daily. Requires the link shown in the app. |
| Gold | MetalCharts | World price turned into pounds per gram. Requires the link shown in the app. |
| Silver | MetalCharts | Only with a free key. Otherwise people enter it. |
| Past days | [currency-api](https://github.com/fawazahmed0/exchange-api), CC0 | Looked up when someone enters a purchase date, from 7 March 2024 on, and kept in `app.day_prices`. A day without a price stays empty. |
| Shares and funds | Entered by hand | No free source with the right to show Egyptian prices was found. |

## Known limits of the free plans

- Neon keeps about six hours of history to restore from. Before inviting more people, add a daily export kept elsewhere.
- Neon Auth's shared email sender is meant for testing. A real launch needs the project's own sender and domain.
