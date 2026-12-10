# Product

<!-- impeccable:product-schema 1 -->

## Platform

web

## Users

A single cinema-goer planning trips from a private homelab. They compare many Vue showings at once and care about exact seat geometry for their group.

## Product Purpose

SeatFinder helps the user find the strongest Vue booking option for a film by comparing screening format, current seat availability, and adjacent-seat position. Success means reaching a trustworthy showing and seat recommendation quickly, with the booking link immediately available.

## Positioning

SeatFinder ranks contiguous seat groups within each auditorium and pairs that evidence with live Vue seat maps and a direct booking link. Scores are normalized per auditorium, so format differences remain visible instead of being collapsed into a universal ranking.

## Operating Context

The product runs as a private homelab web tool for late-night cinema planning. The user chooses a film, one or more Vue cinemas, a group size, and an optional screening format, then creates a live scan. Browser location can narrow the Vue directory; when no live scan has started, saved Dune data provides the preview state.

## Capabilities and Constraints

- Search films and Vue cinemas, including a browser-location workflow.
- Scan selected Vue cinemas for showings and bookable seat maps.
- Rank contiguous groups by seat position and show the selected group on an auditorium map.
- Filter by format, search ranked showings, and open the strongest result in Vue booking.
- Seat availability is time-sensitive evidence and must be surfaced with scan age, warnings, or errors.
- The scan service must record worker limitations rather than inventing availability.
- Laser, IMAX, and standard scores are normalized per auditorium and must not be presented as universally comparable.
- Existing terminology includes showings, formats, locations, group size, seat range, score, scan, and booking.

## Brand Commitments

The product name is SeatFinder. Existing product and interface language should remain precise, calm, and information-led.

## Evidence on Hand

- `README.md` documents the Vite + React interface, Express/Playwright scan service, local commands, container deployment, and service boundary.
- `src/main.jsx` contains the scan setup workflow, ranked results, seat-map detail view, status handling, and direct Vue booking action.
- `src/ranking.js` and `src/ranking.test.js` contain the shared seat-ranking logic and checks.
- `server/vue-scanner.js`, `server/locations.js`, and `server/index.js` contain live Vue scanning, cinema discovery, and scan API behavior.
- `src/data.js` contains the offline preview dataset.
- No testimonials, customer proof, or other marketing evidence is present; future work must not fabricate any.

## Product Principles

- Make format differences visible before seat scores.
- Treat seat availability as time-sensitive evidence, not permanent truth.
- Keep the scan workflow inspectable and easy to rerun.
- Prefer dense, calm information over dashboard decoration.
- Keep the booking link direct and the recommendation explainable.

## Anti-goals

- Do not present Laser and IMAX scores as universally comparable.
- Do not hide the booking link behind a multi-step flow.
- Do not make the product look like a generic SaaS analytics dashboard.
