# محفظتى · Mahfazty

Everything you own, in one clear picture: gold, silver, property, shares, funds and cash, minus what you owe.
Arabic first, with English. Built for Egypt.

The first release has sign-in, onboarding, assets, liabilities, transactions with their edit history, net worth, and a daily
record of it. It shows where you stand. It does not connect to banks or brokers, and it does not give investment advice.

- `src/lib`: the calculations and wording, with no database or framework in them
- `src/server`: sign-in, prices, the assistant and other services, with the database queries in `src/server/store`
- `src/app`: the screens and actions
- `db/migrations`: the tables and the rules that keep each person's records apart
- `brand`, `prototype`: the visual identity and the clickable prototype the screens follow

How to run, test and host it: [docs/setup.md](docs/setup.md).
How the code is divided, and where a change belongs: [docs/architecture.md](docs/architecture.md).
