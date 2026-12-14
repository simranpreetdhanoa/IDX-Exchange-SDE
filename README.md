# 🏠 IDX Real Estate Platform

A Zillow/Redfin-style property search app built on real MLS (Multiple Listing Service) data for California:
about **55,000 listings** and **13,000 open houses**.

- **Backend** (`backend/`): a REST API (Node.js + Express) that searches listings by city, ZIP code, price,
  bedrooms and bathrooms, sorts them (price, date listed, size, bedrooms), returns a single property, and lists
  its open houses.
- **Frontend** (`frontend/`): a React app that shows the listings as a grid of property cards with a filter form,
  a "Sort by" dropdown and page controls. Clicking a card opens that home's detail page: photo gallery with a
  full-screen viewer, details, open houses and a Google map.

---

## 📸 Screenshot

![The listings page: filter form, Sort by, "Showing 1-20 of 55,212 properties" and the property cards](docs/images/listings-page.png)
*The listings page: filters, "Sort by" (Newest), the results count and property cards with photo carousels.*

---

## 🧰 Tech Stack

| Part | Technology | Version |
|---|---|---|
| Runtime | Node.js (includes npm) | 24.14.1 |
| API framework | Express | 5.2.1 |
| MySQL driver | mysql2 (promise API, connection pool) | 3.24.5 |
| Config | dotenv | 18.0.4 |
| Cross-origin requests | cors | 2.8.6 |
| Dev auto-restart | nodemon | 1.14.10 |
| Database | MySQL (Docker image `mysql:8`) | 8.4.11 |
| Container | Docker (Docker Desktop) | 29.10.1 |
| Frontend | React + React DOM | 19.3.0 |
| Dev server / build | Vite | 8.3.3 |
| Routing (frontend) | React Router | 7.18.5 |
| Map | Google Maps Embed API (an iframe, no npm package) | — |
| Testing (both) | Jest | 30.5.2 |
| Testing (backend) | Supertest (HTTP requests without a running server) | 7.3.1 |
| Testing (frontend) | React Testing Library (+ jest-dom 7.0.1, jsdom) | 16.3.3 |
| Prop checking (frontend) | prop-types | 15.8.1 |
| Lint (both) | oxlint | 1.87.0 |

---

## 🏗️ Architecture

```
 Browser                          frontend/ (Vite dev server)            backend/ (Express)               Docker
┌──────────────────┐   /api/...   ┌───────────────────────────┐  HTTP   ┌──────────────────────┐  SQL  ┌────────────────────┐
│  React app       │ ───────────▶ │  Vite proxy               │ ──────▶ │  Express API         │ ────▶ │  MySQL 8           │
│  localhost:3000  │ ◀─────────── │  forwards /api/* to :5000 │ ◀────── │  localhost:5000      │ ◀──── │  idx-mysql-local   │
│  (pages, cards,  │     JSON     │  (frontend/vite.config.js)│  JSON   │  routes/properties.js│ rows  │  localhost:3306    │
│   filters, map)  │              └───────────────────────────┘         │  db.js (pool)        │       │  database: rets    │
└──────────────────┘                                                    └──────────────────────┘       └────────────────────┘
```

1. The React code only ever calls `/api/...` on its own address (port 3000).
2. The **Vite proxy** forwards those requests to the Express API on port 5000. Because the browser only talks to
   port 3000, there are no cross-origin problems in development, and the React code never needs the API's address.
3. Express checks every request (400 for bad input), builds a **parameterized** SQL query (user input is only ever
   sent as `?` values) and asks MySQL through a connection pool (`db.js`).
4. MySQL runs in a Docker container. **Only the backend knows the database password** (from `backend/.env`);
   the React app never talks to MySQL directly.

### Project structure
```
.
├── backend/
│   ├── server.js                  # Starts the app on port 5000
│   ├── app.js                     # Builds the Express app: request logger, CORS, /api/health, routes, 404 and error handlers
│   ├── db.js                      # MySQL connection pool (reads settings from .env)
│   ├── routes/properties.js       # /api/properties search, detail and open houses; input checks, sort whitelist, ID validation
│   ├── middleware/requestLogger.js  # One line per request with ms (console.info); SLOW over 500 ms (console.warn); CLOSED if the client left
│   ├── sql/indexes.sql            # Database indexes for searching, sorting and counting (safe to re-run)
│   ├── __tests__/
│   │   ├── properties.routes.test.js  # Every endpoint with a MOCKED database (runs without Docker)
│   │   ├── requestLogger.test.js      # Logger tests (pretend request + pretend clock)
│   │   └── integration/properties.integration.test.js  # Optional tests against the real database
│   ├── .oxlintrc.json             # Lint rules (Node + Jest)
│   ├── .env.example               # Template for backend/.env (placeholders only)
│   └── package.json               # Scripts: start, dev, test, test:coverage, test:integration, lint; Jest settings
├── frontend/
│   ├── src/
│   │   ├── main.jsx               # Starts React inside BrowserRouter
│   │   ├── App.jsx                # Routes (/ and /property/:id) inside the ErrorBoundary
│   │   ├── index.css              # Styles for the whole app
│   │   ├── api/client.js          # Every call to the backend, with clear error messages
│   │   ├── pages/                 # ListingsPage (filters, sort, grid, pagination), PropertyDetailPage
│   │   ├── components/            # PropertyCard, PropertyFilters, SortDropdown, Pagination, PropertyImageCarousel,
│   │   │                          # PropertyImageGallery, PhotoLightbox, PropertyMap, OpenHouses, ErrorBoundary
│   │   ├── hooks/usePhotoList.js  # Shared photo logic: which photo shows, skipping broken links
│   │   └── utils/                 # property.js (formatting, photo + all_data parsing), filters.js, pagination.js, sort.js, env.js
│   │                              # Every .jsx/.js has a .test.jsx/.test.js next to it
│   ├── test/                      # Test stand-ins: envMock.js (fake map key), styleMock.js (CSS), textEncoder.js
│   ├── vite.config.js             # Port 3000 + the /api proxy
│   ├── jest.config.js, jest.setup.js, babel.config.cjs  # Jest settings, coverage target, JSX for Jest
│   ├── .oxlintrc.json             # Lint rules (React hooks)
│   ├── .env.example               # Template for frontend/.env (Google Maps key, no value)
│   └── package.json               # Scripts: dev, build, preview, test, test:coverage, lint
├── docs/                          # Weekly notes (week-1.md …), milestone-log.md, images/
├── .github/pull_request_template.md  # The form every new pull request starts with
└── .gitignore                     # Keeps .env, node_modules/ and coverage/ out of Git
```

---

## 🚀 Setup (from a fresh computer)

### 1. Install the prerequisites
- [Node.js](https://nodejs.org/) 18 or newer (developed with 24.14.1) — includes `npm`. Check: `node -v`
- [Docker Desktop](https://www.docker.com/products/docker-desktop/) — **open it** before running Docker commands.
  Check: `docker --version`
- [Git](https://git-scm.com/downloads). Check: `git --version`

### 2. Get the code and install the packages
```bash
git clone https://github.com/simranpreetdhanoa/IDX-Exchange-SDE.git
cd IDX-Exchange-SDE
(cd backend && npm install)
(cd frontend && npm install)
```

### 3. Start MySQL in Docker
Pick your own password and use it instead of `<your-password>`:
```bash
docker run --name idx-mysql-local -e MYSQL_ROOT_PASSWORD=<your-password> -p 3306:3306 -d mysql:8
```
Wait about 20 seconds, then check it's ready:
```bash
docker exec idx-mysql-local sh -c 'mysqladmin ping -u root -p"$MYSQL_ROOT_PASSWORD"'
# → mysqld is alive
```
> After restarting your computer, start the container again with `docker start idx-mysql-local`.
> Stop it with `docker stop idx-mysql-local`.

### 4. Create the database and import the data
The data comes as two SQL files provided by IDX Exchange: `rets_property.sql` and `rets_openhouse.sql`
(ask your supervisor how to get them). They are several hundred MB and **not** in this repository.
Keep them **outside the project folder** so they can never be committed by accident, e.g. in `~/idx-data/`:
```bash
docker exec idx-mysql-local sh -c 'mysql -u root -p"$MYSQL_ROOT_PASSWORD" -e "CREATE DATABASE IF NOT EXISTS rets"'
docker exec -i idx-mysql-local sh -c 'mysql -u root -p"$MYSQL_ROOT_PASSWORD" rets' < ~/idx-data/rets_property.sql
docker exec -i idx-mysql-local sh -c 'mysql -u root -p"$MYSQL_ROOT_PASSWORD" rets' < ~/idx-data/rets_openhouse.sql
```
These use the password from step 3 (stored in the container), so you don't type it. Each import takes a few minutes.
Check: `docker exec idx-mysql-local sh -c 'mysql -u root -p"$MYSQL_ROOT_PASSWORD" rets -e "SELECT COUNT(*) FROM rets_property"'`
→ `55212`.

### 5. Add the indexes
From the project folder (`IDX-Exchange-SDE/`):
```bash
docker exec -i idx-mysql-local sh -c 'mysql -u root -p"$MYSQL_ROOT_PASSWORD" rets' < backend/sql/indexes.sql
```
Creates 11 indexes in a few seconds. **Safe to run again:** existing ones print "… already exists".
Without them the app still works, but sorting and some searches take 1–5 seconds instead of milliseconds.
> MySQL 8 has no `CREATE INDEX IF NOT EXISTS`, so `indexes.sql` checks `information_schema.STATISTICS` first.
> `Access denied` means the container's root password differs from the one you're using.

### 6. Create `backend/.env`
```bash
cd backend
cp .env.example .env
```
Open `backend/.env` and set `DB_PASSWORD` to your password from step 3. The other values
(`PORT=5000`, `DB_HOST=127.0.0.1`, `DB_PORT=3306`, `DB_USER=root`, `DB_NAME=rets`) already match this setup.

### 7. Create `frontend/.env` (optional: Google map)
```bash
cd ../frontend
cp .env.example .env
```
Put a Google Maps key after `VITE_GOOGLE_MAPS_API_KEY=`. To get one: in Google Cloud Console, enable the
**Maps Embed API**, create an API key, and restrict it to `http://localhost:3000/*` and the Maps Embed API.
**Without a key the app still works**; the map shows a grey "Map unavailable" box.
> **Never commit a `.env` file** — both are listed in `.gitignore`. Vite reads `.env` only at startup, so restart
> `npm run dev` after changing it.

### 8. Run both servers (two terminals)
**Terminal 1 — API**, from `backend/`:
```bash
npm run dev        # or: npm start (no auto-restart)
```
You should see `Server listening on http://localhost:5000`. Check it in another terminal:
```bash
curl http://localhost:5000/api/health
# {"status":"ok","database":"connected"}
```
Every request is logged with its time in ms:
```
[2026-12-02T03:49:09.067Z] GET /api/health 200 - 34ms
[2026-12-02T03:49:09.136Z] GET /slow 200 - 604ms ⚠️ SLOW (over 500ms)
[2026-12-02T03:49:09.130Z] GET /api/properties?limit=100&city=Los%20Angeles CLOSED - 6ms
```
SLOW = over 500 ms (logged as a warning); CLOSED = the browser left before the answer was sent.

**Terminal 2 — frontend**, from `frontend/`:
```bash
npm run dev
```
Open **http://localhost:3000** (the address is printed as `➜ Local:`). You should see
"Showing 1-20 of 55,212 properties". Try:
- **Filters:** City `Irvine` → Search → "Showing 1-20 of 723 properties". **Clear Filters** shows all again.
- **Sort by:** Newest (default), Price low → high, Price high → low, Largest sqft, Most beds. Changing the sort goes
  back to page 1; changing the page keeps the sort; Search and Clear Filters reset it to Newest.
- **A card** → its detail page at `/property/<listing ID>` (e.g. `/property/1118422731`): gallery (click the photo for
  full screen; ← → and Escape work), details, open houses and the map. **← Back** returns to the listings.

If the API isn't running, the page says *"Couldn't load properties. Cannot reach the backend…"*.

---

## 🧪 Tests, coverage and lint

| Command | Folder | Needs MySQL? | Result |
|---|---|---|---|
| `npm test` | `backend/` | **No** — the database pool is mocked | 53 tests (49 route + 4 logger) |
| `npm run test:integration` | `backend/` | Yes (Docker running, data imported) | 21 tests against the real database |
| `npm run test:coverage` | `backend/` | No | 100% lines (`routes/properties.js` 100%) |
| `npm test` | `frontend/` | No — API calls are mocked | 260 tests |
| `npm run test:coverage` | `frontend/` | No | 100% lines (`src/components/` 100%; fails below 70%) |
| `npm run lint` | both | No | No warnings or errors (exit code 0) |

```bash
cd backend && npm test && npm run test:coverage && npm run lint
cd frontend && npm test && npm run test:coverage && npm run lint
```
- **How the backend tests run without a database:** `jest.mock('../db')` swaps the MySQL pool for a fake whose
  answers each test chooses. The tests also check the exact SQL and `?` values sent to it, which proves user input
  never ends up inside the SQL text.
- **Coverage report:** a table in the terminal, plus a clickable page at `backend/coverage/index.html` and
  `frontend/coverage/index.html` (the `coverage/` folders are ignored by Git).
- **Hidden warnings:** Jest hides console output when it runs several files. To check for warnings run
  `npx jest --verbose` (expected: no `console.error` / `console.warn` lines).
- Run lint and tests in both folders before every merge.

---

## 🌿 Git workflow

- `main` — the released, working version. Only updated by a release pull request from `develop`.
- `develop` — the next release, and GitHub's default branch. Every feature branch starts from `develop` and is
  merged back by a pull request (**base: develop**).
- Branch names: `feat/…`, `fix/…`, `refactor/…`, `test/…`, `docs/…`, `chore/…`, e.g. `test/backend-mocks`.
- Commit messages: `type(scope): description`, e.g. `test(backend): add route tests with a mocked database pool`.
- Every pull request uses [the template](.github/pull_request_template.md): What / Why / How I tested / Checklist.

---

## 📡 API Reference

Base URL: `http://localhost:5000/api` (through the frontend: `http://localhost:3000/api`) · All responses are JSON.

| Method | Endpoint | What it does | Status codes |
|---|---|---|---|
| GET | `/health` | Checks the API can reach the database | 200, 500 |
| GET | `/properties` | Searches properties with filters, sorting and pagination | 200, 400, 500 |
| GET | `/properties/:id` | One property by listing ID | 200, 400, 404, 500 |
| GET | `/properties/:id/openhouses` | A property's open houses, earliest first | 200, 400, 404, 500 |
| any | any other path | Unknown route | 404 |

### `GET /health`
```bash
curl http://localhost:5000/api/health
```
**200**
```json
{ "status": "ok", "database": "connected" }
```
**500** — MySQL can't be reached (e.g. the container is stopped):
```json
{ "status": "error", "database": "disconnected", "message": "connect ECONNREFUSED 127.0.0.1:3306" }
```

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
| `offset` | `40` | Results to skip (default 0) — page N = `offset=(N−1)×limit`, so `offset=40&limit=20` is page 3 |
| `sortBy` | `L_SystemPrice` | `L_SystemPrice` (price), `ListingContractDate` (date listed), `LM_Int2_3` (sqft), `L_Keyword2` (beds). Default `ListingContractDate` |
| `sortOrder` | `desc` | `asc` (low → high) or `desc` (high → low). Default `desc` |

All parameters are optional; empty ones are ignored. Filters combine with AND.
```bash
curl "http://localhost:5000/api/properties?city=Mountain%20House&beds=5&limit=1"
```
**200**
```json
{
  "total": 16,
  "limit": 1,
  "offset": 0,
  "results": [
    { "L_ListingID": "1189442018", "L_Address": "434 W San Juan Dr", "L_City": "Mountain House",
      "L_SystemPrice": 999999, "L_Keyword2": 5, "LM_Dec_3": "3.0", "...": "all 126 columns" }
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
No matches is still **200**: `{ "total": 0, "limit": 20, "offset": 0, "results": [] }`.
- Results are always in a stable order: homes with the same value are ordered by `id` as a tie-breaker, so pages
  never repeat or skip a home.
- `sortBy` must be one of the 4 columns above (a whitelist): column names can't be sent as `?` values.

**400** — the message says what's wrong; the database isn't queried:
| Request | Response |
|---|---|
| `?minPrice=abc` | `{ "error": "minPrice must be a valid non-negative number" }` |
| `?maxPrice=-1` | `{ "error": "maxPrice must be a valid non-negative number" }` |
| `?minPrice=900000&maxPrice=100000` | `{ "error": "minPrice cannot be greater than maxPrice" }` |
| `?beds=2.5` | `{ "error": "beds must be a valid non-negative integer" }` |
| `?baths=-1` | `{ "error": "baths must be a valid non-negative number" }` |
| `?limit=500` | `{ "error": "limit must be an integer between 1 and 100" }` |
| `?offset=-5` | `{ "error": "offset must be a non-negative integer" }` |
| `?sortBy=price` | `{ "error": "sortBy must be one of: L_SystemPrice, ListingContractDate, LM_Int2_3, L_Keyword2" }` |
| `?sortOrder=up` | `{ "error": "sortOrder must be asc or desc" }` |

**500** — database error: `{ "error": "Internal Server Error" }` (details only in the server log).

### `GET /properties/:id`
`:id` is the **listing ID** (`L_ListingID`): digits only, up to 20 characters.
```bash
curl http://localhost:5000/api/properties/1118381441
```
**200**
```json
{ "L_ListingID": "1118381441", "L_Address": "349 E Gobind Blvd", "L_City": "Mountain House",
  "L_Zip": "95391", "L_SystemPrice": 1122426, "L_Keyword2": 5, "LM_Dec_3": "4.0",
  "L_Status": "Active", "...": "126 fields in total" }
```
| Status | Request | Response |
|---|---|---|
| **400** | `/properties/abc123` | `{ "error": "Invalid listing ID. It must contain only digits (max 20 characters)." }` |
| **404** | `/properties/999999999` | `{ "error": "No property found with listing ID 999999999. Check the ID and try again." }` |
| **500** | (database error) | `{ "error": "Internal Server Error" }` |

### `GET /properties/:id/openhouses`
```bash
curl http://localhost:5000/api/properties/1118381441/openhouses
```
**200** — sorted by `OH_StartDate`, then `OH_StartTime`:
```json
[
  { "id": 7062, "L_ListingID": "1118381441", "OH_StartDate": "2026-09-20T07:00:00.000Z",
    "OH_StartTime": "13:00:00", "OH_EndTime": "16:00:00", "all_data": "{\"OpenHouseRemarks\": \"...\", ...}", "...": "..." }
]
```
A property with **no** open houses: **200** with `[]` (e.g. `/properties/1118422731/openhouses`).
| Status | Request | Response |
|---|---|---|
| **400** | `/properties/abc/openhouses` | `{ "error": "Invalid listing ID. It must contain only digits (max 20 characters)." }` |
| **404** | `/properties/999999999/openhouses` | `{ "error": "No property found with listing ID 999999999" }` |
| **500** | (database error) | `{ "error": "Internal Server Error" }` |

`all_data` is the original open house record as a JSON **string**; the open house remarks are inside it
(`OpenHouseRemarks`) and the frontend reads them with `JSON.parse`.

### Unknown routes and broken requests
- **404** `/api/nope` → `{ "success": false, "message": "Route /api/nope not found" }`
- **400** a request with broken JSON in its body → `{ "error": "Bad request" }`

---

## 🗄️ Database Schema

Database `rets`: two tables from the MLS data feed. Column names follow the RETS standard, so many aren't
self-explanatory.

### `rets_property` — one row per listing (55,212 rows, 126 columns, InnoDB)
| Column | Meaning |
|---|---|
| `id` | Internal row number (primary key); used as the sort tie-breaker |
| `L_ListingID` | The listing's public ID (e.g. `1118381441`) — the API's `:id` |
| `L_Address`, `L_City`, `L_State`, `L_Zip` | Street address, city, state, ZIP code |
| `L_SystemPrice` | Asking price in dollars |
| `L_Keyword2` | Number of bedrooms |
| `LM_Dec_3` | Number of bathrooms (text, e.g. `"2.5"`) |
| `LM_Int2_3` | Living area in square feet |
| `ListingContractDate` | Date the home was listed (the "Newest" sort) |
| `L_Type_`, `L_Status` | Property type (e.g. `SingleFamilyResidence`), status (e.g. `Active`) |
| `YearBuilt`, `LotSizeAcres`, `LotSizeSquareFeet` | Year built, lot size |
| `LMD_MP_Latitude`, `LMD_MP_Longitude` | Map position (text); empty or `0` = unknown |
| `L_Remarks` | Description text |
| `L_Photos` | Photo URLs as JSON text, e.g. `["https://…/1.jpg", …]` (`""` = no photos) |

### `rets_openhouse` — one row per open house (13,433 rows, 13 columns, MyISAM)
| Column | Meaning |
|---|---|
| `id` | Internal row number (primary key) |
| `L_ListingID` | Which listing this open house is for |
| `OH_StartDate`, `OH_StartTime`, `OH_EndTime` | When it happens |
| `all_data` | The full original record as JSON text (includes `OpenHouseRemarks`) |

### How they link
```
rets_property.L_ListingID  1 ──────< many  rets_openhouse.L_ListingID
```
One property has zero, one or many open houses, matched by equal `L_ListingID` values. There is **no foreign key**
(MyISAM can't have one), so nothing stops an open house pointing at a listing that doesn't exist (see Known issues).

### Indexes
An index is like a book's index: MySQL jumps straight to matching rows instead of reading all 55,212.

| Index (`rets_property`) | Columns | Used for |
|---|---|---|
| `PRIMARY` | `id` | Row identity, tie-breaker |
| `idx_L_ListingID` | `L_ListingID` | `/properties/:id` and the open houses existence check (from the data import) |
| `idx_city_lower` | `LOWER(TRIM(L_City))` | City filter (matches how the API compares cities) |
| `idx_city_lower_price` | `LOWER(TRIM(L_City))`, `L_SystemPrice`, `id` | City filter + price sort |
| `idx_zip` | `L_Zip` | ZIP filter |
| `idx_price` | `L_SystemPrice` | Price filters, price sort |
| `idx_beds`, `idx_baths` | `L_Keyword2` / `LM_Dec_3` | Beds / baths filters, "Most beds" sort |
| `idx_price_beds_baths` | `L_SystemPrice`, `L_Keyword2`, `LM_Dec_3` | Fast `COUNT(*)` for number filters (covering index) |
| `idx_sort_newest` | `ListingContractDate`, `id` | "Newest" sort (the home page) |
| `idx_sort_sqft` | `LM_Int2_3`, `id` | "Largest sqft" sort |
| `idx_city`, `idx_city_price` | `L_City` / `L_City`, `L_SystemPrice` | Week 3 indexes (now mostly replaced by `idx_city_lower*`) |

The table above lists the 11 indexes from `backend/sql/indexes.sql` plus `PRIMARY` and `idx_L_ListingID`.
The data import also created `idx_L_City`, `idx_L_Zip`, `idx_L_DisplayId`, `idx_rets_property_type` and a
full-text index `ft_remarks`. `rets_openhouse` has `PRIMARY (id)`, `idx_L_ListingID`, `idx_L_DisplayId`,
`idx_OpenHouseDate` and `idx_rets_openhouse_listingdate`.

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
- [x] **Week 11** — Testing and documentation: backend tests with a mocked database pool (run without Docker; real-database tests in `npm run test:integration`), `npm run test:coverage` in both folders (backend routes 80% → 100% lines, frontend components 100%), WHY comments in the tricky code, README rewrite ([notes](docs/week-11.md))
- [ ] **Week 12**

The detailed command log from Weeks 1–3 is in [docs/milestone-log.md](docs/milestone-log.md).

---

## ⚠️ Known Issues and Future Improvements

**Data**
- **Orphan open houses:** 1,322 open houses point to listing IDs that aren't in `rets_property`.
- **Duplicate listing IDs:** 3 listing IDs appear twice in `rets_property` (identical copies); `/properties/:id`
  uses `LIMIT 1`, but a search can show both copies.
- **Odd values at the top of sorted lists:** e.g. a $100 and a $400,000,000 price, 236,022 sqft, 52 beds —
  probably data entry errors.
- **Square meters:** 7 listings store living area in square meters; the cards show the number as sqft.
- **Photos:** 211 properties have no photos (`L_Photos` is `""`). Many old photo links are dead (on page 1,
  157 of 552 returned 404). The carousel and gallery skip broken photos and show "No photo available" if none work.
- **Map locations:** 786 homes have no coordinates ("Map not available for this property"); a few are impossible
  (hidden) or plausible-but-wrong (e.g. a point in Cyprus), which code can't detect.
- **Dates** come back as UTC timestamps (e.g. `2026-09-20T07:00:00.000Z`) instead of plain dates.
- `rets_openhouse` uses the older **MyISAM** storage engine: no transactions and no foreign keys.

**App**
- **Back from a detail page** returns to listings page 1: page, filters and sort aren't kept in the address.
- **Keyboard ← / →** work in the lightbox, but not on the gallery itself.
- **Grammar:** a property with 1 bathroom shows "1 baths".
- **Min price > max price** is only checked by the server (400 shown in red); the form doesn't check it first.
- **Error responses** use slightly different shapes (`{ error }` vs `{ success, message }` for unknown routes), and
  `/api/health` returns the raw database error message.
- **PropTypes aren't checked in the browser:** React 19 removed that check; `components/propTypes.test.jsx`
  checks them instead.

**Database and tests**
- **Indexes are required for speed:** without `indexes.sql`, sorting and some searches take 1–5 seconds.
- **Duplicate indexes:** `idx_L_City` = `idx_city` and `idx_L_Zip` = `idx_zip` (wasted space, nothing breaks).
- **Integration tests** (`npm run test:integration`) need the real data and rely on known listings
  (e.g. `1118381441`); the normal `npm test` doesn't.
- **Not covered by automatic tests:** the hover effect, the real Google map (tests use a fake key) and
  thumbnail-strip scrolling (Jest can't scroll). Checked by hand in Chrome.
- **`npm audit` warnings:** mostly from the old **nodemon 1.14.10** in the backend; a few from the frontend's
  test packages (development only).

**Git history**
- **Early commits went straight to `main`:** 5 commits (6–14 Oct 2026, Week 3 code and README edits) were pushed
  to `main` without a pull request, before pull requests were used.
- **PRs #1–#15 targeted `main`:** `develop` wasn't used before Week 10.
- **PRs #16, #17 and #18 went into `main` by mistake** (GitHub's default branch was still `main`). `develop` was
  fast-forwarded each time, so nothing was lost; the default branch is now `develop`.

**Future improvements**
- Clean the data: odd price / sqft / beds values, orphan open houses, duplicate listings; convert
  `rets_openhouse` to InnoDB and add a foreign key; drop the duplicate indexes.
- Return plain dates (`dateStrings` option in `db.js`).
- One consistent error format; hide internal error details in `/api/health`.
- Check min price > max price in the filter form before calling the API.
- Put the filters, sort and page in the URL (e.g. `?city=Irvine&sort=price-desc&page=3`) so a search can be shared
  and Back returns to the same page.
- Refresh photo links from the data provider; flag suspicious map coordinates.
- Keyboard ← / → on the gallery, not only in the lightbox.
- Upgrade nodemon to clear the `npm audit` warnings.
- A separate test database for the integration tests.
