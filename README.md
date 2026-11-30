# SeatFinder

SeatFinder is a private homelab tool for comparing cinema showings by format, availability, and seat geometry.

The current repository contains the first high-fidelity product UI. It is a Vite + React prototype using the saved Dune: Part Three scan as fixture data. The scan worker and Vue scraper will be wired into this interface in the next implementation pass.

## Run locally

```bash
npm install
npm run dev
```

Create a production build with:

```bash
npm run build
```

## Product direction

The UI is intentionally a dark, warm workspace for late-night cinema planning. Format is treated as a first-class filter because a seat score is normalized per auditorium and should not be compared blindly across IMAX, Laser, and standard screens.

## Next implementation step

Extract the current Vue Playwright scripts into a typed worker service, then replace the fixture data in `src/main.jsx` with API-backed scan jobs and persisted results.
