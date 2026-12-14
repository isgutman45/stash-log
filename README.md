# Stash Log

A private, mobile-first PWA for logging cannabis strains and the effects of each session.

- Single user, no accounts, no backend, no analytics.
- All data stays on your device in IndexedDB. A strict Content-Security-Policy (`connect-src 'self'`) stops the built app from contacting any other server.
- Works offline once loaded, and can be added to your phone's home screen.

## Features

- **Quick log:** start a session in a few taps, save it, and come back later for onset/peak/duration and ratings. Open sessions stay on the home screen under "Needs follow-up".
- **Strains:** grower and breeder claims are always shown as "claimed, not tested". Strains can have photos, storage notes and an active/finished status. Six strains are pre-filled on first launch.
- **Blind mode:** pick 2–4 strains and the app assigns random codes A–D. A helper labels the containers, you log by code, then reveal and compare.
- **Views:** strain list (thumbnail plus averages), strain detail, side-by-side compare with bar charts, and history with filters.
- **Photos:** use the camera or library. Photos are resized on the device to max 1600 px JPEG (quality 0.8) with a 320 px thumbnail, and stored as blobs.
- **Backup:** full backup as a `.zip` (`data.json` plus photos as JPEGs), sessions exported as CSV, and import by merge or replace. The app shows your last backup date and reminds you monthly.

> **Clearing your browser's site data deletes everything.** Export a backup regularly and keep it somewhere safe.

## Run locally

Requires Node 20+.

```bash
npm install
npm run dev        # http://localhost:5173
npm test           # data-layer tests (Vitest + fake-indexeddb)
npm run build      # type-check + production build into dist/
npm run preview    # serve the production build
```

To try it on your phone over your local network:

```bash
npm run dev -- --host
```

The service worker (offline support) only registers in production builds. Browsers allow service workers only on HTTPS or localhost.

## Deploy to GitHub Pages

1. Push this folder to a GitHub repo on the `main` branch. On the free plan, Pages needs a public repo.
2. In the repo, open **Settings → Pages → Build and deployment** and set **Source: GitHub Actions**.
3. Push to `main`, or run the workflow from the **Actions** tab. `.github/workflows/deploy.yml` tests, builds with `BASE_PATH=/<repo-name>/`, and publishes `dist/`.
4. The app is served at `https://<your-username>.github.io/<repo-name>/`.

The code and the site URL are public, but your logs are not. They exist only in your phone's browser storage, and anyone else who opens the URL gets an empty copy of the app.

### Add to home screen

- **iPhone (Safari):** Share → Add to Home Screen. Safari can clear storage for websites you haven't used in 7 days, but Home Screen web apps are exempt. Open the app from the icon, not a Safari tab.
- **Android (Chrome):** ⋮ → Add to Home screen / Install app.

Each install has its own storage. A Safari tab and the home-screen app on the same iPhone do not share data. Use backup and import to move data between them.

## Project layout

```
src/db.ts          Dexie schema, types, CRUD, blind-code resolution
src/seed.ts        initial strains (added once, tracked by seedVersion)
src/stats.ts       rating averages (blank ratings are skipped, not counted as 0)
src/blind.ts       blind trials: random code assignment, reveal
src/backup.ts      zip backup export/import, CSV export
src/photos.ts      on-device resize + thumbnails
src/screens/       UI screens; src/components/ui.tsx shared controls
public/sw.js       offline cache for the app shell
tests/             data-layer tests
scripts/make-icons.cjs  regenerates PNG icons from public/icon.svg (needs Playwright)
```

## Notes on the data

- Ratings are 1–5. Higher means more of that quality. For **anxiety**, higher is worse. For **clean vs. foggy**, 5 is clean.
- Blind sessions count toward a strain's averages only after the trial is revealed.
- Deleting a strain keeps its sessions but unlinks them.
