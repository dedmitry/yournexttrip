# CLAUDE.md

This file provides guidance to Claude Code (claude.ai/code) when working with code in this repository.

## Project

YourNextTrip — a client-only trip planner PWA (React 18 + TypeScript + Webpack 5 + Tailwind 3). There is no backend: all data lives in the browser's IndexedDB. Deployed to Netlify from `dist/` (SPA redirect `/* → /index.html` in `netlify.toml`).

## Commands

```bash
npm start            # dev server on :3000 (HMR, historyApiFallback)
npm run build        # production build → dist/ (hashed bundles + Workbox service worker)
npm run build:dev    # development build
npm run type-check   # tsc --noEmit — the only static check; there is no linter or test suite
```

Babel (not `tsc`) transpiles during the build, so type errors do **not** fail `npm run build`. Run `npm run type-check` to catch them; it currently passes with zero errors, so keep it that way.

## Architecture

**Routing** (`src/App.tsx`): `/` → `pages/Main`, `/trip/:id` → `pages/TripDetails`, `*` → 404.

**Startup flow** (`pages/Main`): shows `Preloader` once (flag `trip_planner_loading_seen` in localStorage), then `Welcome` if the DB has never been opened, else `MyTrips`. "DB exists" is tracked by the localStorage flag `ynt_db_initialized`, not by inspecting IndexedDB.

**Persistence** (`src/utils/storage.ts`): IndexedDB `yournexttrip`, store `trips`, keyPath `id`. Trip ids are `Date.now()` numbers. `editTrip` shallow-merges updates but deep-merges `meta`. If the `Trip` shape changes in a breaking way, bump `DB_VERSION` and handle migration in `onupgradeneeded`.

**Data model** (`src/types/trip.ts`): a `Trip` is `{ id, meta, stops, checklist, notes }`. Stops have a `type` (`transit | stay | place | food`) and a free-form `subtype`; per-type subtypes, icons, and colors live in `STOP_TYPE_CONFIG` / `getSubtypes()` in `src/lib/config.ts`.

**TripDetails page** owns the whole `Trip` in a single state object and passes slice updaters (`updateStops`, `updateChecklist`, `updateNotes`) down to the tab components (`tab-planner`, `tab-checklist`, `tab-notes`) and `section-summary`. A debounced (600 ms) effect autosaves the whole trip to IndexedDB on every change; tabs never call storage directly. The page has explicit load states (`loading | ready | notFound | invalidLink`) and autosaves only in `ready`, so a missing trip or a bad share link never writes to the DB. Before deleting or switching to a copy, call `flushSave` so a pending autosave can't resurrect the deleted trip or drop unsaved edits. Deleting navigates to `/` with `state.deletedTrip`; My Trips reads it to show the Undo toast. Trip ids are creation timestamps, and My Trips lists newest first by id.

**Sharing** (`src/utils/tripShare.ts`): the whole trip travels in the URL fragment, `/trip/shared#trip=2.<data>` (the fragment never reaches the server, so server URL limits don't apply). Format v2 packs the trip into positional arrays (stop type, subtype and status as list indexes, trailing empty values dropped, no ids), then compresses it with `CompressionStream("deflate-raw")` and encodes it as base64url. TripDetails decodes it, saves a copy with a new id and a "(shared)" suffix, and redirects to `/trip/<newId>`. Older `?trip=` links in the legacy lz-string format (v1) still decode. Encoding and decoding are async. The Share action opens `components/ShareDialog`, which builds the link once on open and shows it with a QR code (`qrcode-generator`) and a Copy button. Copying from that button is a plain user click, so Safari's clipboard rules are satisfied. **The v2 array positions and the `STOP_TYPES`/`STATUSES`/subtype lists are a wire format: only append to them, never reorder or remove, or existing links will decode wrongly. When you add a field to `Trip`/`TripStop`/`CheckItem`/`Note`, append it to both `packV2` and `unpackV2`, with a default.**

**Alternatives** ("choose one" options): stops on the same day with the same non-zero `TripStop.group` are options; `chosen` marks the picked one (none = undecided). Counts treat a group as one stop (`countedStops()` in `utils/tripSummary.ts`, `countedItems()` in the planner). Budgets are ranges: a decided group adds its chosen option, an undecided one its cheapest option to the minimum and its most expensive to the maximum (`budgetRange()`/`formatBudgetRange()`, planner `dayCost()`), shown like "$50–70". The planner runs `normalizeGroups()` on every update: a group left with one option becomes an ordinary stop, and an option moved to another day leaves its group.

**Status** is derived from the dates by `getTripStatus()` in `utils/tripSummary.ts` (before start → planning, start to end → ongoing, after end → completed). Use it wherever a status is shown or filtered; `meta.status` is only the fallback for trips without dates.

**Backup** (`src/utils/backup.ts`): all backup UI is currently hidden (`SHOW_BACKUP_BUTTONS = false` in `pages/MyTrips`): the Export/Import buttons and "Restore from a backup" on the empty screen. Export downloads every trip as JSON (`{ app: "yournexttrip", version: 1, trips }`). Import normalizes each trip, filling defaults for missing fields, and skips ids that already exist, so an old backup never overwrites newer edits. If the `Trip` shape changes, update `normalizeTrip`; bump `FORMAT_VERSION` only for breaking changes.

**PWA**: the service worker is generated by `workbox-webpack-plugin` (GenerateSW) only in production builds and registered in `src/index.tsx` only when `NODE_ENV === "production"`. `components/InstallBanner` (top of My Trips and the trip page) uses `usePWAInstall`: it shows the browser's install prompt when there is one (so it never appears under `npm start`), and Home Screen instructions on iPhone/iPad, with a close button; it hides for good once closed (`ynt_install_banner_dismissed`) or once the app was installed from this browser (`ynt_app_installed`, set by `usePWAInstall`). Everything in `public/` (except `index.html`) is copied into `dist/`.

## Conventions and gotchas

- Star ratings everywhere use `components/Rating` (accessible radio group: one Tab stop, arrow keys/Home/End). `size="sm"` on trip cards, `size="lg"` on the trip page; give each instance a unique `label` when several are on one page.

- Rendering: list items are `React.memo` (`ActionCard`, `GapConnector`, `AddActionBlock` in the planner; `Item` on My Trips). Their callbacks take the item id or day as an argument and are created with `useStableCallback` (`src/hook/useStableCallback.ts`). Passing an inline arrow like `onOpen={() => setSel(it.id)}` to them silently brings back a full-list re-render on every keystroke.

- Path aliases are defined twice — in `tsconfig.json` `paths` and in `webpack.config.js` `resolve.alias`. Keep them in sync when adding one. Both `@/x` and `@x/...` forms are used throughout.
- The `@hooks` alias points to `src/hooks`, but the actual folder is `src/hook/` (import `usePWAInstall` via `@/hook/...`).
- Styling is mixed: Tailwind classes plus inline style objects built from the design token object `t`. `t` exists in both `src/lib/styles.ts` and `src/lib/config.ts` with slightly different values; `lib/styles.ts` also exports shared `inputStyle`, `saveBtnStyle`, `cancelBtnStyle`.
- The codebase mixes `.tsx` and `.jsx` files (pages `Main`, `Welcome`, `Preloader`, `404`, and `TripAdvices` are JSX). `allowJs` is on so TS can import them; they are not type-checked themselves. Files containing JSX must use `.tsx`, not `.ts`.
- Country flags (`components/CountryFlags`) come from `utils/detectCountry.ts`: offline, English-only matching of country names (`Intl.DisplayNames`), aliases, places and US states in the trip title and stops. Nothing is stored on the trip; flags are derived on render.
- `/?show` forces the Welcome page even when trips exist (handled in `pages/Main`).
- Unused/legacy: `src/lib/data.ts` (`INITIAL_TRIPS` sample data, with a different shape from `Trip`), and the empty `src/api/` folder. `axios` is installed but there is no API.
- `dist/` is gitignored build output (Netlify builds it); don't edit it by hand.
