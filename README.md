# tripzplit

Plan a multi-stop trip, split shared costs, and settle the group in fewer payments — even when someone joins late or leaves early.

**Live app:** <https://6b16c1c00006b5600d95.appwrite.network>  
**Demo (no signup):** <https://6b16c1c00006b5600d95.appwrite.network/demo>  
**Health check:** <https://6b16c1c00006b5600d95.appwrite.network/api/health>

The demo clones the verified Rajasthan scenario for each visitor and makes the visitor **Aman**, the trip admin. All amounts, shares and settlement numbers match the worked example below; the calendar window shifts around the current date so the demo is always in progress.

## At a glance

- **Stack:** SvelteKit 2 + Svelte 5 + TypeScript (strict), Appwrite (Auth + TablesDB), deployed on Appwrite Sites.
- **Money correctness:** integer minor-unit arithmetic, persisted share snapshots, server-side validation, zero-sum checks, deterministic settlement.
- **Hard cases handled:** late joiners/leavers (calendar-day, trip timezone), admin override with audit flag, stale-version conflicts (409), idempotent create/retry, closed-trip immutability.
- **Demo:** one-click guest demo at `/demo` (no signup) with the verified Rajasthan scenario.
- **Quality:** `svelte-check` clean, 208 automated tests, lint/format checks, `/api/health` for live backend status.
- **Security:** server-only Appwrite key, signed httpOnly session cookies, server-side role checks, rate limits, audit trail, `.env` never committed.

---

## Screenshots

### Trip overview

Route, live balances, and the next settlement at a glance.

![Trip overview showing route, balances, and settlement summary](docs/screenshots/trip-overview.png)

### Add an expense in a few taps

Pick the payer, split equally or by exact amounts, and see who is included.

![Expense entry with split options](docs/screenshots/expenses.png)

### Settlement and analysis

Category/day charts plus a clear "who pays whom" plan with fewer payments.

![Analysis charts and settlement plan](docs/screenshots/analysis.png)

---

## What it does

### Core

- **Trips and routes.** Create a trip with origin, destination, dates, timezone, currency and cover. Add stops between any two stops, reorder them, set travel modes per leg, and see leg/stay summaries.
- **Group membership.** Share an 8-character join code or invite link. Admins can add members, promote/demote them, mark leave dates and undo a leave. The last active admin cannot be demoted or removed.
- **Expenses.** Equal split or exact per-person amounts, one payer, optional category (defaults to `other`), fixed-cost flag, notes and a live per-person preview. Payer defaults to the current member; the form remembers the last payer/category in the browser.
- **Late joiners and leavers.** Eligibility is decided by calendar day in the trip's timezone. A member is included from their join day through their leave day, inclusive. An admin can deliberately include an ineligible member; the share is persisted with `adminOverride: true` and the UI marks it.
- **Snapshot shares.** Shares are resolved and written at save time, so changing a join/leave date later never rewrites old expenses. Only an explicit edit changes an expense's shares.
- **Live balances.** Paid vs consumed per person, net balance labels, "who owes me / whom do I owe", per-expense contribution detail and a trip-wide zero-sum check.
- **Settlement.** Deterministic greedy matching from net balances. The screen explains "7 raw debts simplified into 3 payments", offers a "How is this calculated?" expander, and supports UPI links/QR, WhatsApp summary text, copy and print.
- **Admin expense management.** Admins can edit or delete any expense, including one added by another member. The UI says so explicitly and shows `Manage · admin` on other members' rows. Every change is audited.
- **Closed trips.** Closing writes an immutable settlement snapshot, rotates the join code and makes the trip read-only server-side. Reopening clears the snapshot and allows edits again.
- **Activity and audit trail.** Every create/update/delete/close/reopen/join/role change records actor, action, entity, before/after JSON and timestamp. Deletes are soft deletes, so history survives.
- **One-click demo.** Creates a fresh seeded Rajasthan trip for a guest, with route stops, three expenses, an Ajmer insert, a Day-4 joiner, audit entries and the exact settlement.
- **Health endpoint.** `GET /api/health` checks real configuration and a live Appwrite database call, returning `200`/`ok` or `503`/`degraded`.
- **Polish.** Responsive mobile-first layout, sticky desktop trip header, horizontal scroll-snap carousel on phone home, hamburger mobile nav, dark/light theme, theme presets, deterministic pixel avatars, keyboard focus states, reduced-motion support, `aria-live` flash messages and print styles.
- **Profile names.** A global display-name change updates the person's trip memberships and therefore the settlement log, while per-trip name overrides are preserved. Historical audit entries keep the actor name they were written with.

### Extras, all working live

- UPI deep links and server-rendered QR codes on settlement rows (INR only).
- WhatsApp-ready settlement summary and copy-to-clipboard.
- Activity/audit feed.
- Print-friendly analysis and settlement view.
- Guest sessions with a random display name; changing the name updates the navbar immediately.
- Pixel-art app icon and deterministic pixel-polygon avatars.
- Installable-looking responsive UI, but **not** a PWA with an offline queue (see limitations).

No LLM or map API is used anywhere. The money path is local, deterministic TypeScript.

---

## Money engine

The pure domain layer lives in `src/lib/domain/` and has no database, network or UI imports.

### Integer minor units

Amounts are stored as safe integers in the currency's minor unit (paise for INR, cents for USD, and so on). Input is parsed from strings, never via floating point. `src/lib/domain/money.ts` owns the currency exponent table, parsing, formatting and splitting.

```ts
parseAmountToMinor('1000.00', 'INR'); // 100000
splitEqual(100000, ['a', 'b', 'c']); // { a: 33334, b: 33333, c: 33333 }
```

### Invariants enforced at every layer

| Invariant                                     | UI                                                                 | Server                                              | Tests / database                                                             |
| --------------------------------------------- | ------------------------------------------------------------------ | --------------------------------------------------- | ---------------------------------------------------------------------------- |
| `sum(shares) === expense.amount`              | Save disabled until exact split is balanced; live "left to assign" | Rejects wrong totals with a field error             | `validateExactSplit`, `validateExpenseShares`; database amounts are integers |
| `sum(net balances) === 0`                     | Zero-sum note and per-person ledger                                | Recomputed on every read; never stored as a counter | `computeLedger`, `validateSettlement`; property tests                        |
| Settlement reduces every balance to exactly 0 | "How is this calculated?" shows the plan                           | `validateSettlement` on snapshot creation and reads | `simplifyDebts` + `validateSettlement`                                       |

### Rounding

Equal splits use integer division and distribute the remainder one minor unit at a time. The starting recipient is `stableHash(seed) % participantCount`, so the same person is not always charged the extra paisa, and the result is deterministic for a given expense id.

Property test: `src/lib/domain/money.spec.ts` → `always conserves the total (property test)` (500 generated cases).

### Late joiner / leaver rule

1. `membershipWindow()` converts `joinedAt`/`leftAt` instants to calendar dates in the trip's IANA timezone.
2. A member is eligible when `joinedDate <= expenseDate <= leftDate`.
3. Eligibility is resolved when the expense is saved; the resulting shares are persisted.
4. A non-admin cannot save an ineligible participant. An admin can, with an explicit override stored on the share and explained in the UI.
5. A leave date is stored as the last instant of that day in the trip timezone, so "left on 4 Dec" includes expenses dated 4 Dec.

Tests: `src/lib/domain/eligibility.spec.ts`, plus service tests `rejects an ineligible participant for a non-admin` and `lets an admin include an ineligible participant and flags the override`.

### Settlement algorithm

`computeLedger` produces each member's paid, consumed and net amount. `simplifyDebts` then repeatedly matches the largest debtor with the largest creditor, breaking ties by member id. This is deterministic, never needs more than `n - 1` payments, and validates that applying the transfers clears every balance. It is greedy, not provably minimal — disclosed below.

The engine also reports `rawDebtEdges` (pairwise obligations before netting) so the UI can explain the reduction.

---

## Worked example: the Rajasthan demo

Three expenses:

| Expense                 |      Amount | Paid by | Split                                               |
| ----------------------- | ----------: | ------- | --------------------------------------------------- |
| Jaipur hotel (3 nights) |      ₹9,000 | Aman    | Aman, Riya, Karan equally                           |
| Dinner at Handi         |      ₹2,400 | Riya    | Aman, Riya, Karan equally                           |
| Scooter rentals         |      ₹1,200 | Karan   | Aman, Riya, Karan, Neha equally (Neha joined Day 4) |
| **Total**               | **₹12,600** |         |                                                     |

Per-person result (minor units / rupees):

| Member |   Paid | Consumed |         Net |
| ------ | -----: | -------: | ----------: |
| Aman   | ₹9,000 |   ₹4,100 | **+₹4,900** |
| Riya   | ₹2,400 |   ₹4,100 | **−₹1,700** |
| Karan  | ₹1,200 |   ₹4,100 | **−₹2,900** |
| Neha   |     ₹0 |     ₹300 |   **−₹300** |

Balances sum to zero. Seven raw IOU edges simplify to exactly three payments:

| From  | To   | Amount |
| ----- | ---- | -----: |
| Karan | Aman | ₹2,900 |
| Riya  | Aman | ₹1,700 |
| Neha  | Aman |   ₹300 |

Verified by `src/lib/domain/analytics.spec.ts` → `produces the verified Rajasthan analysis`, `src/lib/domain/balances.spec.ts` → `matches the verified balances to the paisa`, and `src/lib/domain/settlement.spec.ts` → `turns seven IOUs into exactly three payments`.

---

## PDF Section 5 edge-case map

| Edge case                  | How it is handled                                                                           | Test (file → name)                                                                                                                                                           |
| -------------------------- | ------------------------------------------------------------------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Person joins mid-trip      | Calendar-day window in trip timezone; earlier dates excluded                                | `eligibility.spec.ts` → `excludes Neha before she joins`; `includes a member from their join day, not the day before`                                                        |
| Admin includes late joiner | Explicit override flag persisted on the share; non-admins rejected                          | `services.spec.ts` → `lets an admin include an ineligible participant and flags the override`                                                                                |
| Person leaves early        | Leave date stored at end-of-day in trip timezone; later expenses excluded                   | `services.spec.ts` → `leaves at end of day, keeps earlier expenses, and excludes later ones`; `eligibility.spec.ts` → `includes a member through their leave day, not after` |
| Split among some people    | Participant list is persisted; only selected people receive shares                          | `services.spec.ts` → `creates an equal split that sums exactly to the total`; `schemas.spec.ts` → `rejects an exact share for an unselected person`                          |
| Payer in split             | Payer is credited in full; their own share is not a debt to themselves                      | `balances.spec.ts` → `exposes paid/consumed alone`; `services.spec.ts` → `credits a payer who is not part of the split in full`                                              |
| Uneven amounts             | Integer remainder distribution; exact-split validation                                      | `money.spec.ts` → `splits exactly, giving the odd paise to a deterministic member`; `services.spec.ts` → `rounds an uneven equal split without losing a minor unit`          |
| Circular debts             | Netting phase removes cycles before matching                                                | `settlement.spec.ts` → `nets out a circular debt before matching`                                                                                                            |
| Concurrent edits           | Version CAS and transaction revision guard; stale writes return a conflict, never overwrite | `services.spec.ts` → `does not silently overwrite a stale edit`; `rejects edits on a closed trip`                                                                            |
| Stop inserted mid-route    | Fractional position between neighbours; deterministic ordering with id tie-break            | `services.spec.ts` → `inserts a stop between two stops and keeps the order deterministic`; `route.spec.ts` → `inserts between two stops`                                     |
| Mode changed on leg        | Mode is stored on the leg and rendered from that stop                                       | `services.spec.ts` → `lets any active member change a leg mode`; `route.spec.ts` → `builds consecutive legs with their travel mode`                                          |

Run all of them with one command:

```sh
npm test
```

Current result: **208 tests across 11 files**, plus 1,700 generated property cases from `fast-check`.

---

## Architecture

```mermaid
flowchart LR
  B[Browser / phone] -->|HTML forms + SvelteKit actions| K[SvelteKit BFF on Appwrite Sites]
  K -->|server-only node-appwrite| A[(Appwrite TablesDB)]
  K -->|server-only| U[Appwrite Auth / sessions]
  K --> D[Pure domain engine<br/>money · eligibility · balances · settlement · route]
  D --> K
  K -->|UPI text, QR SVG, WhatsApp links| B
```

- **Frontend:** Svelte 5 + SvelteKit 3 + TypeScript, runes, adapter-node.
- **Backend:** Appwrite Cloud (TablesDB, Auth, Sites). The browser never receives the Appwrite API key and never calls Appwrite directly.
- **Server:** SvelteKit form actions and `+server.ts` endpoints. All writes go through service functions that re-check membership, roles, trip state and invariants.
- **Data flow:** services load rows, validate with Zod, run pure domain calculations, then persist rows inside Appwrite transactions with CAS versions.
- **No client database SDK:** only the BFF talks to Appwrite, which keeps permission logic in one place.

### Tables

| Table      | Purpose                                      | Notable columns                                                  |
| ---------- | -------------------------------------------- | ---------------------------------------------------------------- |
| `trips`    | Trip metadata and closed-trip snapshot       | `status`, `joinCode`, `revision`, `version`, `settlement`        |
| `members`  | Membership, role and trip-local display name | `userId`, `displayName`, `role`, `joinedAt`, `leftAt`, `version` |
| `stops`    | Route stops and legs                         | fractional `position`, `modeToNext`, times, `version`            |
| `expenses` | Expense header and snapshotted shares        | `payerId`, `amount`, `shares[]`, `clientRequestId`, `version`    |
| `profiles` | Global identity                              | `userId`, `displayName`, `defaultCurrency`, `upiId`, `version`   |
| `activity` | Append-only audit feed                       | `actorId`, `actorName`, `action`, `beforeJson`, `afterJson`      |

Indexes cover trip lookups, join codes, unique client request ids and `(tripId, position)`. `npm run setup:db` is idempotent.

---

## Concurrency, idempotency and conflicts

- **Optimistic locking:** `trips`, `members`, `stops`, `expenses` and `profiles` all carry a `version`. Updates use compare-and-swap; a stale version returns `null` and the service raises a clear `409` conflict.
- **Transactions:** multi-row writes (expense + audit, close + snapshot, profile + membership rename) run in an Appwrite transaction. Commit conflicts are retried a bounded number of times with jittered backoff.
- **Trip revision guard:** every trip mutation bumps `trips.revision` in the same transaction, so a concurrent close and edit cannot both silently commit.
- **Idempotent creates:** the browser sends a `clientRequestId`; unique indexes per trip/entity make a double-tap or retry return the original row instead of a duplicate.
- **Soft deletes:** expenses and stops are hidden from reads but retain their audit history.
- **Honest conflict UX:** a stale edit shows a human `409` message in the form (for example "This expense was changed by someone else…"). It does not attempt an automatic merge or a side-by-side diff.

There is **no realtime subscription or polling**. A second browser sees changes after navigation, form submission or refresh. This is the largest deliberate gap from the ideal playbook and is listed in limitations.

---

## Setup

### Prerequisites

- Node.js 22+ and npm
- An Appwrite Cloud project (or self-hosted Appwrite) with TablesDB and Auth
- A server API key with table/row read-write, user read-write, session write and health read scopes

### 1. Install and configure

```sh
npm install
cp .env.example .env
```

Fill in `.env`:

```ini
APPWRITE_ENDPOINT=https://sgp.cloud.appwrite.io/v1
APPWRITE_PROJECT_ID=your-project
APPWRITE_DATABASE_ID=tripsplit
APPWRITE_API_KEY=your-server-key
PUBLIC_APP_NAME=tripzplit
PUBLIC_APP_URL=http://localhost:5173
SESSION_COOKIE_NAME=tripzplit_session
SESSION_SECRET=a-long-random-string
```

`.env` is gitignored. The app refuses to use the live backend in production without a key.

### 2. Create the schema and seed data

```sh
npm run setup:db      # idempotent tables, columns, indexes
npm run verify:db     # verifies all six tables
npm run seed          # optional standalone QA/demo trip
```

### 3. Run

```sh
npm run dev           # http://localhost:5173
```

### Production checklist

- Set `SESSION_SECRET` to a long random value (do not rely on API-key fallback).
- Keep `APPWRITE_API_KEY` server-only; never expose it as a `PUBLIC_` variable.
- Configure Appwrite environment variables in the deployment; do not bundle `.env`.
- Use `.appwriteignore` (included) when deploying with `--code .`.
- Verify after deploy: `/` returns 200 and `/api/health` reports `status: ok`.

### Verify

```sh
npm run check         # svelte-check: 0 errors, 0 warnings
npm test              # 208 tests
npm run lint          # Prettier + ESLint
npm run build         # adapter-node production build
npm run check:data    # every trip's shares/balances are consistent
```

Useful scripts:

| Command              | What it does                                                                                   |
| -------------------- | ---------------------------------------------------------------------------------------------- |
| `npm run setup:db`   | Create/repair Appwrite tables, columns and indexes                                             |
| `npm run verify:db`  | Assert the deployed schema is complete                                                         |
| `npm run seed`       | Create a standalone seeded trip                                                                |
| `npm run check:data` | Recompute all ledgers and assert zero-sum                                                      |
| `npm run test:e2e`   | Playwright config (browser smoke suite is not committed; manual browser verification was used) |

### Appwrite Sites deployment

`appwrite.config.json` defines site `tripzsplit`:

- framework `sveltekit`, adapter `ssr`, runtime `node-22`
- install `npm install`, build `npm run build`, output `./build`
- set `APPWRITE_ENDPOINT`, `APPWRITE_PROJECT_ID`, `APPWRITE_DATABASE_ID`, `APPWRITE_API_KEY` and `SESSION_SECRET` in the site variables

```sh
npx appwrite sites create-deployment \
  --site-id tripzsplit \
  --code . \
  --install-command "npm install" \
  --build-command "npm run build" \
  --output-directory ./build \
  --activate
```

---

## Security notes

- **Server-only credentials.** `src/lib/server/config.ts` is server-only; the Appwrite API key is never imported into a client component. The browser only talks to this origin.
- **Two httpOnly cookies.** The Appwrite session secret and a small HMAC-signed identity cookie (user id, name, email, guest flag, expiry). The signature is checked with `timingSafeEqual`; cookies are `httpOnly`, `sameSite=lax`, and `secure` in production.
- **Roles server-side.** Admin-only actions are checked in services, not just hidden in the UI: trip settings, close/reopen, join-code regeneration, member role changes, stop deletion, and admin override.
- **Last-admin guard.** A trip always keeps one active admin.
- **Join codes.** 8 characters from an unambiguous alphabet, server-generated, rate-limited, regenerable, and rotated when a trip closes.
- **Input validation.** Zod schemas cap lengths, validate dates/currencies/timezones and reject malformed ids. Output is rendered as text, not HTML.
- **Rate limits.** Login `8/5 min` per address+email, signup `6/30 min`, join attempts `12/10 min`, demo `8/10 min`. This is a per-instance fixed-window speed bump, not a distributed security boundary.
- **Headers.** `nosniff`, `DENY` framing, strict referrer policy, same-origin opener policy, restrictive permissions policy, and HSTS in production.
- **Audit trail.** Appwrite row changes are recorded in `activity` with before/after JSON. Historical actor names are intentionally preserved.
- **No RLS.** Appwrite row-level permissions are disabled; the database is accessed only through the server with a privileged key. The BFF enforces membership and roles. This keeps one policy layer, but a leaked server key would expose the database — rotate it immediately if compromised.
- **Secrets hygiene.** `.env` is gitignored; `.env.example` is complete; no keys are committed. `.appwriteignore` excludes `.env*` and local artifacts from Appwrite code deployments.

---

## Design decisions and known limitations

See `docs/decisions.md` for short ADRs. The main honest trade-offs:

- **One base currency per trip.** No FX conversion or per-expense currency. INR gets UPI/QR support; other currencies are formatted, not linked.
- **Date-level leave granularity.** Leaving is inclusive of the whole leave day in the trip timezone. Hour-level eligibility is not modelled.
- **Greedy settlement.** Deterministic and at most `n - 1` payments, but not guaranteed to be the mathematically minimal transfer set.
- **Snapshotted shares, no recalculation action.** This is deliberate: old ledgers stay append-stable. To change history you edit or delete the expense; there is no bulk "recalculate this expense" button.
- **No realtime/poll/reconnect.** There is no WebSocket subscription, 5–10 s poll, tab-focus refetch or offline banner. Refresh to see another device's changes.
- **No Appwrite RLS.** Authorization lives in the BFF service layer, not in database row policies. See security notes.
- **Conflict UX is an alert, not a merge UI.** Stale edits are rejected and explained; there is no inline diff or one-tap reload-and-reapply.
- **No percentage/weighted splits.** Only equal and exact-amount splits.
- **No drag-and-drop reordering.** Stops move with accessible up/down buttons.
- **Lightweight loading UI, no optimistic writes.** Navigation shows a progress bar/skeleton; server mutations still render after confirmation and Save buttons disable while submitting.
- **No PWA/offline queue, maps, receipt photos, PDF export or LLM features.** Print stylesheet, UPI, QR, WhatsApp text and copy are implemented instead.
- **Free-tier behaviour.** Appwrite Cloud may cold-start or pause on a free plan. `/api/health` makes the backend state visible; the demo creates a fresh trip per visitor rather than relying on one shared seed.
- **Demo dates move.** The canonical Rajasthan story is cloned relative to the current date (trip window stays around today) so the demo is always active; the amounts and settlement are unchanged.
- **Guest data expires.** Guest sessions last seven days on that browser; creating an account is the way to keep trips.

---

## Project structure

```text
src/
  lib/
    domain/            # pure money, eligibility, balances, settlement, route, dates, analytics
    server/
      repositories/    # Appwrite + in-memory DataStore contracts
      services/        # auth-aware business logic, CAS, transactions, audit
      session.ts       # signed identity cookie
      rate-limit.ts
      health.ts
    ui/                # Svelte components (forms, charts, avatars, copy, QR, theme)
  routes/
    app/[tripId]/      # overview, route, expenses, members, balances, analysis, activity, settings
    api/health/        # real health probe
    demo/              # one-click seeded demo
    join/[code]/       # logged-out invite flow
scripts/               # setup, verify, seed, integrity check
docs/                  # decisions and screenshots
```

---

## Credits and declarations

- Built for the TripSplit brief with SvelteKit, TypeScript and Appwrite.
- Scaffolded from the SvelteKit minimal template (`npx sv create`); the application code, schema, tests and styles are written for this project.
- Libraries: `node-appwrite`, `zod`, `fractional-indexing`, `qrcode`, `dotenv`.
- Development/QA: `vitest`, `fast-check`, `@playwright/test`, `svelte-check`, ESLint, Prettier.
- No external LLM, map, payment or analytics service is used. The app never moves money; UPI links only open the user's payment app.
