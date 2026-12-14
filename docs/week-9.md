# Week 9 — Sorting and performance

> ✅ Done.

## Goal
Let users sort the listings, keep pagination stable while sorting, then make the slow queries fast (Option 1: Sorting).

| # | Requirement | In plain English |
|---|---|---|
| 1 | Real column names | Find which database columns hold price, date listed, sqft and beds |
| 2 | `sortBy` / `sortOrder` on `GET /api/properties` | The API can return homes in a chosen order; bad values → 400 |
| 3 | Backend tests | Supertest checks every sort rule automatically |
| 4 | "Sort by" dropdown | Newest, Price low→high, Price high→low, Largest sqft, Most beds |
| 5 | Frontend tests | Jest + React Testing Library check the dropdown and page rules |
| 6–10 | Part B | EXPLAIN, indexes, slow-request logging, Error Boundary, console warnings |

## Plan
| Step | What | Status |
|---|---|---|
| 0 | `main` updated, branch `week-9` | ✅ |
| 1 | Real column names | ✅ |
| 2 | Backend sorting + whitelist + tie-breaker | ✅ |
| 3 | Backend tests (14 → 21) | ✅ (stable after Step 7: 5/5 runs) |
| 4 | Frontend "Sort by" dropdown | ✅ |
| 5 | Frontend tests (230 → 240) | ✅ |
| 6 | EXPLAIN / EXPLAIN ANALYZE | ✅ |
| 7 | Composite indexes + before/after timings | ✅ 7 slow combinations (1–2 s) → all under 20 ms |
| 8 | Request logger: ms + slow requests (> 500 ms) | ✅ + CLOSED requests; +4 tests (25); flaky test found and fixed |
| 9 | React Error Boundary | ✅ +4 tests (244); 3 Chrome checks |
| 10 | Fix console warnings | ✅ 3 found (2 backend, 1 frontend), 0 left |
| 11 | Final check | ✅ all items; found + fixed a 614 ms count query |
| 12 | Notes, README, commit, pull request | ✅ |
| 13 | Quiz | ⏳ |

### Words to know
| Word | Meaning |
|---|---|
| **ORDER BY** | The part of SQL that decides the order of the rows |
| **ASC / DESC** | Ascending (low → high) / descending (high → low) |
| **Tie-breaker** | A second sort rule for rows with the same value (we use `id`) |
| **Whitelist** | A fixed list of allowed values written in our code; anything else is refused |
| **SQL injection** | An attack where user text ends up running as part of our SQL command |
| **Controlled component** | A form input that shows the value its parent gives it (the parent is in charge) |
| **Dependency list** | The `[...]` at the end of `useEffect`: "run again when any of these change" |

---

## Step 0 — Fresh start
`git checkout main`, `git pull` ("Already up to date", pull request #11 was already in), `git checkout -b week-9`.

## Step 1 — Finding the real column names (read-only)
Checked with the backend's own connection (`backend/db.js`), so the database password is never printed.
The Docker shortcut (`docker exec … $MYSQL_ROOT_PASSWORD`) was refused: the container's stored password doesn't match.

| What | Column | Type | NULLs | Zeros | Min → Max |
|---|---|---|---|---|---|
| Price | `L_SystemPrice` | int | 0 | 0 | $100 → $400,000,000 |
| Square footage | `LM_Int2_3` | int | 92 | 112 | 0 → 236,022 |
| Beds | `L_Keyword2` | int | 104 | 353 | 0 → 52 |
| Date listed | `ListingContractDate` | date | 0 | 0 | 2010-10-09 → 2026-09-18 |

(55,212 rows.)

**Why `ListingContractDate`?** Three candidates: `ListingContractDate` (0 NULLs, the day the seller signed with the
agent), `OnMarketDate` (4 NULLs; differs for 20,809 homes = 38%), `OriginalEntryTimestamp` (1 NULL; when it was
typed into the MLS). The contract date has no gaps and matches "date listed" best.

**Tie-breaker:** `id` is the primary key: 55,212 rows, 55,212 different values, no NULLs.

**NULLs in sorting:** MySQL puts NULL first in ASC and last in DESC, so homes with unknown sqft/beds go to the
end of "Largest sqft" / "Most beds".

**Odd data:** $100 and $400M prices, 236,022 sqft, 52 beds — probably entry errors; they show at the ends of sorted lists.

## Step 2 — Backend sorting (`backend/routes/properties.js`)
**Before:** the search query had **no `ORDER BY` at all**, so MySQL returned rows in whatever order suited it.

**New:** `?sortBy=<column>&sortOrder=asc|desc`
| Setting | Allowed | Default | Anything else |
|---|---|---|---|
| `sortBy` | `L_SystemPrice`, `ListingContractDate`, `LM_Int2_3`, `L_Keyword2` | `ListingContractDate` (newest) | 400 |
| `sortOrder` | `asc`, `desc` (any capitals) | `desc` | 400 |

SQL: `ORDER BY <column> <ASC|DESC>, id ASC LIMIT ? OFFSET ?`

### Why `ORDER BY` can't use `?`
A `?` always becomes a **value** in quotes. `ORDER BY ?` with `L_SystemPrice` turns into `ORDER BY 'L_SystemPrice'`:
the same piece of text for every row, so nothing is sorted. No error — just the wrong order.
Experiment on the real data (both asked for highest price first):
| Query | First 5 prices |
|---|---|
| `ORDER BY L_SystemPrice DESC` | $400M, $135M, $135M, $125M, $112M ✅ |
| `ORDER BY ? DESC` with `'L_SystemPrice'` | $100, $795, $1,345, $2,000, $2,500 ❌ (`DESC` ignored; just the order MySQL read them in) |

So the column name has to be written into the SQL text.

### Why the whitelist keeps it safe
Writing user text into SQL allows **SQL injection** (e.g. `sortBy=(SELECT SLEEP(10))`). The whitelist is a
**bouncer with a guest list**: only the 4 names we wrote get in; anything else → 400 before any SQL is built.
`L_City` is a real column but is still refused: the list is about what we allow, not what exists.

### Why the `id` tie-breaker
Many homes share a value (e.g. two at $135,000,000). Each page is a separate request; without a fixed second rule,
tied homes can come back in a different order each time, so pages repeat or skip homes.

**Tested (with `fetch`):** all 5 sorts correct; Irvine + 3 beds + price asc on page 2 still in order (548 matches);
`sortBy=price`, `sortBy=L_City`, `sortBy=(SELECT SLEEP(10))` → 400 in 1 ms (never reached the database);
`sortOrder=up`, `sortOrder=asc;DROP` → 400; 15 pages (300 homes) of Irvine by beds → 300 unique.

## Step 3 — Backend tests (`backend/__tests__/properties.test.js`, +7 → 21)
Price asc, price desc, newest (and that it's the default), invalid `sortBy` → 400 (incl. injection), invalid
`sortOrder` → 400, sort + filters + pagination across a page break, tie-breaker (5 pages, no repeats).

**Proof (code broken on purpose, then restored):**
| Break | Failed |
|---|---|
| Ignore `sortOrder` (always ASC) | 2 (price desc, newest) |
| Remove the whitelist check | 1 (whitelist / injection test) |
| Remove `, id` tie-breaker | 1 — **expected 100 unique homes, got 67** (33 repeated, 33 skipped) |

**Flaky first run:** the very first run had 7 failures; I didn't save the output, so the cause isn't confirmed.
The next runs all passed. Suspect: sorting by **date** takes ~2.1–2.5 s (no index) vs ~0.02 s for price (indexed),
and the "newest" test makes two such requests — close to Jest's 5-second limit. To re-check after Step 7.

## Step 4 — "Sort by" dropdown
| File | What |
|---|---|
| `frontend/src/utils/sort.js` (new) | `SORT_OPTIONS`, `DEFAULT_SORT = 'newest'`, `getSortParams(value)` |
| `frontend/src/components/SortDropdown.jsx` + `.css` (new) | `<label>Sort by <select>` — a controlled component |
| `frontend/src/pages/ListingsPage.jsx` | `sort` state, sent with every request, in the `useEffect` list |

| Option | `sortBy` | `sortOrder` |
|---|---|---|
| Newest (default) | `ListingContractDate` | desc |
| Price: low → high | `L_SystemPrice` | asc |
| Price: high → low | `L_SystemPrice` | desc |
| Largest sqft | `LM_Int2_3` | desc |
| Most beds | `L_Keyword2` | desc |

- Each option has a short `value` (`'price-asc'`) because one choice needs **two** settings, and both price options
  use the same column. (Like a menu number: "number 3" tells the kitchen everything.)
- `changeSort` → page 1, filters kept. `goToPage` doesn't touch `sort`, so the sort is kept.
- `startSearch` (Search and Clear) → `setSort(DEFAULT_SORT)`. The dropdown shows Newest again because it's
  **controlled** (the page holds the value; one source of truth).
- 8 old listings-page tests checked the exact request, so they now include `...NEWEST` (the default sort).

**In Chrome:** Price high→low → first card $400,000,000 ✅; page 2 keeps the sort ✅; changing the sort on page 2 →
page 1, Most beds → 52 first ✅; Search and Clear reset to Newest ✅.

## Step 5 — Frontend tests (+10 → 240)
- `utils/sort.test.js` (3): each option's column/direction, unknown → Newest, defaults and unique values
- `components/SortDropdown.test.jsx` (2): label + 5 options in order + chosen value; `onChange` gets the value
- `pages/ListingsPage.test.jsx` (5): starts on Newest and changing fetches the new sort; sort → page 1 in **one**
  request; page change keeps the sort; sort keeps the filters; Search and Clear reset to Newest

**Proof:**
| Break | Failed |
|---|---|
| Sort change doesn't go back to page 1 | 1 |
| Search/Clear don't reset the sort | 1 |
| Sort not sent to the API | 13 (incl. the 8 old tests) |
| `sort` missing from the `useEffect` list | 4 — the dropdown changes but no new request is sent |

## Step 6 — EXPLAIN and EXPLAIN ANALYZE (read-only)
`EXPLAIN <query>` shows MySQL's **plan** (like a driver's route before leaving).
`EXPLAIN ANALYZE <query>` really runs it and shows the **real time** of each step. Read it from the bottom up.

| Query | Real time | How rows were found |
|---|---|---|
| Q1 — Irvine + $500k–$2M + 3+ beds + 2+ baths, Newest | 15 ms | `idx_city_lower` → 723 homes → 335 pass the filters → sort 335 |
| Q2 — no filters, Newest (the home page) | **2,757 ms** | **full table scan**: all 55,212 homes → sort → keep 20 |

The "most complex" query was fast; the simplest one, the page every visitor sees first, was slow.

### The EXPLAIN columns
| Column | Meaning | Q1 | Q2 |
|---|---|---|---|
| `id` | Which part of the query | 1 | 1 |
| `select_type` | Kind of query (`SIMPLE` = no sub-queries) | SIMPLE | SIMPLE |
| `table` | Table read | rets_property | rets_property |
| `partitions` | Which partitions (separate chunks of the table) were read; NULL = the table isn't split into partitions | NULL | NULL |
| **`type`** | How rows are found | `ref` = index jump (good) | `ALL` = read every row (worst) |
| `possible_keys` | Indexes that could help | price, beds, baths, city_lower | none |
| **`key`** | Index actually used | `idx_city_lower` | none |
| `key_len` | Bytes of the index used | 203 | — |
| `ref` | What the index is compared with | const ('irvine') | — |
| **`rows`** | Estimated rows to look at | 723 | 36,016 (really 55,212) |
| `filtered` | Estimated % passing the other filters | 12.5% | 100% |
| **`Extra`** | Notes | Using where; Using filesort | Using filesort |

- **Using where:** rows found by the index were checked against the other filters.
- **Using filesort:** MySQL sorted the rows itself because no index already had them in that order
  ("file" is misleading — usually in memory). Cheap for 335 rows; the real cost in Q2 was *reading* 55,212 rows.
- **Q2's time:** table scan 0.5 → 2,739 ms, sort ~0.02 s. Nearly all the time was reading 126-column rows, keeping 20.
- **Estimate vs reality:** `rows` said 36,016, the scan read 55,212 → table statistics are out of date (`ANALYZE TABLE` refreshes them).
- **Duplicate indexes:** `idx_L_City` = `idx_city` (L_City), `idx_L_Zip` = `idx_zip` (L_Zip). Wasted space; not fixed.

## Step 7 — Indexes (`backend/sql/indexes.sql`, `backend/routes/properties.js`)
**Measured first** (20 combinations, median of 3): city filters were already fast (3–17 ms); without a city,
7 of 10 took 1–2 s. Surprise: **Price ↑ 0.1 ms but Price ↓ 1,680 ms**, although `idx_price` exists.

**Why:** every index secretly ends with `id`, so `idx_price` is ordered (price ↑, id ↑). Read backwards = (price ↓, id ↓).
`ORDER BY price DESC, id ASC` matched neither direction → full scan + filesort.

**Part 1 — tie-breaker follows the sort:** `ORDER BY <col> <dir>, id <dir>`. Still stable (`id` is unique);
now `idx_price` and `idx_beds` work both ways. Price ↓ and Beds ↓: 1.6–1.7 s → 0.1 ms, no new index.

**Part 2 — 2 composite indexes** (sort column + tie-breaker; a composite index = sorted by the 1st column, then the 2nd):
- `idx_sort_newest (ListingContractDate, id)` — Newest, the home page default
- `idx_sort_sqft (LM_Int2_3, id)` — Largest sqft

**Not added:** separate DESC indexes per column (4 indexes instead of 2 for the same result).
⚠️ **Correction (found in Step 8):** I first said city + sort composites weren't needed because "city queries are
already 3–17 ms". That benchmark was incomplete: its Irvine row also had a price range, and it never tested
city + Price ↑ alone with a small page. That case took ~5 s — see Step 8b. A third index was added there.

**`IF NOT EXISTS` fixed:** MySQL 8 has no `CREATE INDEX IF NOT EXISTS` (MariaDB does). Each index now:
1. `@missing` := 1 if `information_schema.STATISTICS` has no index with that name
2. `@sql` := the `CREATE INDEX` if missing, else a harmless "already exists" message
3. `PREPARE` / `EXECUTE` / `DEALLOCATE` runs the command stored in `@sql`
(Like a hotel receptionist checking the booking list before giving out a room.)
Run 1: created the 2 new indexes (1.8 s). Run 2: "already exists" × 9, nothing created (16 ms).

### Before / after (median of 3, real query time)
| Filter | Sort | Before | After Part 1 | After Part 1 + 2 | Index now |
|---|---|---|---|---|---|
| none (home page) | Newest | 2,027 ms | 2,086 ms | **0.1 ms** | idx_sort_newest |
| none | Price ↑ | 0.1 ms | 0.1 ms | 0.1 ms | idx_price |
| none | Price ↓ | 1,680 ms | 0.1 ms | **0.1 ms** | idx_price |
| none | Sqft ↓ | 1,961 ms | 1,794 ms | **0.2 ms** | idx_sort_sqft |
| none | Beds ↓ | 1,595 ms | 0.1 ms | **0.1 ms** | idx_beds |
| Los Angeles | Newest | 16.7 ms | 157 ms | **1.2 ms** | idx_sort_newest |
| Los Angeles | Sqft ↓ | 16.5 ms | 150 ms | **0.4 ms** | idx_sort_sqft |
| Irvine + all filters | any | 3.0–3.2 ms | 3.3–3.8 ms | 3.1–3.7 ms | idx_city_lower + small filesort |
| 3+ beds, $500k–$1M | Newest | 1,091 ms | 1,069 ms | **0.2 ms** | idx_sort_newest |
| 3+ beds, $500k–$1M | Price ↓ | 1,002 ms | 0.1 ms | **0.1 ms** | idx_price |
| 3+ beds, $500k–$1M | Sqft ↓ | 964 ms | 1,022 ms | **18.6 ms** | idx_sort_sqft |
| 3+ beds, $500k–$1M | Beds ↓ | 1,012 ms | 1.1 ms | **1.0 ms** | idx_beds |

| 3+ beds, $500k–$1M | **COUNT(*)** (every search runs it) | 491–621 ms | — | **5.6 ms** (Step 11) | idx_price_beds_baths (covering) |

Through the API: home page **2.45 s → 0.037 s**; Largest sqft ~2 s → 0.012 s.
(The Los Angeles jump after Part 1 was gone after Part 2; likely measurement noise, not confirmed.)

**Flaky test re-check:** backend suite ~7.6–8.8 s per run → **2.1–3.9 s**, **5 of 5 runs passed**.

## Step 8 — Request logger (`backend/middleware/requestLogger.js`, `backend/app.js`)
**Checked first** (10 requests to a test copy of the app): every finished request was logged with method, URL,
status and ms ✅ — but **9 requests sent → 8 lines**: a request the client cancelled was never logged ❌, and
slow requests had no marker ❌.

**Why the cancelled one disappeared:** the logger used `res.on('finish')` = "the answer was fully sent". A user who
closes the tab during a slow query never gets a finished answer, so nothing was written — exactly the requests you'd
most want to see. (Like a shop that only writes in its logbook when a customer pays.)

**Change:** the logger moved to its own file (middleware = a function every request passes through, like a security desk).
- `res.on('close')` fires for **every** request; `res.writableFinished` tells finished (status code) from cancelled (`CLOSED`).
- `SLOW_REQUEST_MS = 500`: a request **over** 500 ms ends with `⚠️ SLOW (over 500ms)`.

```
[2026-12-02T03:49:09.107Z] GET /api/properties?limit=1 200 - 15ms
[2026-12-02T03:49:09.130Z] GET /api/properties?limit=100&city=Los%20Angeles CLOSED - 6ms
[2026-12-02T03:49:09.136Z] GET /slow 200 - 604ms ⚠️ SLOW (over 500ms)
```
After: **10 requests → 10 lines** (the `/slow` route was a pretend 600 ms route in the test script only).

**Tests (`backend/__tests__/requestLogger.test.js`, +4 → 25):** a pretend request/response (`EventEmitter`) and a
pretend clock (`jest.spyOn(Date, 'now')`), so no database and no real waiting: normal line without SLOW; 600 ms → SLOW;
exactly 500 ms → not slow; client left → CLOSED.
| Break | Failed |
|---|---|
| Back to `'finish'` | 4 (nothing logged) |
| `>=` instead of `>` | 1 (exactly 500 ms) |
| No SLOW marker | 1 (600 ms) |

## Step 8b — The flaky backend test: found and fixed
**Evidence (output saved this time):** `sort + filters + pagination together … thrown: "Exceeded timeout of 5000 ms"`.
Not a wrong answer — the test ran out of time. It asks for **Irvine + 3+ beds, Price ↑, 10 per page**.

**EXPLAIN ANALYZE:** page 1 → `Index scan using idx_price … rows=34886`, **5,257 ms**; page 2 → `idx_city_lower`, 75 ms.
MySQL walked *all* homes cheapest-first, hoping to find 10 Irvine 3+ bed homes after ~498 rows. But the cheapest
one is $735,000 and **24,570 homes** are cheaper. Flaky because sometimes those rows were already in memory.
(Like looking for the 10 cheapest restaurants in an expensive neighbourhood by walking the whole city's list from cheapest up.)

**Real users (20 per page) were luckier:** Irvine 5 ms, but Los Angeles Price ↑ already used the risky walk (290 ms).

| Fix tried | Result |
|---|---|
| `ANALYZE TABLE` (refresh MySQL's estimates) | estimate 36,016 → 39,184 (real 55,212); still **4,949 ms** |
| New index `idx_city_lower_price ((LOWER(TRIM(L_City))), L_SystemPrice, id)` alone | MySQL **ignored** it; still 1,774–4,639 ms |
| Turn `prefer_ordering_index` off for every query | this query fine, but LA → ~200 ms and "3+ beds + Newest" → **1,866 ms**: rejected |
| **New index + targeted hint** (only city + price sort) | **0.061 s** through the API; 134 rows read in 2 ms |

**Cause:** MySQL 8's `prefer_ordering_index` (on by default): with a small `LIMIT`, prefer an index that's already in
the right order. Usually smart (it's why Step 7's indexes work) — here it backfired.

**Fix (`routes/properties.js`):** `/*+ INDEX(rets_property idx_city_lower_price) */`, added only when there's a city
filter **and** a price sort. A **hint is advice**: tested with a missing index name → the query still works.
`FORCE INDEX` with a missing index → `ERROR: Key … doesn't exist` (a 500 for users).

**After:** backend tests **10 of 10 runs passed**, 0.43–0.90 s per run (started the week at ~8 s).

## Step 9 — React Error Boundary (`frontend/src/components/ErrorBoundary.jsx` + `.css`, `App.jsx`)
**The problem (temporary demo):** a heading + one component that throws `Boom: bad data`, no boundary →
what's left on the page: `""`. One crash blanks the whole page (a white screen in the browser).

**The safety net** (like a circuit breaker: one appliance shorts out, the house doesn't burn down):
- Must be a **class** component: React only lets classes catch errors while drawing (there's no hook for it).
- `static getDerivedStateFromError(error)` → React calls it on a crash; we save `{ error }` so `render()` shows the friendly screen.
- `componentDidCatch(error, info)` → writes `Page crashed: …` + which component broke to the console (for developers).
- `render()`: error → "Something went wrong" (`role="alert"`) with **Try again** (clears the error, draws again) and
  **Back to listings** (a plain `<a href="/">` that reloads the app — works even if the router broke); no error → the page.
- In `App.jsx`: `<ErrorBoundary key={location.pathname}>` around `<Routes>`. A new address = a new key = a **fresh**
  boundary, so the browser's Back button clears the friendly screen.

**Tests (`components/ErrorBoundary.test.jsx`, +4 → 244):** no crash → page shows; crash → friendly screen + details
logged; Try again works once the problem is gone; in the real App, a crashing detail page (mocked to throw on purpose)
shows the friendly screen and going to `/` clears it.
| Break | Failed |
|---|---|
| `getDerivedStateFromError` doesn't save the error | 3 |
| Try again doesn't clear the error | 1 |
| No `key` on the boundary | 1 — the pink box stuck on the listings page |

**In Chrome** (with a temporary `?crash` trigger in `PropertyDetailPage`, removed afterwards and checked with `git diff`):
`/property/1118381441?crash` → pink "Something went wrong" ✅; console shows `Page crashed: Error: Test crash…` ✅;
Back to listings → normal listings page ✅.

## Step 10 — Console warnings (`backend/app.js`, `backend/db.js`, `frontend/src/pages/PropertyDetailPage.test.jsx`)
**Discovery:** a normal `npx jest` printed only the 6-line summary — it looked clean. But Jest **hides console output
when it runs several test files at once**; `--verbose` shows it. (With one file, verbose is on automatically — that's
why we'd seen the dotenv box before.)

| # | Where | Message | Cause | Fix |
|---|---|---|---|---|
| 1–2 | Backend tests | `◇ injected env (6) from .env`, `◇ injected env (0) from .env` | dotenv 18 announces every load; `.env` is loaded in `app.js` **and** `db.js` (the 2nd finds nothing new → 0). Only a count, never the values | `require('dotenv').config({ quiet: true })` in both (db.js is also used alone by tests and scripts, so it keeps its own load) |
| 3 | Frontend tests | `An update to MemoryRouter inside a test was not wrapped in act(...)` | `PropertyDetailPage.test.jsx` line 103 used the raw `.click()` | `fireEvent.click(...)` — it wraps the click in `act()` |

**`act()`:** React's "wait until every screen update from this action is finished before checking". `fireEvent` does
it for you; a raw `.click()` doesn't, so the test could check too early. (Like asking "is the cake done?" while the oven's still on.)

**Browser console** (listings reload, detail page, map, lightbox + Escape): only Vite's `[vite] connected` messages
(development only) — nothing yellow or red.

**After (with `--verbose`):** backend 25/25, **0** console messages; frontend 244/244, **0** console messages.
`/api/health` → connected, and `db.js` alone still loads `.env` (55,212 rows).

## Step 11 — Final check
Everything re-checked from scratch on the final code: tests (JSON report, so every test is listed by name), every rule
through the real API, the speed of the whole request, `indexes.sql`, and 8 Chrome checks.

### Part A — sorting
| # | Item | | Evidence |
|---|---|---|---|
| 1 | Real column names + samples + NULL counts | ✅ | `L_SystemPrice` (0 NULLs), `ListingContractDate` (0), `LM_Int2_3` (92), `L_Keyword2` (104); tie-breaker `id` |
| 2 | Whitelist, asc/desc, anything else → 400 | ✅ | 5 sorts in order; `price`, `L_City`, `(SELECT SLEEP(10))`, `up`, `asc;DROP` → 400 in 0–1 ms |
| 2 | `id` tie-breaker | ✅ | 5 pages of Irvine by beds: 100 read, 100 unique |
| 3 | Backend tests | ✅ | 7 sorting tests; 25/25 × 3 runs |
| 4 | Dropdown rules | ✅ | Chrome: Newest default (55,212); Price ↓ page 2 keeps the sort; Largest sqft → page 1 (236,022 first); Search Irvine → 723 + Newest; Clear → 55,212 + Newest |
| 5 | Frontend tests | ✅ | 14 Week 9 tests; 244/244 |

### Part B — performance
| # | Item | | Evidence |
|---|---|---|---|
| 6 | EXPLAIN / EXPLAIN ANALYZE | ✅ | Step 6 |
| 7 | Indexes, `IF NOT EXISTS` fixed, before/after | ✅ | 4 new indexes; `indexes.sql` run twice → "already exists" × 11 |
| 8 | Logger (ms, SLOW, CLOSED) | ✅ | 4 tests (Step 8) |
| 9 | Error Boundary | ✅ | 4 tests, 3 Chrome checks (Step 9) |
| 10 | Console warnings | ✅ | `--verbose`: 0 and 0; Chrome console: no red/yellow after detail → Back |

### Weeks 5–8 still work
Filters (API: Irvine 92618 $500k–2M 3bd 2ba → 143; Chrome: Irvine → 723) ✅ · pagination (offset 40) ✅ ·
detail + photos + map (1118422731) ✅ · open house remarks (1118381441) ✅ · Back link ✅ · 400/404 codes (5 checks) ✅

### Found and fixed: a 614 ms filter search
Through the API, `beds=3&minPrice=500000&maxPrice=1000000` took **614 ms** (over our 500 ms line). The data query was
0.2 ms — the **count** query (`SELECT COUNT(*)`, run on every search for "Showing … of N") took 491–621 ms:
```
Index range scan using idx_price over (500000 <= L_SystemPrice <= 1000000)  rows=22837
Filter: (L_Keyword2 >= 3)                                                  rows=16176
```
`idx_price` only holds price, so MySQL fetched **22,837 full rows** just to check beds.
(Like a catalogue that only lists prices: to count books with 3+ chapters you open every book.)
My Step 7 benchmark timed only the data query — the lesson: measure the **whole request**.

**Fix:** `idx_price_beds_baths (L_SystemPrice, L_Keyword2, LM_Dec_3)` — a **covering index**: it holds every column
the count needs, so no rows are fetched.
| Count | Before | After |
|---|---|---|
| 3+ beds, $500k–$1M | 491–621 ms | **5.6 ms** |
| 2+ baths, $500k–$1M | — | 7.2 ms |
| 3+ beds, 2+ baths, $500k–$1M | — | 8.8 ms |
| 3+ beds, min $300k | — | 11.3 ms |
The data-query benchmark was unchanged (the new index didn't take over any plan). Through the API, 9 common
searches now take **5–15 ms**; the 614 ms one → **8 ms**.

## Problems we hit
| Problem | Cause | Fix |
|---|---|---|
| Docker MySQL login refused | Container's stored password doesn't match | Used `backend/db.js` (reads `.env`, never prints it) |
| Search had no `ORDER BY` | Never added in Weeks 3–8 | Default sort + `id` tie-breaker |
| `ORDER BY ?` doesn't sort | `?` becomes quoted text, not a column | Whitelist + column name in the SQL |
| 8 old frontend tests failed | They checked the exact request; it now includes the sort | Added `...NEWEST` |
| First backend run: 7 failures, later runs pass | Slow date sort (Step 7) and city + Price ↑ timeout (Step 8b); output wasn't saved at first | Step 7 indexes + Step 8b hint; 10/10 runs pass |
| Price ↓ / Beds ↓ ignored their indexes | Tie-breaker was always `id ASC` (mixed directions) | Tie-breaker follows the sort direction |
| `indexes.sql` failed on MySQL 8 | No `CREATE INDEX IF NOT EXISTS` in MySQL | Check `information_schema.STATISTICS`, then PREPARE/EXECUTE |
| Cancelled requests never logged | Logger listened for 'finish' (only fired when the answer was fully sent) | Listen for 'close'; log CLOSED |
| Flaky test (5 s timeout) | `prefer_ordering_index` walked idx_price through 34,886 homes for city + Price ↑ + small page | `idx_city_lower_price` + targeted optimizer hint |
| My Step 7 benchmark missed it | Its Irvine row had a price range; city + Price ↑ alone wasn't tested | Corrected; test every filter + sort combination you claim |
| Test output looked clean but hid 3 messages | Jest hides console output when running many files | Run with `--verbose` |
| Filter search took 614 ms | COUNT(*) used idx_price, then fetched 22,837 rows to check beds | Covering index `idx_price_beds_baths` |

## Questions
- **Why can't `ORDER BY` use `?`** → `?` becomes a quoted value; `'L_SystemPrice'` is text, not the column.
- **Isn't putting text into SQL dangerous?** → Yes, unless it's from our own list. The whitelist refuses everything else with 400.
- **Why reject `L_City` if it exists?** → The whitelist is what we allow and test, not every column.
- **Why the `id` tie-breaker?** → Without it, 5 pages of Irvine by beds gave 67 unique homes out of 100.
- **Why `ListingContractDate`?** → No NULLs, and it's the official "listed" date; `OnMarketDate` differs for 38%.
- **Why does Clear reset the dropdown?** → It's controlled: the page owns the value.
- **What if `sort` is missing from the `useEffect` list?** → The dropdown changes but nothing is fetched.
- **What does `type: ALL` mean?** → A full table scan: every row is read. `ref` means an index jump.
- **What is "Using filesort"?** → MySQL sorts the rows itself because no index has them in that order. Fine for a few hundred rows.
- **Why was Price ↓ slow when Price ↑ was fast?** → The index is (price, id); `DESC, id ASC` matches neither direction.
- **Why not index every column combination?** → Each index costs storage and slows inserts; we measured and only added the ones that fixed slow queries.
- **Why 'close' instead of 'finish'?** → 'finish' only fires if the answer was fully sent; cancelled requests vanished.
- **How do the logger tests check 600 ms without waiting?** → A pretend clock: `Date.now()` returns 1000, then 1600.
- **Why was the test flaky?** → MySQL sometimes chose a 5-second plan for city + Price ↑ with 10 per page (`prefer_ordering_index`).
- **Why a hint and not FORCE INDEX?** → A hint is advice: if the index is missing the search still works; FORCE INDEX would fail with a 500.
- **Why is the Error Boundary a class?** → React has no hook for catching errors while drawing; classes are still the official way.
- **What doesn't it catch?** → Errors in event handlers (clicks) and in async code (fetch); those are handled with try/catch, like our error boxes.
- **Why `key={location.pathname}`?** → A new address gives a fresh boundary; without it the friendly screen stuck after going Back.
- **What is `act()`?** → React's "finish all screen updates before the test checks". `fireEvent` does it; a raw `.click()` doesn't.
- **Why did a clean test run hide warnings?** → Jest hides console output when running many files; `--verbose` showed 3 messages.
- **What is a covering index?** → An index that contains every column the query needs, so MySQL never has to fetch the rows.

## Still to do / ask
- Duplicate indexes (`idx_L_City` = `idx_city`, `idx_L_Zip` = `idx_zip`) — wasted space; not fixed.
- **Ask:** odd values ($100 / $400M prices, 236,022 sqft, 52 beds) show at the top of sorted lists — clean the data?
