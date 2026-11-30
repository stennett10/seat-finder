import assert from "node:assert/strict";
import test from "node:test";
import { searchLocations } from "./locations.js";
import { slugify } from "./vue-scanner.js";

test("film titles become Vue-compatible slugs", () => {
  assert.equal(slugify("Avengers: Doomsday"), "avengers-doomsday");
  assert.equal(slugify("The Odyssey | 70MM IMAX"), "the-odyssey-70mm-imax");
});

test("location search can return nearby cinemas first", () => {
  const nearby = searchLocations({ latitude: 53.4808, longitude: -2.2426 });
  assert.equal(nearby[0].id, "manchester-printworks");
  assert.ok(nearby.some((location) => location.id === "manchester-quayside"));
  assert.match(nearby[0].distanceLabel, /miles/);
});

test("location search filters the directory by town or cinema", () => {
  const matches = searchLocations({ query: "Leeds" });
  assert.ok(matches.length > 0);
  assert.ok(matches.every((location) => `${location.name} ${location.city}`.toLowerCase().includes("leeds")));
});
