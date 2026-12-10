# SeatFinder design system

## Direction

SeatFinder is a daylight screening board: a clear, professional workspace inspired by cinema wayfinding, printed programmes, and seat charts. The interface should feel dependable at a glance, with the scan recipe, ranked showing list, and seat recommendation reading as one decision. The world lends type, palette, density, and a seat-chart signature; the layout remains a standard web work surface.

## Palette

- Chalky paper canvas: `#f3f0e8` with warm surface white `#fffdf9`.
- Ink navy shell and detail surface: `#152536`.
- Cobalt for navigation, tabs, focus, selected rows, and links: `#2454c7`.
- Vermilion for the primary scan action and selected seats: `#ef5d43`.
- Green only for open seats, healthy worker state, and available-now evidence: `#2d9871`.
- Warm rules and muted slate text keep dense data quiet without reducing contrast.

## Typography

Use the local sans stack beginning with Avenir Next, then Avenir, Segoe UI, and the system UI sans. Keep headings compact and confident, interface copy plain, and rankings, times, seat ranges, scores, and counts tabular. Use compact mono only when a code-like identifier genuinely needs it.

## Components

- A restrained top bar with SeatFinder identity, worker health, and profile affordance.
- A single dark ink scan-recipe band containing film, Vue cinemas, group size, and the primary action.
- Format tabs with counts, a focused showing search, and a dense ranked list.
- A dark seat-detail panel with a legible seat map, explicit recommendation reasoning, scan age, and direct Vue booking.
- Full borders, warm rules, compact rectangular controls, and 8–16px radii. No glass, gradients, ornamental labels, or decorative dashboard cards.

## Responsive behavior

Desktop keeps ranked showings and the selected seat detail side by side. Below 900px the detail panel moves above the list so the chosen seat decision stays visible; below 700px the scan recipe stacks, venue columns collapse from rows, and tabs remain horizontally scrollable.

## State vocabulary

Use green for healthy/available, amber for queued or working, vermilion for errors and selected seats, and cobalt for focus/selection. Always show fixture versus live scan state, scan age, worker notes, and recovery copy when live data is unavailable.
