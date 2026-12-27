# Prototype

A clickable prototype of the overview, assets, asset details, transactions, add-asset, record-transaction, markets, analytics, assistant, settings, landing, sign-in and first-steps screens, in Arabic and English, light and dark. It is for agreeing on the design and is not the app. Every starting figure is sample data and no price is fetched. What you add is kept in your own browser, and "Restore the sample data" clears it.

Open `index.html` in a browser.

- `ledger.js`: the calculations, with no screen code. Totals, average cost, gains and debts are worked out again from the transactions every time. Run `node --test` to check them.
- `sample.js`: the sample data. "Today" is fixed at 27 December 2026.
- `app.js`: screens. `forms.js`: adding assets, recording and editing transactions, updating prices. `insights.js`: markets and analytics. `assistant.js`: the assistant demo. `preferences.js`: settings. `welcome.js`: landing, sign-in and first steps.
- `tokens.css` and `logo/` are copies from `brand/`.

The monthly records behind the charts are worked out from the same sample transactions, so the figures agree across screens. May is missing on purpose, and the euro is out of date on purpose, to show both cases. Indices and news stay empty until there is a licensed source.

The assistant is a demo with no AI service. It matches a question to a fixed set of calculations, marks each line as data, estimate, assumption, scenario or limit, and says so when it does not know. Answers are kept as they were given.

The landing page always shows the sample portfolio and lists what does not work yet. The sign-in fields are locked, so no email or password can be typed. First steps can open an empty portfolio, which has no monthly records and so no comparisons.

The app opens dark and the pages before it open light, as on the brand board, until someone picks a look.

Limits: changing the base currency converts everything, past months included, at one sample rate; the real app should keep each month’s own rate. Notifications and account security are shown but not working. Data is copied, not downloaded, because the hosted page cannot start downloads. Payments go through accounts in pounds only, transfers need two accounts in the same currency.
