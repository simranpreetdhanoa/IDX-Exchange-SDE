# 🏠 IDX Real Estate Platform

A Zillow/Redfin-style property search app built on real MLS (Multiple Listing Service) data.
This repository contains:
- the **backend** (in `backend/`): a REST API that lets you search California property listings by
  city, ZIP code, price, bedrooms and bathrooms, sort them (price, date listed, size, bedrooms), view a single
  property, and see its upcoming open houses
- the **frontend** (in `frontend/`): a React app that shows the listings as a grid of property cards,
  with a filter form (city, ZIP code, price range, beds, baths), a Clear Filters button, a "Sort by" dropdown and
  page controls.
  Clicking a card opens that home's detail page: photo gallery, details, open houses and a map

---

## 📸 Screenshot

![Property grid](docs/images/listings-grid.png)
*The listings page: 20 property cards with photo, price, address, city/state, beds, baths and sqft.*

![Filters](docs/images/week6-filters.png)
*Filters: Irvine, 92618, $500k–$2M, 3+ beds, 2+ baths → 143 results.*

---

## 🧰 Tech Stack

| Part | Technology | Version |
|---|---|---|
| Runtime | Node.js | 24.14.1 |
| API framework | Express | 5.2.1 |
| MySQL driver | mysql2 | 3.24.5 |
| Config | dotenv | 18.0.4 |
| Cross-origin requests | cors | 2.8.6 |
| Dev auto-restart | nodemon | 1.14.10 |
| Database | MySQL (Docker image `mysql:8`) | 8.4.11 |
| Frontend | React (run with Vite) | React 19.3.0, Vite 8.3.3 |
| Routing (frontend) | React Router | 7.18.5 |
| Map | Google Maps Embed API (an iframe, no npm package) | — |
| Testing (backend) | Jest + Supertest | Jest 30.5.2, Supertest 7.3.1 |
| Testing (frontend) | Jest + React Testing Library (jsdom) | Jest 30.5.2, React Testing Library 16.3.3 |
| Prop checking (frontend) | prop-types | 15.8.1 |
| Lint (both folders) | oxlint | 1.87.0 |

---

## 🏗️ Architecture

```
┌──────────────────────┐   HTTP (JSON)   ┌──────────────────────┐   SQL    ┌──────────────────────┐
│   React frontend     │ ──────────────▶ │     Express API      │ ───────▶ │   MySQL in Docker    │
│   (Vite dev server)  │ ◀────────────── │     (backend/)       │ ◀─────── │  container:          │
│   localhost:3000     │                 │   localhost:5000     │          │  idx-mysql-local     │
└──────────────────────┘                 └──────────────────────┘          │  localhost:3306      │
                                                                           │  database: rets      │
                                                                           └──────────────────────┘
```

**The React app never talks to MySQL directly.** It only calls the Express API. The API is the
only part that knows the database password, checks every request, and decides which data to send back.

> The frontend runs on port 3000 (set in `frontend/vite.config.js`; Vite's default is 5173).
> Its dev server forwards every `/api/...` request to `http://localhost:5000` (a **proxy**), so the
> React code only calls `/api/...`. The guide's `"proxy"` line in `package.json` is for Create React App;
> Vite ignores it.

### Project structure
```
.
├── backend/
│   ├── app.js               # Builds the Express app: request logger, CORS, routes, 404 and error handlers
│   ├── server.js            # Starts the app on port 5000
│   ├── db.js                # MySQL connection pool (reads settings from .env)
│   ├── middleware/
│   │   └── requestLogger.js # One log line per request: method, URL, status, ms (console.info); ⚠️ SLOW over 500 ms (console.warn); CLOSED if the client left
│   ├── routes/
│   │   └── properties.js    # /api/properties endpoints + listing ID validation
│   ├── __tests__/
│   │   ├── properties.test.js     # Supertest tests for every endpoint (incl. sorting)
│   │   └── requestLogger.test.js  # Logger tests (pretend request + pretend clock, no database)
│   ├── sql/
│   │   └── indexes.sql      # Database indexes for searching, sorting and counting (safe to re-run)
│   ├── .oxlintrc.json       # Lint rules (Node + Jest) for npm run lint
│   ├── .env.example         # Template for your .env file (placeholders only)
│   └── package.json         # Scripts: start, dev, test, lint
├── frontend/
│   ├── src/
│   │   ├── api/client.js                # All calls to the backend; throws clear errors (+ client.test.js)
│   │   ├── utils/property.js            # Safe formatting + photo parsing (+ property.test.js)
│   │   ├── utils/filters.js             # EMPTY_FILTERS + removeEmptyFilters (+ filters.test.js)
│   │   ├── components/PropertyCard.jsx  # One property card; .css: hover effect (+ PropertyCard.test.jsx)
│   │   ├── components/PropertyFilters.jsx  # The six-input form + Search / Clear (+ PropertyFilters.test.jsx)
│   │   ├── pages/ListingsPage.jsx       # Filters, loading, error, count, "no results", grid (+ ListingsPage.test.jsx)
│   │   ├── components/Pagination.jsx    # Page controls with ellipsis (+ Pagination.test.jsx); utils/pagination.js
│   │   ├── pages/PropertyDetailPage.jsx # One home at /property/:id: price, stats, details, error for bad IDs (+ test)
│   │   ├── components/PropertyImageCarousel.jsx  # Photos on each card: ‹ › arrows, "X / Y" counter (+ test)
│   │   ├── components/PropertyImageGallery.jsx   # Detail page: main photo + thumbnail strip (+ test)
│   │   ├── components/PhotoLightbox.jsx # Full-screen photo viewer: Escape, ← →, click outside (+ test)
│   │   ├── hooks/usePhotoList.js        # Shared by carousel and gallery: current photo, skips broken links
│   │   ├── components/PropertyMap.jsx   # Google map (iframe) + Get Directions (+ PropertyMap.test.jsx)
│   │   ├── components/OpenHouses.jsx    # Date, times and remarks (from all_data) (+ OpenHouses.test.jsx)
│   │   ├── utils/sort.js                # The 5 "Sort by" options → sortBy/sortOrder (+ sort.test.js)
│   │   ├── components/SortDropdown.jsx  # The "Sort by" dropdown (+ SortDropdown.test.jsx)
│   │   ├── components/ErrorBoundary.jsx # Friendly "Something went wrong" screen instead of a blank page (+ test)
│   │   ├── components/propTypes.test.jsx  # Checks every component's PropTypes (React 19 doesn't check them itself)
│   │   ├── utils/env.js                 # Reads VITE_GOOGLE_MAPS_API_KEY (tests use test/envMock.js)
│   │   ├── App.jsx                      # Routes (/ and /property/:id) inside the ErrorBoundary
│   │   └── main.jsx                     # Starts React inside BrowserRouter
│   ├── .env.example                     # Template for frontend/.env (Google Maps key, no value)
│   ├── vite.config.js                   # Port 3000 + /api proxy
│   ├── jest.config.js, jest.setup.js    # Jest settings (pretend browser page, extra checks)
│   ├── babel.config.cjs                 # Lets Jest read JSX (Vite doesn't use it)
│   ├── test/                            # Test stand-ins: envMock.js (fake key), styleMock.js (CSS), textEncoder.js
│   ├── .oxlintrc.json                   # Lint rules (React hooks)
│   └── package.json                     # Scripts: dev, build, lint, test
├── docs/                    # Weekly notes (week-1.md … week-10.md), milestone-log.md, images/
├── .github/
│   └── pull_request_template.md  # The form every new pull request starts with
├── README.md
└── .gitignore               # Keeps .env and node_modules out of git (for every folder)
```

---

## 🚀 Local Setup (from a fresh computer)

### 1. Install the prerequisites
- [Node.js](https://nodejs.org/) 18 or newer (developed with 24.14.1) — includes `npm`
- [Docker Desktop](https://www.docker.com/products/docker-desktop/) — **open it** before running Docker commands
- [Git](https://git-scm.com/downloads)

### 2. Get the code and install packages
```bash
git clone https://github.com/simranpreetdhanoa/IDX-Exchange-SDE.git
cd IDX-Exchange-SDE/backend
npm install
```

### 3. Start MySQL in Docker
Pick your own password and use it in place of `<your-password>`:
```bash
docker run --name idx-mysql-local -e MYSQL_ROOT_PASSWORD=<your-password> -p 3306:3306 -d mysql:8
```
Wait about 20 seconds for MySQL to start, then check it's ready:
```bash
docker exec idx-mysql-local sh -c 'mysqladmin ping -u root -p"$MYSQL_ROOT_PASSWORD"'
# → mysqld is alive
```
> After restarting your computer, start the container again with `docker start idx-mysql-local`.

### 4. Create the database and import the data
The data files `rets_property.sql` and `rets_openhouse.sql` are **SQL files provided by IDX Exchange**.
They are not in this repository (they are several hundred MB).
**Keep them outside the project folder** so they can never be committed by accident — for example in
`~/idx-data/`. Then run (change the path if you saved them somewhere else):
```bash
docker exec idx-mysql-local sh -c 'mysql -u root -p"$MYSQL_ROOT_PASSWORD" -e "CREATE DATABASE IF NOT EXISTS rets"'
docker exec -i idx-mysql-local sh -c 'mysql -u root -p"$MYSQL_ROOT_PASSWORD" rets' < ~/idx-data/rets_property.sql
docker exec -i idx-mysql-local sh -c 'mysql -u root -p"$MYSQL_ROOT_PASSWORD" rets' < ~/idx-data/rets_openhouse.sql
```
These commands use the password you set in step 3, so you don't have to type it. Each import can take a few minutes.

### 5. Add the indexes
From the project folder (`IDX-Exchange-SDE/`):
```bash
docker exec -i idx-mysql-local sh -c 'mysql -u root -p"$MYSQL_ROOT_PASSWORD" rets' < backend/sql/indexes.sql
```
It takes a few seconds and creates 11 indexes (filters, sorting and counting). **It's safe to run again:** each
index is only created if it's missing; existing ones print "… already exists". Without these indexes the app still
works, but sorting and some searches take 1–5 seconds instead of milliseconds.
> MySQL 8 has no `CREATE INDEX IF NOT EXISTS`, so [`backend/sql/indexes.sql`](backend/sql/indexes.sql) checks
> `information_schema.STATISTICS` first.
> If you get `Access denied`, the container's root password is different from the one it was created with.

### 6. Create your `.env` file
Still inside the `backend/` folder:
```bash
cp .env.example .env
```
Open `backend/.env` and set `DB_PASSWORD` to the password from step 3. **Never commit `.env`** — it is listed in `.gitignore`.

### 7. Run the API
From the `backend/` folder:
```bash
npm run dev
```
You should see `Server listening on http://localhost:5000`. In a second terminal:
```bash
curl http://localhost:5000/api/health
# {"status":"ok","database":"connected"}
```
Every request is logged in the first terminal with its time in ms, e.g.
```
[2026-12-02T03:49:09.067Z] GET /api/health 200 - 34ms
[2026-12-02T03:49:09.136Z] GET /slow 200 - 604ms ⚠️ SLOW (over 500ms)
[2026-12-02T03:49:09.130Z] GET /api/properties?limit=100&city=Los%20Angeles CLOSED - 6ms
```
Requests over 500 ms are marked **SLOW**; **CLOSED** means the browser left before the answer was sent.
Stop the server with `Ctrl + C`.

### 8. Run the frontend
Keep the API running, and in a **new terminal**:
```bash
cd IDX-Exchange-SDE/frontend
npm install
cp .env.example .env
npm run dev
```
Open `frontend/.env` and put your Google Maps key after `VITE_GOOGLE_MAPS_API_KEY=`. To get one: in Google Cloud
Console, enable the **Maps Embed API**, create an API key, and restrict it to `http://localhost:3000/*` and the
Maps Embed API only. **Never commit `.env`.** Without a key, the app still works; the map shows a grey
"Map unavailable" box. Restart `npm run dev` after changing `.env` (Vite reads it only at startup).

Open **http://localhost:3000**. You should see "Showing 1-20 of 55,212 properties" and a grid of cards (newest first).
If the API isn't running, the page shows: *"Couldn't load properties. Cannot reach the backend…"*

Try the filters: type a city (e.g. `Irvine`) and click **Search** → "Showing 1-20 of 723 properties".
**Clear Filters** empties the form and shows all 55,212 again.

Try **Sort by**: Newest (default), Price low → high, Price high → low, Largest sqft, Most beds. Changing the sort
goes back to page 1; changing the page keeps the sort; Search and Clear Filters reset it to Newest.

Click a card → its detail page opens at `/property/<listing ID>` (e.g. `/property/1118381441`), with a photo
gallery, details, open houses and a map. **← Back** returns to the listings.

---

## 🧪 Testing

Both parts have automatic tests that run with `npm test` (the tools from the internship guide).

| Part | Tools | Tests | What they check |
|---|---|---|---|
| Backend | Jest + Supertest | 25 | Every endpoint: health, property (200/404/400), open houses, search filters and validation, sorting (whitelist, 400s, tie-breaker, sort + filters + pages), unknown routes; the request logger (SLOW, CLOSED) |
| Frontend | Jest + React Testing Library | 257 | Photo parsing and formatting, the API client, the property card and carousel, filters, pagination, the listings page, the detail page (incl. invalid IDs), gallery and lightbox (Escape, arrows), map and Get Directions, open houses (incl. remarks from `all_data`), the "Sort by" dropdown and its page rules, the Error Boundary (with components that crash on purpose), every component's PropTypes |

```bash
# backend — MySQL (Docker) must be running; the tests use the real database
cd backend
npm test

# frontend — no backend needed (the API calls are replaced by mocks)
cd frontend
npm test
```
Expected: `Tests: 25 passed, 25 total` and `Tests: 257 passed, 257 total`.

> Jest hides console messages when it runs several test files. To check for warnings, run `npx jest --verbose`
> (expected: no `console.error` / `console.warn` lines).

### Lint
Both folders use [oxlint](https://oxc.rs) to catch mistakes without running the code:
```bash
cd backend && npm run lint    # Node + Jest rules (backend/.oxlintrc.json)
cd frontend && npm run lint   # React hooks rules (frontend/.oxlintrc.json)
```
Expected: no warnings or errors (exit code 0). Run lint and tests in both folders before every merge.

---

## 🌿 Git Workflow (Week 10)

- `main` — the released, working version. Only updated by a release pull request from `develop`.
- `develop` — the next release. Every feature branch starts from `develop` and is merged back by a pull request
  (**base: develop**).
- Feature branches: `feat/…`, `fix/…`, `refactor/…`, `docs/…`, `chore/…`, e.g. `refactor/cleanup`.
- Commit messages: `type(scope): description`, e.g. `fix(backend): fix lint warnings in the error handler`.
- Every pull request uses [the template](.github/pull_request_template.md): What / Why / How I tested / Checklist.

Details, the branch diagram and the PR list are in [docs/week-10.md](docs/week-10.md).

---

## 📡 API Reference

Base URL: `http://localhost:5000/api` · All responses are JSON.

| Method | Endpoint | What it does | Status codes |
|---|---|---|---|
| GET | `/health` | Checks the API can reach the database | 200, 500 |
| GET | `/properties` | Searches properties with filters, sorting and pagination | 200, 400, 500 |
| GET | `/properties/:id` | Returns one property by listing ID | 200, 400, 404, 500 |
| GET | `/properties/:id/openhouses` | Returns a property's open houses, sorted by date then start time | 200, 400, 404, 500 |

### `GET /health`
```bash
curl http://localhost:5000/api/health
```
```json
{ "status": "ok", "database": "connected" }
```
**500** if the database can't be reached: `{ "status": "error", "database": "disconnected", "message": "..." }`

### `GET /properties`
| Query parameter | Example | Meaning |
|---|---|---|
| `city` | `Mountain House` | Exact city name (upper/lower case and extra spaces ignored) |
| `zipcode` | `95391` | Exact ZIP code |
| `minPrice` | `500000` | Price at least this much |
| `maxPrice` | `1500000` | Price at most this much |
| `beds` | `3` | At least this many bedrooms (whole number) |
| `baths` | `2` | At least this many bathrooms |
| `limit` | `20` | Results per page, 1–100 (default 20) |
| `offset` | `40` | Number of results to skip (default 0) — `offset=40&limit=20` is page 3 |
| `sortBy` | `L_SystemPrice` | Sort column: `L_SystemPrice` (price), `ListingContractDate` (date listed), `LM_Int2_3` (sqft), `L_Keyword2` (beds). Default `ListingContractDate` |
| `sortOrder` | `desc` | `asc` (low → high) or `desc` (high → low). Default `desc` |

```bash
curl "http://localhost:5000/api/properties?city=Mountain%20House&beds=5&limit=1"
```
```json
{
  "total": 16,
  "limit": 1,
  "offset": 0,
  "results": [
    { "L_ListingID": "1189442018", "L_Address": "434 W San Juan Dr", "L_City": "Mountain House",
      "L_SystemPrice": 999999, "L_Keyword2": 5, "LM_Dec_3": "3.0", "...": "..." }
  ]
}
```
Sorting (most expensive Irvine homes first):
```bash
curl "http://localhost:5000/api/properties?city=Irvine&sortBy=L_SystemPrice&sortOrder=desc&limit=2"
```
```json
{ "total": 723, "limit": 2, "offset": 0,
  "results": [ { "L_ListingID": "1171972504", "L_Address": "76 Golden Eagle", "L_SystemPrice": 33500000, "...": "..." },
               { "L_ListingID": "1189564470", "L_Address": "31 Blue Heron", "L_SystemPrice": 17998000, "...": "..." } ] }
```
- Results are always ordered: without `sortBy`, newest listings come first.
- Homes with the same value are ordered by `id` as a tie-breaker, so pages never repeat or skip a home.
- `sortBy` must be one of the 4 columns above (a whitelist), because column names can't be sent as `?` placeholders.

**400** examples:
- `?limit=500` → `{ "error": "limit must be an integer between 1 and 100" }`
- `?minPrice=abc` → `{ "error": "minPrice must be a valid non-negative number" }`
- `?minPrice=900000&maxPrice=100000` → `{ "error": "minPrice cannot be greater than maxPrice" }`
- `?sortBy=price` → `{ "error": "sortBy must be one of: L_SystemPrice, ListingContractDate, LM_Int2_3, L_Keyword2" }`
- `?sortOrder=up` → `{ "error": "sortOrder must be asc or desc" }`

### `GET /properties/:id`
`:id` is the **listing ID** (`L_ListingID`): digits only, up to 20 characters.
```bash
curl http://localhost:5000/api/properties/1118381441
```
```json
{ "L_ListingID": "1118381441", "L_Address": "349 E Gobind Blvd", "L_City": "Mountain House",
  "L_Zip": "95391", "L_SystemPrice": 1122426, "L_Keyword2": 5, "LM_Dec_3": "4.0",
  "L_Status": "Active", "...": "126 fields in total" }
```
- **400** `/properties/abc123` → `{ "error": "Invalid listing ID. It must contain only digits (max 20 characters)." }`
- **404** `/properties/999999999` → `{ "error": "No property found with listing ID 999999999. Check the ID and try again." }`

### `GET /properties/:id/openhouses`
```bash
curl http://localhost:5000/api/properties/1118381441/openhouses
```
```json
[
  { "id": 7062, "L_ListingID": "1118381441", "OH_StartDate": "2026-09-20T07:00:00.000Z",
    "OH_StartTime": "13:00:00", "OH_EndTime": "16:00:00", "all_data": "{...}", "...": "..." }
]
```
- A property with **no** open houses returns **200** with `[]` (not an error).
- **400** for a malformed ID, **404** if the property doesn't exist (same messages as above).
- `all_data` is the original open house record from the MLS feed, returned as a JSON string.
  The open house **remarks** are inside it (`OpenHouseRemarks`); the frontend parses it with `JSON.parse`.

### Errors in general
- **400** — something is wrong with the request (bad ID, bad filter, malformed JSON body).
- **404** — the property, or the route itself, doesn't exist.
- **500** — something went wrong on the server (e.g. the database is down):
  `{ "error": "Internal Server Error" }`. Full details are printed in the server log only.

---

## 🗄️ Database Schema Summary

Database: `rets` — two tables from the MLS data feed. Column names follow the RETS standard,
so many of them are not self-explanatory.

### `rets_property` — one row per listing (~55,000 rows, 126 columns)
| Column | Meaning |
|---|---|
| `L_ListingID` | Listing ID (e.g. `1118381441`) — used by the API as `:id` |
| `id` | Internal row number (not used by the API) |
| `L_Address`, `L_City`, `L_State`, `L_Zip` | Address |
| `L_SystemPrice` | Price |
| `L_Keyword2` | Bedrooms |
| `LM_Dec_3` | Bathrooms |
| `LM_Int2_3` | Living area in sq ft (appears to be — e.g. 2,992) |
| `L_Class` / `L_Type_` | Category / property type (e.g. `Residential` / `SingleFamilyResidence`) |
| `L_Status` | Listing status (e.g. `Active`) |
| `YearBuilt`, `LotSizeSquareFeet` | Year built, lot size |
| `L_Remarks` | Description text |
| `L_Photos`, `PhotoCount` | Photo URLs (JSON list) and how many |

### `rets_openhouse` — one row per open house (~13,400 rows, 13 columns)
| Column | Meaning |
|---|---|
| `L_ListingID` | Which listing this open house belongs to |
| `OH_StartDate`, `OH_StartTime`, `OH_EndTime` | When it happens |
| `all_data` | The full original record from the feed (JSON text) |

### How they're linked
```
rets_property.L_ListingID  1 ──────< many  rets_openhouse.L_ListingID
```
One property can have zero, one or many open houses. The link is by matching `L_ListingID`
values; there is **no foreign key** enforcing it (see Known issues).

---

## 📅 Progress

- [x] **Week 1** — Database setup: MySQL in Docker, data import, connection pool ([notes](docs/week-1.md))
- [x] **Week 2** — Express server and `/api/health` ([notes](docs/week-2.md))
- [x] **Week 3** — Property search: filters, pagination, validation, indexes ([notes](docs/week-3.md))
- [x] **Week 4** — Property detail and open house endpoints, request logging, error handling ([notes](docs/week-4.md))
- [x] **Week 5** — React frontend: property grid, API client, loading/error states, safe photo parsing ([notes](docs/week-5.md))
- [x] **Week 6** — Filters UI: PropertyFilters form, search and clear, "no results" message, race-condition fix, first unit tests ([notes](docs/week-6.md))
- [x] **Week 7** — Pagination: page controls with ellipsis, results summary, filters and pages working together, repeated page number fix, component tests ([notes](docs/week-7.md))
- [x] **Week 8** — Property detail page: routing, photo carousel and gallery with lightbox, Google map and directions, open houses with remarks ([notes](docs/week-8.md))
- [x] **Week 9** — Sorting and performance: sort dropdown, safe `sortBy`/`sortOrder`, stable pagination; EXPLAIN, sort and covering indexes (searches 1–5 s → under 20 ms), slow/cancelled request logging, Error Boundary, zero console warnings ([notes](docs/week-9.md))
- [x] **Week 10** — Git workflow and code organization: `develop` + feature branches + PR template, PropTypes on every component (with a test, since React 19 doesn't check them), `env.js` → `utils/`, unused files removed, info/warn logging, `npm run lint` in both folders ([notes](docs/week-10.md))
- [ ] **Week 11**
- [ ] **Week 12**

The detailed command log from Weeks 1–3 is in [docs/milestone-log.md](docs/milestone-log.md).

---

## ⚠️ Known Issues and Future Improvements

**Known issues**
- **Photos:** 211 properties have no photos (`L_Photos` is an empty string). Many old photo links are dead:
  on listings page 1, 157 of 552 (28%) return 404 "Media record not found!". The carousel and gallery skip
  broken photos and show "No photo available" if none work.
- **Map locations:** 786 homes have no latitude/longitude (they show "Map not available for this property").
  A few have impossible values (hidden) or possible-but-wrong ones (e.g. a point in Cyprus), which code can't detect.
- **Back from a detail page** returns to listings page 1: the page number and filters aren't kept in the address.
- **Keyboard ← / →** work in the lightbox, but not on the gallery itself.
- **Square meters:** 7 listings store living area in square meters; the cards show the number as sqft.
- **Grammar:** a property with 1 bathroom shows "1 baths".
- **Backend tests use the real database:** MySQL must be running, and they rely on a few known
  listings (e.g. `1118381441`). A separate test database would make them independent.
- **`npm audit` warnings:** mostly from the old **nodemon 1.14.10** in the backend; a few from the
  frontend's test packages (development-only).
- **Min price > max price** is only checked by the server (400 error shown in red); the form doesn't
  check it before sending.
- **Not covered by automatic tests:** the hover effect, running on port 3000, the real Google map (tests use a
  fake key) and thumbnail-strip scrolling (Jest can't scroll). All checked by hand in Chrome.
- **Odd values at the top of sorted lists:** e.g. a $100 and a $400,000,000 price, 236,022 sqft, 52 beds —
  probably data entry errors.
- **Duplicate indexes:** `idx_L_City` = `idx_city` and `idx_L_Zip` = `idx_zip` (wasted space, nothing breaks).
- **Indexes are required for speed:** without `indexes.sql`, sorting and some searches take 1–5 seconds.
- **Dates** come back as UTC timestamps (e.g. `2026-09-20T07:00:00.000Z`) instead of plain dates.
- **Data quality:** ~1,300 open houses point to properties that don't exist ("orphans"), and 3 listing
  IDs appear twice in `rets_property`.
- `rets_openhouse` uses the older **MyISAM** storage engine: no transactions and no foreign keys.
- The health check returns the raw database error message when the database is down.
- Error responses use slightly different shapes across endpoints.
- **PropTypes aren't checked in the browser:** React 19 removed that check, so a wrong prop shows no warning;
  `components/propTypes.test.jsx` checks them instead.
- **PRs #16, #17 and #18 went into `main`:** GitHub's default branch was still `main`, so new pull requests started
  there. `develop` was fast-forwarded each time (nothing lost); the default branch is now `develop`.

**Future improvements**
- Check and clean the odd price / sqft / beds values; remove the duplicate indexes.
- Return plain dates (`dateStrings` option in `db.js`).
- Clean up orphan open houses and duplicates, convert `rets_openhouse` to InnoDB, add a foreign key.
- Use one consistent error format and hide internal error details in `/api/health`.
- Check min price > max price in the filter form before calling the API.
- Put the filters, sort and page number in the URL (e.g. `?city=Irvine&sort=price-desc&page=3`) so a search can be
  shared, and Back from a detail page returns to the same page.
- Refresh the photo links from the data provider, and check suspicious map coordinates.
- Keyboard ← / → on the gallery, not only in the lightbox.
- Upgrade nodemon to clear the `npm audit` warnings.
- Use a separate test database for the backend tests.
