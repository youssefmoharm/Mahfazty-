# Prototype

A clickable prototype of the overview, assets, asset details, transactions, add-asset and record-transaction screens, in Arabic and English, light and dark. It is for agreeing on the design and is not the app. Every starting figure is sample data and no price is fetched. What you add is kept in your own browser, and "Restore the sample data" clears it.

Open `index.html` in a browser.

- `ledger.js`: the calculations, with no screen code. Totals, average cost, gains and debts are worked out again from the transactions every time. Run `node --test` to check them.
- `sample.js`: the sample data. "Today" is fixed at 27 December 2026.
- `app.js`: screens. `forms.js`: adding assets, recording and editing transactions, updating prices.
- `tokens.css` and `logo/` are copies from `brand/`.

Limits: payments go through accounts in pounds only, transfers need two accounts in the same currency, and the euro rate is always typed in.
