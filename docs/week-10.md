# Week 10 — Git workflow and code organization

## Goal
Work like a team: every change on its own branch, every branch reviewed through a pull request (PR) into
`develop`, and `main` only updated by a release PR. Also tidy the code: PropTypes on every component, a clear
folder structure, no unused files or code, proper log levels, and lint in both folders.

| # | Task | Status |
|---|---|---|
| 1 | Sync `develop` with `main` | ✅ |
| 2 | `refactor/proptypes`: PropTypes for every component | ✅ PR #16 (merged into `main` by mistake, see below) |
| 3 | `refactor/cleanup`: folders, unused files, logging, backend lint | ✅ PR #17 (merged into `main` by mistake, see below) |
| 4 | `docs/week-10`: these notes + README | ✅ PR #18 (merged into `main` by mistake, see below) |
| 4b | `docs/week-10-pr-fixes`: correct these notes after PR #18 | ✅ PR into `develop` (the first one done as planned) |
| 5 | Release PR `develop` → `main` | ✅ |

### Words to know
| Word | Meaning |
|---|---|
| **Branch** | A separate line of work, like a draft copy of the project. |
| **`main`** | The finished, working version. Only releases go here. |
| **`develop`** | The "next release" being put together. Feature branches are merged here first. |
| **Feature branch** | A short-lived branch for one job, e.g. `refactor/cleanup`. Starts from `develop`. |
| **Pull request (PR)** | A request to merge one branch into another, where the change can be reviewed first. |
| **Base / compare** | On GitHub: base = the branch that receives the change, compare = the branch with the change. |
| **Fast-forward** | Moving a branch forward to a newer commit that already contains it. No new commit, nothing rewritten. |
| **Force-push** | Overwriting history on GitHub. Not allowed: it can delete other people's work. |
| **Conventional commit** | A message like `type(scope): description`, e.g. `fix(backend): …`. Types: feat, fix, refactor, test, docs, chore. |
| **Lint** | A tool that reads the code and points out mistakes and bad habits without running it (we use oxlint). |
| **PropTypes** | A list of the props a component expects and their types, e.g. `onChange: PropTypes.func.isRequired`. |

## Branch diagram
How Week 10 is meant to work (feature branches → `develop` → release to `main`):
```
main     ──●───────────────────────────────────────────────●──  (release PR: "Week 10: Git workflow…")
            \                                             /
develop      ●──────●────────────●─────────────●─────────●
              \    /  \         /  \           /
               ●──●    ●──●──●─●    ●──●──●───●
       refactor/proptypes  refactor/cleanup   docs/week-10
```
What really happened this week:
```
main     ──● PR#15 ──● PR#16 ──● PR#17 ──● PR#18 ───────────────────● release PR
              │         │         │         │                       ↑
develop  ─────●(ff)─────●(ff)─────●(ff)─────●(ff)── ● docs fix PR ──┘
              ↑         ↑         ↑         ↑         (into develop)
          Task 1     fixed by fast-forward after each accidental merge into main
```
(ff = fast-forward: `develop` moved up to `main`'s commit; no force-push, no history rewritten.)

## Feature branches and pull requests
| Branch | What it did | PR | Merged into |
|---|---|---|---|
| `refactor/proptypes` | prop-types package, PropTypes on all 10 components, a PropTypes test | #16 | `main` ⚠️ (then `develop` fast-forwarded) |
| `refactor/cleanup` | `env.js` → `utils/`, removed unused files, console.info/warn, backend lint | #17 | `main` ⚠️ (then `develop` fast-forwarded) |
| `docs/week-10` | These notes, README update, removed the Vite template README | #18 | `main` ⚠️ (then `develop` fast-forwarded) |
| `docs/week-10-pr-fixes` | Corrected these notes and the README after #18 | this PR | `develop` ✅ |
| `develop` → `main` | Release: "Week 10: Git workflow and code organization" | release PR | `main` |

Earlier branches (Weeks 4–9) for reference: `week-4` #1, `docs/readme` #3, `restructure` #4, `week-5` #5,
`fix/guide-tooling` #6, `week-6` #7, `week-7` #8, `docs/week-7-demo` #9, `week-8` #10, `docs/week-8-readme` #11,
`week-9` #12, `docs/rename-questions-heading` #13, `chore/pr-template` #14, `docs/week-9-notes-fixes` #15.
(There is no PR #2 in the history.)

## Honest note: what went to `main` directly
- **Early commits, straight to `main` (no PR):** 5 commits from before we used pull requests:
  `5bad37e` Complete Week 3 (2026-10-06), `27072db` Initialize README (10-06), `8fccfa2` Enhance README (10-07),
  `4326dee` Update README with Week 2 and 3 (10-07), `9bd7dcc` docs(readme): close unclosed code blocks (10-14).
- **PRs #1–#15 targeted `main`:** before Week 10 we didn't use `develop` yet. That includes **#14** (PR template)
  and **#15** (Week 9 notes fixes), which is why Task 1 had to bring them into `develop`.
- **PRs #16, #17 and #18 were meant for `develop` but were merged into `main`:** GitHub's "new pull request" page
  (and the yellow "Compare & pull request" button) starts on the default branch, which was still `main`, and the
  base wasn't changed. Each time, `develop` was fast-forwarded
  to `main`, so both branches have the same code and nothing was lost or rewritten. Undoing the merges would have
  needed a force-push (not allowed) or extra revert commits on `main`.
- **Fix (done after #18):** GitHub's default branch is now `develop` (Settings → General → Default branch), so new
  PRs start on `develop` and only the release PR needs `main` chosen by hand. `docs/week-10-pr-fixes` was the first
  PR merged into `develop` as planned.
- Since Week 10, no commit has been pushed to `main` directly; everything went through a PR.

## What we built and why

### Task 1 — Sync `develop` with `main`
`develop` (386a24a) was behind `main` (cd63e80, PRs #14 and #15). Because `develop` had no commits of its own,
`git merge --ff-only main` just moved it forward. `--ff-only` means "stop if this would need a merge commit",
so it can never surprise us.

### Task 2 — PropTypes (`refactor/proptypes`, PR #16)
- Installed `prop-types` and added a `propTypes` block to all 10 components (PropertyCard, OpenHouses,
  Pagination, PhotoLightbox, PropertyFilters, PropertyImageCarousel, PropertyImageGallery, PropertyMap,
  SortDropdown, ErrorBoundary). Pages (ListingsPage, PropertyDetailPage) and App take no props.
- **PropertyCard** describes every field it uses: `L_ListingID` (required text), address/city/state/photos (text),
  and price/beds/baths/sqft as **number or text**, because MySQL sends some numbers as text (baths `"2.0"`).
- **SortDropdown** only accepts the 5 real option values: `PropTypes.oneOf(SORT_OPTIONS.map(o => o.value))`.
- ⚠️ **React 19 no longer checks propTypes by itself** (it was removed in React 19), so a wrong prop would never
  show a warning in the browser. That's why `components/propTypes.test.jsx` checks them directly with
  `PropTypes.checkPropTypes`, using props shaped like real API data, and also proves a wrong prop *is* reported.
- **Bug found by that test:** `PropTypes.node` (prop-types 15.8) doesn't recognise React 19 elements and wrongly
  warned about `<ErrorBoundary>`'s children. ErrorBoundary now lists object/array/string/number/bool instead.

```js
// SortDropdown.jsx — "value must be one of the sort options, and onChange must be a function"
SortDropdown.propTypes = {
  value: PropTypes.oneOf(SORT_OPTIONS.map((option) => option.value)).isRequired,
  onChange: PropTypes.func.isRequired,
};
```

### Task 3 — Cleanup (`refactor/cleanup`, PR #17)
- **Folders:** `src/env.js` → `src/utils/env.js`. `src/` now has only `api/`, `components/`, `pages/`, `hooks/`,
  `utils/` plus the 3 entry files every Vite app has (`main.jsx`, `App.jsx`, `index.css`). The Jest mock path in
  `jest.config.js` was updated so tests still swap `env.js` for the fake key.
- **Unused files removed:** `src/assets/` (hero.png, react.svg, vite.svg), `public/icons.svg`, the `lucide-react`
  package (never imported) and, in this PR, `frontend/README.md` (Vite's unchanged template README).
- **Commented-out code / unused imports:** searched; none found. Lint found one unused parameter (below).
- **Logging:** normal request lines and "Server listening" use `console.info`; SLOW requests use `console.warn`;
  errors stay `console.error`. Warnings and errors go to a different output (stderr), so they can be shown alone.
  (Like sorting post into "normal" and "urgent" trays.)
- **Backend lint:** added oxlint (same tool as the frontend) with `npm run lint` and `backend/.oxlintrc.json`
  (Node + Jest rules). It found and we fixed:
  - `next` unused in the error handler → renamed `_next`. Express only treats a function as an error handler if it
    has **4 parameters**, so it can't be deleted; the `_` tells the linter "unused on purpose".
  - `expect` inside an if/else in the sort test helper → now compares the list with a sorted copy of itself
    (one check, no branch that could be skipped).

### Task 4 — Docs (`docs/week-10`, PR #18, and `docs/week-10-pr-fixes`)
These notes, the README (progress, folder structure, `npm run lint`, Git workflow) and the template README removal.
PR #18 also went to `main`; after `develop` was fast-forwarded, `docs/week-10-pr-fixes` corrected these notes
and was merged into `develop`, so the release PR had a real change to carry into `main`.

## How we tested
| Check | Result |
|---|---|
| `npm run lint` — frontend / backend | exit 0 / exit 0 |
| `npm test` — frontend | 257/257 (13 new PropTypes tests) |
| `npm test` — backend | 25/25 |
| `npx jest --verbose` — console warnings | 0 in both |
| `vite build` after moving `env.js` | built OK |
| New backend on a spare port (curl) | health, sort, detail, open houses all 200; request lines on info output, nothing on warn |
| Frontend dev server | loads `/src/utils/env.js` |
| `.env` files tracked by Git | 0 |

## Problems we hit
| Problem | Cause | Fix |
|---|---|---|
| `gh` (GitHub CLI) not installed | No Homebrew on this Mac | PRs created and merged on the GitHub website |
| PRs #16, #17 and #18 merged into `main` | GitHub's PR page starts on the default branch (`main`) | Fast-forwarded `develop` each time; default branch changed to `develop` |
| PropTypes never warn in the browser | React 19 removed propTypes checking | Test with `PropTypes.checkPropTypes` |
| `PropTypes.node` rejected real children | prop-types 15.8 doesn't know React 19 elements | Explicit list of allowed types |
| Lint: unused `next` | Express needs 4 parameters for error handlers | `_next` |
| Lint: conditional `expect` | if/else inside the test helper | Compare with a sorted copy |

## Acceptance criteria — what to say
- **5+ conventional commits:** "Every Week 10 commit uses `type(scope): description`, e.g.
  `refactor(frontend): move env.js into utils/` and `fix(backend): fix lint warnings…` — more than 10 in total."
- **3+ feature branches merged into develop:** "`refactor/proptypes`, `refactor/cleanup`, `docs/week-10` and
  `docs/week-10-pr-fixes` all reached `develop`. Honestly, the first three were merged into `main` by mistake and
  `develop` was fast-forwarded; only `docs/week-10-pr-fixes` went through a PR into `develop` as planned."
- **No new commits directly to main:** "Nothing was pushed to `main` directly — every change went through a PR.
  But PRs #16, #17 and #18 targeted `main` instead of `develop`; I've changed the default branch so it won't happen again."
- **PR template exists:** "`.github/pull_request_template.md` fills every new PR with What / Why / How I tested /
  Screenshots / Checklist."
- **PropertyCard has PropTypes for all props:** "Its one prop, `property`, is described field by field; and since
  React 19 doesn't check PropTypes any more, a test checks them for every component."
- **Folders api/, components/, pages/, hooks/, utils/:** "`src/` contains only these five folders plus the three
  standard entry files; `env.js` moved into `utils/`."
- **npm run lint passes in both folders:** "The backend had no lint before; I added oxlint and fixed its two warnings.
  Both folders exit with 0."
- **No console.log, commented-out code or unused imports:** "The backend logs with info/warn/error levels; a search
  and the linter found no commented-out code or unused imports."
- **All tests pass, app works:** "257 frontend and 25 backend tests pass with no warnings, and I checked listings,
  filters, sort, pagination, the detail page, map and lightbox in the browser."

## Every folder and file (one line each)
**Root**
- `.github/pull_request_template.md` — the form every new PR starts with (What / Why / How I tested / Checklist).
- `.gitignore` — keeps `.env`, `node_modules/` and `.DS_Store` out of Git for every folder.
- `README.md` — setup, API reference, progress and known issues.
- `docs/` — weekly notes: `week-1.md` … `week-10.md`, `milestone-log.md` (Weeks 1–3 command log), `images/` (screenshots).

**`backend/`** — the Express API
- `server.js` — starts the app on port 5000.
- `app.js` — builds the app: request logger, CORS, routes, 404 and error handlers.
- `db.js` — MySQL connection pool; reads settings from `.env`.
- `middleware/requestLogger.js` — one line per request with ms; SLOW (warn) over 500 ms; CLOSED if the client left.
- `routes/properties.js` — `/api/properties` search, detail and open houses, with input checks and the sort whitelist.
- `sql/indexes.sql` — database indexes for filters, sorting and counting; safe to run again.
- `__tests__/properties.test.js` — Supertest tests for every endpoint (real database).
- `__tests__/requestLogger.test.js` — logger tests with a pretend request and clock.
- `.oxlintrc.json` — lint rules (Node + Jest).
- `.env.example` — template for `.env` (placeholders only).
- `package.json` / `package-lock.json` — packages and scripts (`start`, `dev`, `test`, `lint`) / exact versions.

**`frontend/`** — the React app
- `index.html` — the one HTML page React draws into.
- `vite.config.js` — dev server on port 3000 and the `/api` proxy to the backend.
- `jest.config.js` — test settings: pretend browser, CSS and `env.js` stand-ins.
- `jest.setup.js` — adds page checks like `toBeInTheDocument()`.
- `babel.config.cjs` — lets Jest read JSX (Vite doesn't use it).
- `.oxlintrc.json` — lint rules (React hooks).
- `.env.example` — template for `frontend/.env` (Google Maps key).
- `.gitignore` — Vite's ignore list (logs, build output).
- `package.json` / `package-lock.json` — packages and scripts (`dev`, `build`, `lint`, `test`) / exact versions.
- `public/favicon.svg` — the browser tab icon.
- `test/envMock.js` — fake Google Maps key for tests.
- `test/styleMock.js` — empty stand-in for CSS files in tests.
- `test/textEncoder.js` — adds TextEncoder, which React Router needs, to Jest's pretend browser.
- `src/main.jsx` — starts React inside the router.
- `src/App.jsx` — the routes (`/`, `/property/:id`, not found) inside the Error Boundary.
- `src/index.css` — styles for the whole app.
- `src/api/client.js` — every call to the backend, with clear error messages (+ `client.test.js`).
- `src/components/` — reusable pieces of the screen, each with its `.css` and `.test.jsx`:
  - `PropertyCard` — one home on the listings grid.
  - `PropertyFilters` — the search form with Search / Clear Filters.
  - `SortDropdown` — the "Sort by" menu.
  - `Pagination` — page buttons with "…".
  - `PropertyImageCarousel` — photos with arrows on each card.
  - `PropertyImageGallery` — main photo + thumbnails on the detail page.
  - `PhotoLightbox` — full-screen photo viewer.
  - `PropertyMap` — Google map and Get Directions.
  - `OpenHouses` — open house dates, times and remarks.
  - `ErrorBoundary` — friendly screen instead of a blank page if something crashes.
  - `propTypes.test.jsx` — checks every component's PropTypes (React 19 doesn't).
- `src/pages/ListingsPage.jsx` — the home page: filters, sort, grid, pagination (+ `.css`, `.test.jsx`).
- `src/pages/PropertyDetailPage.jsx` — one home at `/property/:id` (+ `.css`, `.test.jsx`).
- `src/hooks/usePhotoList.js` — shared photo logic: which photo shows, skipping broken links.
- `src/utils/env.js` — reads the Google Maps key from `frontend/.env`.
- `src/utils/property.js` — safe formatting (price, sqft, address) and photo parsing (+ test).
- `src/utils/filters.js` — the empty filter form and removing blank filters (+ test).
- `src/utils/pagination.js` — which page numbers to show (+ test).
- `src/utils/sort.js` — the 5 sort options and what each asks the backend for (+ test).

## Questions
- **Why `develop` and `main`?** → `main` always works; `develop` collects finished features until a release.
- **Why did the PRs go to `main`?** → GitHub starts every new PR on the default branch, and that was `main`.
- **Why not undo the merges into `main`?** → It needs a force-push (could delete work) or revert commits (more commits on `main`). Fast-forwarding `develop` kept both correct with no rewriting.
- **Why add PropTypes if React 19 ignores them?** → They document each component's props, and our test still checks them.
- **Why `_next` if it's unused?** → Express recognises error handlers by their 4 parameters.
- **Why console.info / console.warn instead of console.log?** → Levels: warnings and errors go to a separate output and can be filtered.
- **Why oxlint in the backend?** → Same tool as the frontend: one set of habits, and it's very fast.
- **Why is `env.js` in `utils/`?** → It's a small helper that reads settings; `utils/` is for small non-React helpers.

## Still to do / ask
- ~~Set GitHub's default branch to `develop`~~ — done after PR #18.
- Optional: install the GitHub CLI (`gh`) so PRs can be created from the terminal.
