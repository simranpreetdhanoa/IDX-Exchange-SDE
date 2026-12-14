# Week 11 — Testing and documentation

## Goal
Make the project easy to trust and easy to pick up:
- **65** Backend tests for every properties route, with the database pool **mocked** (no Docker needed)
- **66** Frontend tests for PropertyFilters, Pagination and PropertyCard
- **67** 70%+ line coverage on backend routes and frontend components
- **68** A README a new developer can follow without asking questions
- **69** Comments that explain **why** in the tricky places

| # | Branch | What | PR | Merged into |
|---|---|---|---|---|
| 1 | `test/backend-mocks` | Mocked route tests, integration tests split off, `test:coverage` | #22 | `develop` ✅ |
| 2 | `test/frontend-coverage` | Filter tests for empty values, `test:coverage` with a 70% target | #23 | `develop` ✅ |
| 3 | `docs/comments` | WHY comments in query building, pagination, parsing, race fix, ID check | #24 | `develop` ✅ |
| 4 | `docs/readme` | README rewrite + new screenshot | #25 | `develop` ✅ |
| 5 | `docs/week-11` | These notes, Week 11 ticked in the README | this PR | `develop` |
| 6 | `develop` → `main` | Release: "Week 11: Testing and documentation" | release PR | `main` |

Every PR this week went into `develop` as planned (the default branch is `develop` since Week 10).

### Words to know
| Word | Meaning |
|---|---|
| **Mock** | A fake stand-in for a real part. Our mock database answers whatever each test tells it to, like a stunt double. |
| **`jest.mock('../db')`** | Tells Jest: whenever any file asks for `db.js`, hand it the fake instead. |
| **Unit / route test** | Tests one piece on its own (here: the routes, with a fake database). Fast, runs anywhere. |
| **Integration test** | Tests pieces working together for real (here: routes + the real MySQL). Slower, needs Docker. |
| **Coverage** | Which lines of code ran at least once during the tests, as a %. 100% lines = every line ran. |
| **Line vs branch coverage** | Lines = each line ran. Branches = each way through an `if` ran (both the yes and the no). |
| **Parameterized query** | SQL with `?` placeholders; values are sent separately, so user input can't change the SQL. |

## Coverage: before and after
| What | Before | After |
|---|---|---|
| Backend `routes/properties.js` (lines) | 80.41% (needed MySQL running) | **100%** (no MySQL needed) |
| Backend overall: app.js + routes + middleware (lines) | 82.44% | **100%** |
| Backend overall (branches) | 81.65% | 98.16% |
| Frontend `src/components/` (lines) | 100% | **100%** |
| Frontend PropertyFilters / Pagination / PropertyCard (lines) | 100% / 100% / 100% | 100% / 100% / 100% |
| Frontend all of `src/` (lines) | 99.68% (`env.js` counted at 0%) | **100%** (314/314; `env.js` and `main.jsx` excluded, see below) |
| Frontend `src/components/` (branches) | — | 95.52% |

- "Before" for the backend = the old real-database tests + the logger tests, measured at the start of Task 1.
- The frontend components were already fully covered by Weeks 5–10's tests. Week 11 added tests for the one
  requirement that wasn't proven yet (only filled filters reach the search) and a coverage check that **fails if
  components drop below 70%**.
- Excluded from frontend coverage, on purpose: `main.jsx` (only starts React in a real browser) and `utils/env.js`
  (tests always use `test/envMock.js` instead, so it can never run in Jest).
- The one uncovered backend branch is in the global error handler (`err.status || 500`): every route catches its own
  errors, so only the 400 path can be reached from a test.

## What each test file covers
**Backend** — `npm test` (53, no database) · `npm run test:integration` (21, real database)
| File | Tests | Covers |
|---|---|---|
| `__tests__/properties.routes.test.js` | 49 | Every endpoint with a mocked pool. **Health:** connected / disconnected. **Search:** success, default page, limit/offset, empty result, each of the 6 filters (exact SQL + values), all filters together (order of `?` values), blank filters ignored, SQL injection stays a value, all 4 sort columns × asc/desc, the city + price index hint, 14 invalid inputs (400, database never called), database error (500, no details leaked). **Detail:** success, 404, 3 invalid IDs (400), 500. **Open houses:** success (checks the property first), empty `[]`, 404 (open houses never queried), invalid ID, 500. **App:** unknown route 404, broken JSON 400. |
| `__tests__/requestLogger.test.js` | 4 | One line per request with ms; SLOW over 500 ms as a warning; exactly 500 ms is not slow; CLOSED when the client leaves |
| `__tests__/integration/properties.integration.test.js` | 21 | The same endpoints against the real data: real totals, real sort order across pages, the `id` tie-breaker over 5 pages |

**Frontend** — `npm test` (260)
| File | Tests | Covers |
|---|---|---|
| `components/PropertyFilters.test.jsx` | 9 | All 6 inputs + both buttons render empty; beds/baths options; Search sends every value; typing keeps other values; Enter searches; Clear empties everything and calls onClear; **only filled values survive** (partly filled, spaces-only, Search after Clear) |
| `components/Pagination.test.jsx` | 13 | Previous disabled on page 1, Next disabled on the last page; page clicks; current page marked and not clickable; ellipsis on both sides / start / end / none; ellipsis isn't a button; hidden for 0 or 1 page; 2 pages |
| `components/PropertyCard.test.jsx` | 6 | Photo, price, address, city/state, beds, baths, sqft; placeholder for no photos and broken photos; friendly text for missing data; clicking navigates to `/property/<id>` (MemoryRouter) |
| `components/propTypes.test.jsx` | 13 | Every component's PropTypes accept real-looking props; wrong props are reported |
| `components/` others | 4–13 each | ErrorBoundary, OpenHouses, PhotoLightbox, carousel, gallery, map, sort dropdown |
| `pages/ListingsPage.test.jsx` | 23 | Loading/error/empty states, filters + pages + sort together, the race-condition fix |
| `pages/PropertyDetailPage.test.jsx` | 14 | Detail page, invalid IDs, error messages |
| `api/client.test.js` | 14 | Every API call, error messages for 400/404/500 and "can't reach the server" |
| `utils/*.test.js` | 113 | Formatting and photo / `all_data` parsing (96), page numbers (10), filters (4), sort options (3) |

## What we built and why

### Task 1 — Backend tests with a mocked database (#22)
```js
jest.mock('../db', () => ({ query: jest.fn() }));   // every require('../db') now gets this fake
pool.query.mockResolvedValueOnce([[{ total: 5 }]]); // "the next query answers: 5 homes"
pool.query.mockRejectedValueOnce(new Error('…'));   // "the next query fails" → test the 500
expect(pool.query.mock.calls[0][1]).toEqual(['Irvine']); // the value travelled as a "?" parameter
```
- **Why mock:** the old tests needed Docker + 55,000 rows; they failed on any computer without them (we saw this in
  Week 9 when the container was stopped). With a fake pool the tests run anywhere in under a second, and we can make
  the database fail on purpose, which a real database can't easily do.
- **Proving parameterized queries:** each test checks the exact SQL text and the list of values. An injection attempt
  (`x' OR 1=1; DROP TABLE …`) appears only in the values, never in the SQL.
- **The real-database tests weren't thrown away:** they moved to `__tests__/integration/` and run with
  `npm run test:integration`. `npm test` ignores that folder, so it never needs Docker.
- Proof: with the database pointed at a closed port, `npm test` still passed 53/53 while the integration tests failed.

### Task 2 — Frontend coverage (#23)
- The form sends all six fields ('' = any); ListingsPage removes the empty ones (`removeEmptyFilters`) before calling
  the API. Three new tests prove only filled values survive, including spaces-only text and a search after Clear.
- `npm run test:coverage` measures all of `src/` and has a **threshold**: below 70% lines in `src/components/` the run fails.

### Task 3 — Comments that explain WHY (#24)
Rewritten in the places a newcomer would ask "why is it like this?": the WHERE clause builder (two lists in the same
order), the sort whitelist (ORDER BY can't use `?`), the 100-row limit and the two queries (count + page),
`(page − 1) × limit`, `getPageNumbers` (always 7 buttons so the row doesn't jump), rounding pages up, `L_Photos` and
`all_data` parsing (each guard), the race-condition fix (late answers), and ID validation (a clear 400, not the
injection defence). Comments that only repeated the code were removed.

### Task 4 — README (#25)
Rewritten around six sections: description + screenshot, tech stack with exact versions, architecture
(React → Vite proxy → Express → MySQL), setup from a fresh machine (incl. both `.env` files, tests, coverage, lint),
API reference (every endpoint with request, response and errors), database schema (tables, key columns, link,
indexes), known issues and future improvements. Every version, example and number was checked against the code,
the running API and MySQL.

## How we tested
| Check | Result |
|---|---|
| `npm test` backend | 53/53 — also with the database unreachable |
| `npm run test:integration` (MySQL running) | 21/21 |
| `npm test` frontend | 260/260 |
| `npm run test:coverage` | backend routes 100% lines; frontend components 100% lines |
| `npm run lint` | both folders exit 0 |
| README facts | versions from `node_modules` / `node -v` / `docker --version` / `SELECT VERSION()`; examples with curl |

## Problems we hit
| Problem | Cause | Fix |
|---|---|---|
| Old backend tests failed without Docker | They used the real database | Mocked pool; real tests moved to `test:integration` |
| First commit of #22 also contains the file move | `git mv` was already staged | Left as is (fixing it would rewrite history); noted in the PR |
| README said the open-houses 404 used "the same message" | It doesn't (no "Check the ID…" part) | Each endpoint now lists its own exact messages, checked with curl |
| No Chrome extension for the screenshot | Extension not connected | Chrome's headless mode took it from `localhost:3000` |
| `listings-grid` search had 3 hits | They were the CSS class, not the old image | Checked each; the image was unused and removed |

## Acceptance criteria — what to say
- **Backend tests mock the database pool:** "`jest.mock('../db')` replaces MySQL with a fake, so the 53 backend tests
  run without Docker — I proved it by pointing the database at a closed port and they still passed."
- **Every endpoint has success and error tests:** "Health, search, detail and open houses each have a success test,
  a 400 or 404 test where it applies, and a 500 test where the fake database fails on purpose."
- **Parameterized queries are proven:** "The tests check the exact SQL and values sent to the fake; an injection
  attempt only ever appears as a value, never in the SQL."
- **PropertyFilters, Pagination, PropertyCard tests:** "Filters: renders all inputs, sends only filled values, Clear
  resets. Pagination: disabled buttons, clicks, ellipsis, hidden for one page. Card: shows the data and opens the
  detail page, using a MemoryRouter."
- **70%+ coverage:** "Backend routes went from 80% to 100% lines; frontend components are at 100%, and the coverage
  run fails if they ever drop below 70%."
- **Comprehensive README:** "It has all six sections, and every example request and response was checked against the
  running API, so a new developer can set it up without asking."
- **Comments explain WHY:** "In the tricky places — query building, the sort whitelist, pagination math, photo and
  all_data parsing, the race fix, ID validation — comments say why the code is like that, not just what it does."

## Questions
- **Why mock the database instead of using the real one?** → Tests run anywhere, fast, and can simulate failures.
  The real-database tests still exist as integration tests.
- **Doesn't a mock hide real database problems?** → Yes, that's why the integration tests are kept. Mocks test our
  logic; integration tests test the connection and the real data.
- **Is 100% coverage the same as no bugs?** → No. It means every line ran, not that every result was checked —
  that's why the tests also check exact values and messages.
- **Why is one backend branch uncovered?** → The global error handler's 500 path can't be reached: every route catches
  its own errors first.
- **Why exclude `env.js` from coverage?** → Tests swap it for a fake key (Jest can't read `import.meta`), so it can
  never run in Jest.
- **Why does the form send empty values?** → The form just reports what's in the boxes; the page decides what to
  search. `removeEmptyFilters` drops the empty ones before the API call.
- **What makes a good comment?** → It answers "why?" (a reason, a trap, a decision), not "what?" (which the code
  already says).

## Still to do / ask
- Release PR `develop` → `main` and the final check (MySQL stopped → `npm test` in both folders).
- Optional: a separate test database for the integration tests.
