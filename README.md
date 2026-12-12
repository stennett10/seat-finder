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

To use the same validated deployment path as the homelab pipeline:

```bash
./update.sh
```

The GitHub Actions workflow runs tests, the frontend build, and Compose validation on a GitHub-hosted runner. After those checks pass for `main`, it runs `update.sh` on a self-hosted runner labelled `homelab` and `seat-finder`. That runner must be installed on the Docker host and have permission to run Docker commands. Pull requests are intentionally not executed on the self-hosted runner.

## Product direction

The UI is a light, paper-toned screening board for late-night cinema planning. The scan recipe, ranked showing list, and seat map form one decision surface. Format is treated as a first-class filter because a seat score is normalized per auditorium and should not be compared blindly across IMAX, Laser, and standard screens.

## Service boundary

The browser calls `server/index.js` for film search, cinema discovery, and scan jobs. Live scans default to Vue's authenticated JSON catalogue, venue directory, session-group, and seat endpoints. The default search covers the next three available showing days and applies the selected format before requesting seat maps; a bounded concurrent worker returns partial results at a 4.5-second budget. `src/locations.js` is the shared searchable Vue venue directory. `src/data.js` is only the offline preview dataset.

If the JSON scan cannot produce a usable result, the UI offers an explicit web page scraping retry. Page scraping is not used automatically because it is substantially slower and less predictable than the validated JSON path.

The Vue JSON endpoints are browser-facing rather than documented partner APIs, so the worker validates response status and payload shape and keeps contract tests for the fields used by ranking. If Vue changes those endpoints, the worker should warn or omit the affected session instead of inventing dates or times.

The Vue site can change its markup or require an additional booking step. The worker records those cases as scan warnings instead of inventing seat availability; update the selectors in `server/vue-scanner.js` when Vue changes its booking UI.
