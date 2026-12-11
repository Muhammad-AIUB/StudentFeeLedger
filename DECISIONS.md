# Engineering Decisions

Each section states what the code does, the alternatives that were not taken, and the trade-off. Only behavior present in the code is described; file references point to where it lives. Back to [README.md](README.md).

## 1. PostgreSQL as the system of record

**Decision.** All data lives in PostgreSQL 16, accessed through EF Core with Npgsql.

**Why.** The core operations need transactions, row-level locks, unique and check constraints, and an atomic `UPDATE ... RETURNING`. The concurrency and receipt-number guarantees below depend on these features, and the integration tests run against a real PostgreSQL server to exercise them.

**Alternatives.** A document store or file storage would leave overpayment and receipt uniqueness to application code. SQLite would not give real multi-instance row locking.

**Trade-off.** Behavior is tied to PostgreSQL (`FOR UPDATE`, `ILIKE`, advisory locks, `now()` defaults). Moving to another database means rewriting those parts.

## 2. Admission-time fee snapshots

**Decision.** At admission, per course, the server stores the course name, fee, discount and payable amount in `student_courses`, and the totals on `students` (`total_fee`, `total_discount`, `total_payable`). Fees are read from the `courses` table on the server, never from the request (`StudentsController.Create`).

**Why.** A student agreed to a price at admission. If dues were computed from `courses.current_fee`, editing a fee in Setup would silently change what every existing student owes and rewrite historical reports.

**Alternatives.** Compute dues from current fees (simple, but history changes); keep a versioned fee-history table and reference the version (more flexible, more joins and complexity).

**Trade-off.** Data is duplicated by design. Correcting a mistaken admission has no endpoint; there is no way to re-price an existing student in the current API.

## 3. Immutable payments and reversals

**Decision.** `Payment` is append-only. There is no update or delete endpoint for payments or reversals. A mistake is corrected by inserting a `payment_reversals` row (reason required, at most 500 characters), enforced one-per-payment by a unique index on `payment_id`. Foreign keys use `ON DELETE RESTRICT`. A payment counts toward paid totals only while it has no reversal.

**Why.** A financial ledger needs an audit trail: what was received, when, and what was later cancelled and why. Editing or deleting rows destroys that.

**Alternatives.** An `is_deleted` or `status` column on payments (mutates the original row); negative-amount compensating payments (a second row type to reason about).

**Database enforcement.** The `InitialCreate` migration also adds a `BEFORE UPDATE OR DELETE` trigger (`prevent_modification()`) on `payments`, `payment_reversals` and `student_courses` that raises an exception, so the database itself rejects edits and deletes of these rows (tested by `Payment_rows_stay_append_only_at_the_database`).

**Trade-off and limit.** The triggers are not a privilege boundary: privileges are not revoked, so a database superuser or table owner could still drop or disable the triggers and then change rows. Whether reporting past days stays stable also depends on this: a report computes the status of a payment "as of the end of the report day", so a later reversal does not rewrite an earlier day.

## 4. Serializing concurrent payments

**Decision.** `POST /students/{id}/payments` and `POST /payments/{id}/reversal` both open a transaction and first run `SELECT total_payable FROM students WHERE id = @id FOR UPDATE` (`StudentLedgerLock.LockStudentAsync`). Only after holding the lock do they compute the paid total and the due, check `amount > due`, and insert. The lock is released at commit or rollback.

**Why.** Without the lock, two requests could both read the same due and both succeed, overpaying. Locking the student row serializes all money movements for that student and works across several API instances because the lock lives in the database. Different students do not block each other.

**Alternatives.** `SERIALIZABLE` isolation with retry loops (needs retry handling in every caller); an optimistic version column (retries on conflict); an in-process lock or Redis lock (does not protect against other instances or Redis failure).

**Trade-off.** Requests for the same student queue on a lock; that is acceptable for the expected payment rate. The reversal path also checks "already reversed" after taking the lock, with the unique index on `payment_id` as a backstop.

**Evidence.** The integration tests run concurrent payments, concurrent reversals of one payment, and a payment racing a reversal, including from two API instances sharing one database, and check for no duplicate receipts and a single successful reversal.

## 5. Receipt numbers: unique, per branch, no gaps on failure

**Decision.** A receipt number is `<3-digit branch prefix><7-digit sequence>` (for example `1000000001`). Each branch has one row in `branch_receipt_counters` (`receipt_prefix`, `last_number`). A payment allocates its number with one statement, `UPDATE branch_receipt_counters SET last_number = last_number + 1 WHERE branch_id = @b RETURNING receipt_prefix, last_number`, inside the same transaction as the payment insert (`StudentLedgerLock.AllocateReceiptAsync`).

**Why.**
- *No duplicates:* concurrent allocations for a branch queue on the counter row's lock.
- *No gaps on failure:* if the payment insert or anything later in the transaction fails, the rollback also undoes the increment. The tests force a failure after the increment with a test-only trigger to confirm the counter does not advance.
- *Uniqueness backstop:* a unique index on `(branch_id, receipt_number)`, a unique index on the prefix, and a check constraint that the number matches `^[0-9]{10}$`.
- *Exhaustion:* a check constraint caps `last_number` at 9,999,999; the API maps that violation to `409 Receipt range exhausted`.

**Alternatives.** A PostgreSQL `SEQUENCE` per branch (fast, but sequences are not rolled back, so failed transactions leave gaps); `MAX(receipt)+1` (races without extra locking); GUIDs (not human-friendly receipts).

**Trade-off.** All payments of one branch briefly contend on one counter row, held until commit. Every payment at a branch is serialized on that row, so a very busy branch could become a bottleneck. Only the 3-digit prefix is allocated at branch creation, which limits the system to 900 branches (prefix 100 to 999).

## 6. Branch-specific receipt counters

**Decision.** The counter and the prefix are per branch, not global.

**Why.** Branches do not contend with each other for receipt numbers, and a receipt number shows which branch issued it. Because prefixes are unique, a number cannot be duplicated across branches either.

**Alternatives.** One global counter (a single hot row for the whole organization, and no branch information in the number).

**Trade-off.** Receipt numbers are unique per branch by constraint and globally unique because of the unique prefix, but they are not globally sequential. The prefix is assigned under an advisory lock at branch creation (`pg_advisory_xact_lock`) and a migration backfills prefixes for pre-existing branches in id order.

## 7. Asia/Dhaka calendar-day boundaries in collection reports

**Decision.** Timestamps are stored in UTC. `DhakaDay.RangeUtc(date)` converts a Dhaka calendar date into a half-open UTC range `[start, end)` using the `Asia/Dhaka` time zone (never the server's local zone). The report queries use that range, and the response returns the zone name and the UTC bounds. If the host has no tz database, a fixed `+06:00` offset is used (Bangladesh has not used DST since 2009, per the code comment).

**Why.** The business thinks in Dhaka days. A payment at 23:30 Dhaka time is on a different UTC date than a payment at 00:30 Dhaka time, so grouping by UTC date, or by whatever zone the server or browser runs in, would put payments on the wrong day.

**Alternatives.** Store local Dhaka times (ambiguous and hard to compare); group by `date_trunc` in SQL with `AT TIME ZONE` (works, but the index on the raw timestamp would not be used as directly as a range predicate).

**Trade-off.** The UTC range lets the query use the `(branch_id, received_at)` index. The frontend must also format in Dhaka time (it does, `frontend/src/features/students/format.ts`).

## 8. Reversal entries belong to the original payment's branch

**Decision.** In the daily collection report, a reversal appears on the Dhaka day it was recorded (`reversed_at`) and under the branch of the *original payment*, regardless of which branch's cashier recorded the reversal. The reversal request does not even carry a branch id.

**Why.** The cash was collected at the original branch, so that branch's net collection is what must be corrected. The day is the reversal's own day, so a past report is never rewritten, and the report row also shows the original payment time.

**Alternatives.** Attribute to the reversing branch (that branch never held the cash, so its totals would be wrong); delete the payment from the original day (breaks immutability and past reports).

**Trade-off.** Net collection for a day can be negative or smaller than payments received that day, because the reversal of an earlier day's payment lands on a later day.

## 9. Due report uses the admission branch, with payments from any branch

**Decision.** `GET /branches/{id}/due-report` selects students whose `branch_id` is the report's branch (their admission branch). Paid totals include all non-reversed payments of those students, whichever branch collected them. Students with no payments are included.

**Why.** A due is a property of the student's obligation, which belongs to the branch that admitted them. A student who pays at another branch has still paid. Counting only same-branch payments would overstate dues; counting by collecting branch would make the report unable to say who owes what.

**Alternatives.** Report by collecting branch (that is what the daily collection report already does, and it answers a different question).

**Trade-off.** The two reports use different branch meanings on purpose: collection is by where cash was received, due is by where the student was admitted. The due report is labelled `OutstandingDue` in its response to avoid confusing the two.

## 10. Money as whole Taka integers

**Decision.** Fees, discounts and payments are `int` Taka; payment amounts must be whole numbers (a fractional amount is rejected, not truncated). The discount percent has 2 decimal places (`numeric(5,2)`) and is applied with integer arithmetic in `FeeCalculator`. Check constraints enforce `total_payable = total_fee - total_discount` and per-course `payable = fee - discount`.

**Why.** The currency is handled in whole Taka, so integers avoid floating-point error entirely, and the database re-checks the arithmetic.

**Trade-off.** Paisa are not representable. Report totals use `long` sums to avoid overflow.

## 11. Indexes, constraints, transactions and locking: summary

| Item | Purpose |
| --- | --- |
| `payments (branch_id, received_at)` | Daily collection report range scan |
| `payment_reversals (reversed_at)` | Reversals in a report day |
| unique `payment_reversals (payment_id)` | A payment is reversed at most once |
| unique `payments (branch_id, receipt_number)` | Receipt uniqueness backstop |
| `payments (student_id)` | Student ledger and paid sums |
| unique `branch_receipt_counters (receipt_prefix)` | Prefixes never shared |
| unique `students (student_code)`, indexes on `mobile`, `name`, `branch_id`, `program_id` | Lookup and search |
| unique `student_courses (student_id, course_id)` | A course is taken once per student |
| unique `courses (program_id, name)` and `branches (code)` | No duplicates |
| check constraints | Positive payment amount, 10-digit receipts, non-blank reversal reason, discount 0 to 100, non-negative fees, snapshot arithmetic, counter range |
| FKs with `RESTRICT` | No cascading deletes of financial history |
| Transactions | Admission (student plus courses, then student code `STU-000001` from the id), payment (lock, due check, receipt, insert), reversal, branch and program creation |
| Row lock (`FOR UPDATE` on the student) | Serializes payments and reversals per student |
| Counter row lock (`UPDATE ... RETURNING`) | Atomic receipt allocation |
| Advisory lock `pg_advisory_xact_lock(7001)` | Serializes branch creation (friendly name/code conflict check and prefix allocation) |
| unique `branches (lower(name))` and `branches (code)` | Duplicate names (case-insensitive) and codes rejected by the database itself |

Branch names are unique case-insensitively through the `ix_branches_name_lower` index (migration `AddBranchNameUniqueIndex`). The advisory-locked check in application code produces the readable `409`; the index is the backstop and its violation is mapped to the same `409`. The migration fails, and rolls back, if existing branches already share a name ignoring case. Branch codes are unique case-sensitively at the database, and the application check is case-insensitive.

## 12. Redis caches reference data only

**Decision.** Redis stores two keys: `sfl:ref:branches` (the branch list) and `sfl:ref:programs` (programs with their courses and current fees), each as JSON with a 60 second TTL. Creating a branch deletes the first key; creating a program or changing a course fee deletes the second, after the database transaction has committed. Nothing financial is cached: due, paid, payments, receipts, students and reports are computed from PostgreSQL on every request.

**Why.** These two lists are read on nearly every screen (branch picker, admission form, setup) and change rarely, so they are the safest thing to cache and the part most worth caching. A cached balance or report could be stale right after a payment or reversal, and a cashier could then accept or refuse a payment against a wrong due; that risk is why balances stay out. Redis rather than in-process memory because the API can run as several instances, and a fee change on one instance must show on all of them at once. Admission reads fees from PostgreSQL, not from the cache, so even a stale list cannot change the amount a student is charged (covered by a test).

**Failure behaviour.** Redis is an optimisation, not a dependency. Every Redis call is wrapped; on failure the API logs a warning and reads PostgreSQL. After a failure it skips Redis for 10 seconds so a dead server costs one error, not one timeout per request. The client fails fast while disconnected (`BacklogPolicy.FailFast`, 1 second command timeout). An invalidation that is lost leaves a stale entry for at most the 60 second TTL.

**Alternatives.** Cache the due report or student list with short TTLs and invalidate on writes (rejected: stale money figures and many invalidation paths); in-process `IMemoryCache` (rejected: not shared between instances); no cache at all (simpler, but leaves the Redis requirement unused).

**Trade-off.** For up to 60 seconds after a lost invalidation, or in the small window where a read races a write, a list can show an old fee or branch list. This affects display only. There is no cache stampede protection; for two small lists on a single database this is not worth the complexity.

## 13. Same-origin `/api` by default, CORS for direct calls

**Decision.** The default frontend setup calls a same-origin `/api` path: Vite forwards it in development and a reverse proxy forwards it in production (see the README). The backend also has a small CORS policy (`Cors__AllowedOrigins`, default the Vite dev origins) so `VITE_API_BASE_URL` can be an absolute backend URL, as the brief requires the URL to be configurable.

**Why.** Same-origin avoids cross-origin configuration and keeps one public origin; the CORS policy covers deployments that cannot proxy. Tests cover an allowed preflight and an unlisted origin.

**Trade-off.** Production still needs either a reverse proxy or a correctly set `Cors__AllowedOrigins`; a plain static host with the default `/api` path returns 404. There is no authentication, so access control would have to come from the deployment.

## 14. Assumptions where the brief was silent

- **Who may reverse / receive money:** anyone using the UI; there is no login, as specified. The cashier's selected branch is sent with each payment and is the branch the payment (and its receipt number) belongs to.
- **Due report scope:** by admission branch (see §9), because the brief asks for the total due of students admitted at a branch.
- **`receivedAt`:** optional; defaults to now. Past values are accepted (late entry of a paper receipt), future values are rejected.
- **Backdated `receivedAt` and past reports:** a past `receivedAt` is accepted without a limit, and the payment is counted on the Dhaka day of that timestamp. Entering a payment late therefore adds a row to that earlier day's collection report and changes its totals. This follows the brief ("collection counts on `receivedAt`") and is intentional for late paper receipts. Reversals are the opposite: they only ever land on their own, later day, so a reversal never rewrites a past report. A production system would cap how far back a payment can be dated, or close days after reconciliation.
- **Mobile number format:** the brief gives no format. The UI and the API apply the same rule (7 to 15 digits, optional leading `+`; spaces and dashes are removed by the UI before sending), so a number the form accepts is never rejected by the server. It is not restricted to Bangladeshi numbers because the brief does not say students are Bangladeshi, at the cost of not catching typos in a local `01XXXXXXXXX` number.
- **Student list size:** `GET /students` returns every matching student with no paging, which is fine for the expected volume. Production would paginate (server-side limit and offset or keyset) and move the search to the server for large lists.
- **Reversal data:** a reason is required (at most 500 characters); a reversal has no branch of its own and belongs to the original payment's branch (§8).
- **Discount:** applied to the course total at admission and split across courses by largest remainder (§2, README), so per-course figures always add up to the total.
- **Course fee edits:** no fee history is kept; only the current fee changes, and admitted students keep their snapshot.

## 15. What would change in production

- **Authentication and authorization.** Cashier and admin roles, with the branch taken from the signed-in user rather than a client-side selector, and audit of who recorded each payment and reversal.
- **Privilege-level immutability.** The app role would have no `UPDATE`/`DELETE` rights on financial tables (today only triggers block edits, and a table owner could disable them).
- **Receipt contention.** If one branch becomes very busy, the per-branch counter row serialises its payments; options are pre-allocated receipt blocks per cashier or counter, at the cost of gaps that auditors would need to understand.
- **Redis.** Cache invalidation is delete-on-write plus a 60 second TTL; a read that loads from PostgreSQL just before a write commits can re-fill a stale entry until the TTL ends. Fixing that needs versioned keys or a short lock. Balances stay uncached (§12).
- **Operations.** TLS, structured logging and metrics, backups, migrations as a deploy step, API process supervision, rate limiting.
- **Branch limits.** The 3-digit prefix allows 900 branches; a wider prefix would need a documented receipt format change.
- **Frontend.** Automated UI tests and fee-correction/re-pricing workflows with their own audit trail.
