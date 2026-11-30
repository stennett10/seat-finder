# SeatFinder

SeatFinder is a private homelab tool for comparing cinema showings by format, availability, and seat geometry.

The current repository contains a high-fidelity Vite + React MVP. It supports film search, multi-location selection, format filtering, a group-size control, and contiguous seat-group ranking with a visual seat map. The browser UI currently uses deterministic fixture data based on the saved Vue scans; the live scan worker and Vue scraper are still the next integration step.

## Run locally

```bash
npm install
npm run dev
```

Create a production build with:

```bash
npm run build
```

Run the seat-ranking checks with:

```bash
npm test
```

## Product direction

The UI is intentionally a dark, warm workspace for late-night cinema planning. Format is treated as a first-class filter because a seat score is normalized per auditorium and should not be compared blindly across IMAX, Laser, and standard screens.

## Implementation boundary

The seat-ranking domain logic is isolated in `src/ranking.js`, while film, location, and screening fixtures live in `src/data.js`. The next production step is to extract the current Vue Playwright scripts into a typed worker service, expose scan jobs and persisted results through an API, and replace the fixture imports with live data.
