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
Frankfurt, beside the database, and schedules the jobs below. They use Vercel Schedules, which the free plan allows every 15 minutes at
most, started within 15 minutes of the set time. `/api/cron/prices` runs every hour: it
refreshes prices, then fills in up to 60 past days that the gain and loss charts still need. `/api/cron/daily` runs at 20:00 UTC, which is 22:00 or 23:00 in Cairo.

## Backups

`/api/cron/backup` runs every six hours. It copies every table (`app.dump()`), compresses and encrypts it with AES-256-GCM using
`BACKUP_KEY`, stores it in a **private** Vercel Blob store, and reads it back before recording it in `app.backups`. Files delete
themselves after 60 days. Once a week the stored file is also restored into a separate empty database, compared row by row with the
backup, and rolled back. Settings shows both times, and a failure shows up in Vercel as a failed run.

Set up:

1. Create a private Blob store connected to the project. That adds `BLOB_READ_WRITE_TOKEN`.
2. Set `BACKUP_KEY` (`openssl rand -base64 32`) and keep a second copy of it somewhere safe outside Vercel. Without it, no backup can be opened.
3. For the weekly rehearsal, create an empty database with its own role, and set `RESTORE_TEST_DATABASE_URL`:
   `create role mahfazty_rehearsal login password '…'; create database mahfazty_rehearsal owner mahfazty_rehearsal;`

To bring everything back:

1. Download the newest `backups/….mhfz` file from the Blob store in the Vercel dashboard.
2. Apply the migrations to an empty database: `OWNER_DATABASE_URL=… npm run db:migrate`.
3. `BACKUP_KEY=… OWNER_DATABASE_URL=… node scripts/restore.mjs file.mhfz`. It checks every row, or changes nothing. Needs Node 22.18+.
4. Point the app at the new database, after giving its roles their passwords.

Invoice photos live in `app.photo_files`, which the six-hourly file leaves out: carrying every picture four times a day would fill the
free Blob store and stop the backups. Each photo instead gets its own encrypted copy at `photos/<id>.mhfp` when it is added. After a
restore, a photo comes back from its copy the first time its owner opens it, so keep the same Blob store and `BACKUP_KEY`. Copies of
deleted photos go after 60 days. `app.photo_room()` caps the total below the free limits.

If Neon Auth was lost too, people sign up again and get new ids. The script lists the old ids with their emails; run it with
`--move old-id=new-id` for each person.

## Price alerts by email

Alerts always show in the app. To email them too, for free and without a domain, set `GMAIL_USER` and `GMAIL_APP_PASSWORD` (a Google
app password, which needs 2-step verification) and redeploy. The page then offers email to each person.

## Assistant

Ready questions work with nothing to set up. To let people type their own, create a free Cloudflare account, make a Workers AI API token
(Workers AI, then Use REST API), and set `CLOUDFLARE_ACCOUNT_ID` and `CLOUDFLARE_AI_TOKEN` in Vercel, then redeploy. The free plan has
10,000 neurons a day; `MINE` and `EVERYONE` in `src/server/assistant.ts` keep the app below it. `AI_MODEL` picks another model.

The model gets the question and a fixed list of topics, never a name, a figure or an asset. It only says which topics the question is about;
`src/lib/assistant.ts` works out every number from the records. Questions are not stored or logged.

## Family view

An owner picks assets and an email. That person signs up or in with the same verified email, accepts, and sees today's value of those assets.
An invited email may sign up even when it is not in `ALLOWED_EMAILS`, and keeps its own account when sharing stops. The database hands shared
records over only through `app.shared_records()`, which checks on every call that the share still exists.

## What the daily job does

It fetches prices, then stores one snapshot of each person's totals. A day that already has one keeps it. If a price is
missing, the snapshot lists what was left out, and that day is not used in comparisons or drawn on the chart.

| Price | Source | Notes |
|---|---|---|
| Currencies | [exchangerate.fun](https://github.com/haxqer/FreeExchangeRateApi) | Hourly, no key. It does not say where its rates come from, so a rate is used only when it is within 5% of ExchangeRate-API's daily rate. |
| Currencies, check and fallback | ExchangeRate-API, open access | Daily. Requires the link shown in the app. |
| Gold | MetalCharts | World price turned into pounds per gram. Requires the link shown in the app. |
| Silver | currency-api, CC0 | Daily. With a free MetalCharts key, hourly. |
| Past days | [currency-api](https://github.com/fawazahmed0/exchange-api), CC0 | For purchase dates and the charts, from 7 March 2024 on, and kept in `app.day_prices`. A day without a price stays empty. |
| Inflation | IMF consumer price index (monthly, from CAPMAS), World Bank (yearly) as fallback | No key. Looked up daily; the page shows the last month it covers. |
| Shares and funds | Entered by hand | No free source with the right to show Egyptian prices was found. Looked again in December 2026: egxapi.com is free, but its terms are a draft and grant no right to show the data. |

## Known limits of the free plans

- Neon keeps about six hours of history to restore from, which is why the app takes its own backups.
- Neon Auth's shared email sender is meant for testing. A real launch needs the project's own sender and domain.
