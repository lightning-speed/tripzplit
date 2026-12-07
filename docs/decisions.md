# Architecture decisions

Short records for the choices that shape the app. Each entry is context → decision → trade-off.

## 1. Integer minor units for all money

**Context.** Floating-point rupees produce rounding drift and make ledgers impossible to reconcile exactly.

**Decision.** Store safe integers in the currency's minor unit (paise for INR). Parse user input from strings with an exponent table and format for display only. Every split, balance and transfer is integer arithmetic.

**Trade-off.** Amounts must stay within `Number.MAX_SAFE_INTEGER`; the demo and validation cap them well below that. No fractional paise.

## 2. Snapshot shares at save time

**Context.** Recomputing "who was eligible" on every read means editing a join date silently rewrites old expenses.

**Decision.** Resolve participants when the expense is saved and persist a `shares[]` array with member ids, amounts and admin-override flags. Later membership changes affect only future expenses.

**Trade-off.** There is no bulk recalculation action. Correcting history requires editing or deleting the expense explicitly, which is the point: the ledger is append-stable.

## 3. Eligibility on inclusive calendar days in the trip timezone

**Context.** Late joiners and early leavers need predictable, timezone-safe rules.

**Decision.** Convert `joinedAt`/`leftAt` instants to date keys in the trip's IANA timezone. A member is eligible when `joinedDate <= expenseDate <= leftDate`. A leave date is stored as the last instant of that day in the trip timezone.

**Trade-off.** Granularity is one day, not one hour. Two people in different timezones still see the trip's local day.

## 4. Deterministic greedy settlement

**Context.** Groups need a short, reproducible payment plan; an optimal solver adds complexity and can still produce surprising plans.

**Decision.** Compute net balances, then repeatedly match the largest debtor with the largest creditor, breaking ties by member id. Validate that the transfers clear every balance and that there are at most `n - 1` payments.

**Trade-off.** Greedy is not guaranteed to find the mathematically minimal number of transfers. It is deterministic, explainable and never worse than `n - 1`.

## 5. Fractional route positions

**Context.** Rewriting every stop position on each insert makes concurrent route edits clobber each other.

**Decision.** Use fractional-indexing keys between neighbours and order by `(position, id)`. Move up/down swaps keys with the neighbour; an id tie-break keeps legacy collisions deterministic.

**Trade-off.** No drag-and-drop UI; accessible up/down buttons are the interaction. Extreme repeated inserts can exhaust a gap, so moves are bounded and tested.

## 6. SvelteKit BFF with a server-only Appwrite key

**Context.** Calling Appwrite directly from the browser would require row-level permissions and spread authorization across two places.

**Decision.** The browser talks only to SvelteKit. Server load functions, form actions and endpoints use `node-appwrite` with a privileged key, re-check membership/roles, validate input, then write through a `DataStore` interface. The same interface has an in-memory implementation for tests.

**Trade-off.** All reads and writes pay one server hop. In exchange there is one authorization layer and no client database SDK. Appwrite RLS is disabled, so the server key must stay secret.

## 7. CAS versions plus transactions

**Context.** Mobile double-taps, retries and two editors can race.

**Decision.** Every mutable row carries a `version`. Updates are compare-and-swap (`updateRows` with a version predicate outside transactions, version re-read inside transactions). Multi-row writes run in an Appwrite transaction, and every trip mutation bumps `trips.revision` so a concurrent close cannot half-apply. Commit conflicts retry with jittered backoff; stale user edits return a clear `409`.

**Trade-off.** Users occasionally see "someone else changed this first" instead of a silent merge. Idempotency keys make retried creates safe.

## 8. Closed trips are immutable snapshots, and the join code rotates

**Context.** Settlement must not drift after the trip is declared done, and an old invite must not let someone join a closed ledger.

**Decision.** Closing computes and stores an immutable settlement snapshot, marks the trip closed, and rotates the join code in the same transaction. Services reject writes to closed trips; the UI renders the snapshot. Reopening clears the snapshot and allows edits.

**Trade-off.** A closed trip cannot be corrected in place; it must be reopened first. This is deliberate and auditable.

## 9. Global profile names propagate, trip nicknames win

**Context.** People change their display name in settings, but a trip may also have a local nickname for them.

**Decision.** `updateProfile()` updates the profile and every membership that still carries the previous global name in one transaction. Memberships with a different (trip-local) name are left alone. Settlement and member lists read the membership's `displayName`; audit entries keep their historical `actorName`.

**Trade-off.** A trip nickname intentionally survives a global rename. That is the visible meaning of a trip-local override.
