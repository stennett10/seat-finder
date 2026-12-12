import assert from "node:assert/strict";
import test from "node:test";
import { findLocation, searchLocations } from "./locations.js";
import { findVueCinema, findVueFilm, mapVueSeats, mapVueShowings, seatEndpointFromBookingHref, slugify } from "./vue-scanner.js";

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

test("Vue session mapper limits JSON scans to showing days and format before seat reads", () => {
  const session = (id, screenName) => ({
    sessionId: id,
    bookingUrl: `/book-tickets/summary/10061/HO00021179/${id}`,
    startTime: "2026-12-12T14:50:00",
    endTime: "2026-12-12T17:01:00",
    screenName,
    isBookingAvailable: true,
    isSoldOut: false,
  });
  const showings = mapVueShowings({
    film: { filmTitle: "Focker-in-Law" },
    location: { id: "lancaster" },
    referenceDate: new Date("2026-12-12T09:00:00Z"),
    dateWindowDays: 2,
    format: "Laser",
    payload: [
      { date: "2026-12-12T00:00:00", sessions: [session("laser-1", "Laser 1"), session("standard-1", "Screen 2")] },
      { date: "2026-12-13T00:00:00", sessions: [session("laser-2", "Laser 1")] },
      { date: "2026-12-14T00:00:00", sessions: [session("laser-3", "Laser 1")] },
    ],
  });

  assert.deepEqual(showings.map((showing) => showing.id), ["vue-laser-1", "vue-laser-2"]);
});

test("Vue booking links become direct seat JSON endpoints", () => {
  assert.equal(
    seatEndpointFromBookingHref("https://www.myvue.com/book-tickets/summary/10061/HO00021179/232266"),
    "https://www.myvue.com/api/microservice/booking/Session/10061/232266/seats",
  );
});

test("Vue seat JSON maps known availability statuses into the ranking model", () => {
  const columns = Array.from({ length: 12 }, (_, index) => ({
    name: "A" + (index + 1),
    seatStatus: index === 1 ? 1 : 0,
    areaCategoryCode: index === 0 ? "LUX" : index === 1 ? "ULTRA" : "STANDARD",
  }));
  const seatMap = mapVueSeats({
    result: {
      seatRows: [
        { rowLabel: "A", columns },
        { rowLabel: "B", columns: columns.map((seat) => ({ ...seat, name: seat.name.replace("A", "B") })) },
      ],
      areaCategories: [
        { areaCategoryCode: "LUX", areaName: "Lux" },
        { areaCategoryCode: "ULTRA", areaName: "Ultra Lux" },
        { areaCategoryCode: "STANDARD", areaName: "Standard" },
      ],
      entryExitPoints: ["left", "right"],
    },
  });
  assert.ok(seatMap);
  assert.equal(seatMap.rows.find((row) => row.row === "A").seats.length, 12);
  assert.equal(seatMap.rows.find((row) => row.row === "A").seats.find((seat) => seat.key === "A13"), undefined);
  assert.equal(seatMap.rows.find((row) => row.row === "A").seats.find((seat) => seat.key === "A1").available, true);
  assert.equal(seatMap.rows.find((row) => row.row === "A").seats.find((seat) => seat.key === "A2").available, false);
  assert.deepEqual(seatMap.seatKinds, [{ key: "lux", label: "Lux" }, { key: "ultra-lux", label: "Ultra Lux" }, { key: "standard", label: "Standard" }]);
  assert.deepEqual(seatMap.entryExits, [{ side: "left", label: "Left entry / exit" }, { side: "right", label: "Right entry / exit" }]);
});

test("Vue large-seat metadata preserves physical row geometry", () => {
  const standard = Array.from({ length: 11 }, (_, index) => ({ name: `A${index + 1}`, columnIndex: 12 - index, seatStatus: 0, areaCategoryCode: "STANDARD" }));
  const ultra = Array.from({ length: 7 }, (_, index) => ({ name: `E${index + 1}`, columnIndex: 8 - index, seatStatus: 0, areaCategoryCode: "ULTRA" }));
  const seatMap = mapVueSeats({
    result: {
      seatRows: [{ rowLabel: "A", rowIndex: 2, columns: standard }, { rowLabel: "E", rowIndex: 1, columns: ultra }],
      areaCategories: [
        { areaCategoryCode: "STANDARD", areaName: "Standard", largeSeats: false },
        { areaCategoryCode: "ULTRA", areaName: "Ultra Lux", largeSeats: true },
      ],
    },
  });
  const regularRow = seatMap.rows.find((row) => row.row === "A");
  const ultraRow = seatMap.rows.find((row) => row.row === "E");
  const regularEnd = regularRow.seats.at(-1).x + regularRow.seats.at(-1).width / 2;
  const ultraEnd = ultraRow.seats.at(-1).x + ultraRow.seats.at(-1).width / 2;

  assert.equal(ultraRow.seats[0].largeSeats, true);
  assert.ok(ultraRow.seats[1].x - ultraRow.seats[0].x > regularRow.seats[1].x - regularRow.seats[0].x);
  assert.ok(ultraEnd > regularEnd * 0.9);
  assert.equal(seatMap.layoutWidth, regularEnd);
});
