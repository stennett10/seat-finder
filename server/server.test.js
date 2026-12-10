import assert from "node:assert/strict";
import test from "node:test";
import { findLocation, searchLocations } from "./locations.js";
import { slugify } from "./vue-scanner.js";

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
