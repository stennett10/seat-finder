import assert from "node:assert/strict";
import test from "node:test";
import { findLocation, searchLocations } from "./locations.js";
import { findVueCinema, findVueFilm, mapVueSeats, mapVueShowings, slugify } from "./vue-scanner.js";

test("film titles become Vue-compatible slugs", () => {
  assert.equal(slugify("Avengers: Doomsday"), "avengers-doomsday");
  assert.equal(slugify("The Odyssey | 70MM IMAX"), "the-odyssey-70mm-imax");
});

test("location search includes the complete Vue directory", () => {
  const locations = searchLocations();
  assert.ok(locations.length > 80);
  assert.ok(locations.some((location) => location.id === "lancaster"));
  assert.ok(locations.every((location) => !("latitude" in location) && !("longitude" in location)));
});

test("location search filters the directory by town or cinema", () => {
  const matches = searchLocations({ query: "Lancaster" });
  assert.ok(matches.length > 0);
  assert.ok(matches.every((location) => `${location.name} ${location.city}`.toLowerCase().includes("lancaster")));
  assert.equal(matches[0].slug, "lancaster");
});

test("expanded catalogue ids are valid scan targets", () => {
  assert.deepEqual(findLocation("lancaster"), {
    id: "lancaster",
    name: "Lancaster",
    city: "Lancaster",
    slug: "lancaster",
  });
});

test("Vue film and cinema records resolve to stable live identifiers", () => {
  const film = findVueFilm([
    { filmId: "HO00021179", filmTitle: "Focker-in-Law", filmUrl: "https://www.myvue.com/film/focker-in-law" },
  ], "Focker-in-Law");
  assert.equal(film.filmId, "HO00021179");

  const cinema = findVueCinema([
    {
      cinemaId: "10061",
      cinemaName: "Lancaster",
      fullName: "Lancaster - Church Street",
      whatsOnUrl: "https://www.myvue.com/cinema/lancaster/whats-on",
    },
  ], findLocation("lancaster"));
  assert.equal(cinema.cinemaId, "10061");

  const finchley = findVueCinema([
    {
      cinemaId: "10031",
      cinemaName: "London - Finchley Road (02 Centre)",
      itemName: "Finchley Road",
      whatsOnUrl: "https://www.myvue.com/cinema/finchley-road/whats-on",
    },
  ], findLocation("london-finchley-road"));
  assert.equal(finchley.cinemaId, "10031");
});

test("Vue session JSON provides complete showing metadata without HTML parsing", () => {
  const showings = mapVueShowings({
    film: { filmTitle: "Focker-in-Law" },
    location: { id: "lancaster" },
    payload: [{
      date: "2026-12-11T00:00:00",
      sessions: [{
        sessionId: "232266",
        bookingUrl: "/book-tickets/summary/10061/HO00021179/232266",
        startTime: "2026-12-11T14:50:00",
        endTime: "2026-12-11T17:01:00",
        showTimeWithTimeZone: "2026-12-11T14:50:00+00:00",
        screenName: "Screen 6",
        formattedPrice: "£4.99",
        isPriceVisible: true,
        isBookingAvailable: true,
        isSoldOut: false,
        attributes: [{ name: "Audio Description (AD)", shortName: "AD", value: "audio" }],
      }],
    }],
  });

  assert.deepEqual(showings[0], {
    id: "vue-232266",
    filmId: "focker-in-law",
    locationId: "lancaster",
    date: "11 Dec 2026",
    weekday: "Fri",
    startTime: "14:50",
    endTime: "17:01",
    format: "Standard",
    room: "Screen 6",
    price: "£4.99",
    href: "https://www.myvue.com/book-tickets/summary/10061/HO00021179/232266",
    listingText: "Screen 6 Audio Description (AD) AD audio",
  });
});

test("Vue session mapper rejects incomplete or unavailable sessions", () => {
  const showings = mapVueShowings({
    film: { filmTitle: "Focker-in-Law" },
    location: { id: "lancaster" },
    payload: [{
      date: "2026-12-11T00:00:00",
      sessions: [
        { sessionId: "missing-time", bookingUrl: "/book-tickets/summary/10061/HO00021179/missing-time", startTime: "", endTime: "" },
        { sessionId: "sold-out", bookingUrl: "/book-tickets/summary/10061/HO00021179/sold-out", startTime: "2026-12-11T14:50:00", endTime: "2026-12-11T17:01:00", isSoldOut: true },
      ],
    }],
  });
  assert.deepEqual(showings, []);
});

test("Vue seat JSON maps known availability statuses into the ranking model", () => {
  const columns = Array.from({ length: 12 }, (_, index) => ({
    name: "A" + (index + 1),
    seatStatus: index === 1 ? 1 : 0,
    seatType: index < 2 ? "LUXE" : "STANDARD",
  }));
  const seatMap = mapVueSeats({
    result: {
      seatRows: [
        { rowLabel: "A", columns },
        { rowLabel: "B", columns: columns.map((seat) => ({ ...seat, name: seat.name.replace("A", "B") })) },
      ],
      entryExitPoints: ["left", "right"],
    },
  });
  assert.ok(seatMap);
  assert.equal(seatMap.rows.find((row) => row.row === "A").seats.length, 12);
  assert.equal(seatMap.rows.find((row) => row.row === "A").seats.find((seat) => seat.key === "A13"), undefined);
  assert.equal(seatMap.rows.find((row) => row.row === "A").seats.find((seat) => seat.key === "A1").available, true);
  assert.equal(seatMap.rows.find((row) => row.row === "A").seats.find((seat) => seat.key === "A2").available, false);
  assert.deepEqual(seatMap.seatKinds, [{ key: "luxe", label: "Luxe" }, { key: "standard", label: "Standard" }]);
  assert.deepEqual(seatMap.entryExits, [{ side: "left", label: "Left entry / exit" }, { side: "right", label: "Right entry / exit" }]);
});
