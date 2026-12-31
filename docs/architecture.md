# How the code is divided

The code follows the five SOLID principles. This page says what each one means here, and where a change belongs.
`tests/architecture.test.ts` fails when a file reaches somewhere it should not.

## The parts

| Part | Its one job | May use |
| --- | --- | --- |
| `src/lib` | Calculations, rules and wording. Runs in the browser and on the server | Nothing else, apart from the names of the icons |
| `src/server/store` | Database queries, one file for each subject | `lib` |
| `src/server` | Services: sign-in, prices, the assistant, the bot, email, files | `lib`, `store` |
| `src/components` | What people see and press | `lib`, the actions, and types from `server` |
| `src/app` | Pages, addresses and actions. Checks who is asking and puts the parts together | All of them |

A few services still keep their own queries, because the queries and the rules around them only make sense together: sign-in, two-step login,
devices, photos, feedback, inflation and the shared family view.

## The principles

**One job for each file (S).** A form's action reads the answers, a file in `lib` decides what they mean, and a store writes them. Reading a price
provider, choosing between providers and storing the result are three files in `server/prices`.

**Add without editing (O).** These are tables, and the code around them does not change when one grows:

| To add | Write it in |
| --- | --- |
| A type of transaction | `TX_TYPES` in `lib/types.ts`, its effect in `lib/ledger/rules.ts`, what its form asks in `lib/entry/transaction.ts` |
| Something the assistant can answer | `TOPICS` in `lib/assistant/asks.ts`, and a function in `lib/assistant/topics` listed in `lib/assistant/index.ts` |
| A tool the model can call | `TOOLS` in `lib/chat.ts`, and what it does in `server/chat/tools.ts` |
| A metal or another source for its price | `METALS` in `server/prices/sources.ts` |
| A table to include in a person's export | `TABLES` in `server/store/export.ts` |

For transaction types and topics, the type check fails until every table has the new one. A new type or category also needs a database migration.

**Parts that can stand in for each other (L).** Every rule, topic, tool and price source of one kind takes the same input and gives the same kind of
answer, so nothing that calls them asks which one it has.

**Ask only for what is needed (I).** A page loads goals from `store/goals` without knowing about cars or chats. Functions take the few fields they
use, as in `Pick<Plan, 'id' | 'name'>`, and not the whole record.

**Depend on a description, not on a provider (D).** A reply is given a `World` (the person's records and memories) and a `Model` (something that
answers), so the tests run it without a database. Groq's address and key are only in `server/ai/groq.ts`, Gmail only in `server/mail.ts`, and
Telegram's only in `server/telegram/api.ts`. Queries take the open transaction `q` as an argument, so a store never decides whose records it sees.
