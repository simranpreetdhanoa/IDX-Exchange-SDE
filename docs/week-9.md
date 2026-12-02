# Week 9 — Sorting and performance

> 🚧 In progress. Part A (sorting) done; Part B (performance) next.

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
| 3 | Backend tests (14 → 21) | ✅ (re-check stability after Step 7) |
| 4 | Frontend "Sort by" dropdown | ✅ |
| 5 | Frontend tests (230 → 240) | ✅ |
| 6 | EXPLAIN / EXPLAIN ANALYZE | ⏳ |
| 7 | Composite indexes + before/after timings | ⏳ |
| 8 | Request logger: ms + slow requests (> 500 ms) | ⏳ |
| 9 | React Error Boundary | ⏳ |
| 10 | Fix console warnings | ⏳ |
| 11 | Final check | ⏳ |
| 12 | Notes, README, commit, pull request | ⏳ |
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

## Problems we hit
| Problem | Cause | Fix |
|---|---|---|
| Docker MySQL login refused | Container's stored password doesn't match | Used `backend/db.js` (reads `.env`, never prints it) |
| Search had no `ORDER BY` | Never added in Weeks 3–8 | Default sort + `id` tie-breaker |
| `ORDER BY ?` doesn't sort | `?` becomes quoted text, not a column | Whitelist + column name in the SQL |
| 8 old frontend tests failed | They checked the exact request; it now includes the sort | Added `...NEWEST` |
| First backend run: 7 failures, later runs pass | Not confirmed (output not saved); slow date sort suspected | Re-check after Step 7 indexes |

## Questions my supervisor may ask
- **Why can't `ORDER BY` use `?`** → `?` becomes a quoted value; `'L_SystemPrice'` is text, not the column.
- **Isn't putting text into SQL dangerous?** → Yes, unless it's from our own list. The whitelist refuses everything else with 400.
- **Why reject `L_City` if it exists?** → The whitelist is what we allow and test, not every column.
- **Why the `id` tie-breaker?** → Without it, 5 pages of Irvine by beds gave 67 unique homes out of 100.
- **Why `ListingContractDate`?** → No NULLs, and it's the official "listed" date; `OnMarketDate` differs for 38%.
- **Why does Clear reset the dropdown?** → It's controlled: the page owns the value.
- **What if `sort` is missing from the `useEffect` list?** → The dropdown changes but nothing is fetched.
- **Why is sorting by date slow?** → No index on `ListingContractDate`; MySQL sorts all 55,212 rows each time (Step 6–7).

## Still to do / ask
- Part B (Steps 6–10), then the final check.
- Re-run the backend tests several times after Step 7 to confirm the flaky run is gone.
- **Ask:** odd values ($100 / $400M prices, 236,022 sqft, 52 beds) show at the top of sorted lists — clean the data?
