# SeatFinder

SeatFinder is a private homelab tool for comparing cinema showings by format, availability, and seat geometry.

The repository contains a Vite + React interface and an Express/Playwright scan service. Type any film title, choose one or more Vue cinemas from the searchable directory or use browser location, set the group size, and create a live scan. The UI keeps the saved Dune data as a preview when no scan has been started.

## Run locally

```bash
npm install
npm run dev
```

In a second terminal, run the local scan API and worker:

```bash
npm run dev:server
```

Create a production build with:

```bash
npm run build
```

Run the seat-ranking checks with:

```bash
npm test
```

The production container builds the UI, installs Chromium for the Vue worker, serves both the app and API on port `8787`, and persists scan history in `/data`:

```bash
docker compose up --build -d
```

## Product direction

The UI is a light, paper-toned screening board for late-night cinema planning. The scan recipe, ranked showing list, and seat map form one decision surface. Format is treated as a first-class filter because a seat score is normalized per auditorium and should not be compared blindly across IMAX, Laser, and standard screens.

## Service boundary

The browser calls `server/index.js` for film search, cinema discovery, and scan jobs. `server/vue-scanner.js` opens Vue venue/film pages, extracts bookable sessions, visits each booking page for the seat map, and returns showings to the shared ranking logic in `src/ranking.js`. `server/locations.js` provides the searchable Vue directory and distance sorting for browser coordinates. `src/data.js` is only the offline preview dataset.

The Vue site can change its markup or require an additional booking step. The worker records those cases as scan warnings instead of inventing seat availability; update the selectors in `server/vue-scanner.js` when Vue changes its booking UI.
