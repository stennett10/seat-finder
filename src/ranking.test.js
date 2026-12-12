import assert from "node:assert/strict";
import test from "node:test";
import { createSeatMap, createSeatMapFromRows, findBestSeatGroup, rankShowings } from "./ranking.js";

test("findBestSeatGroup returns the requested number of adjacent seats", () => {
  const seatMap = createSeatMap({ seed: 1, openAnchors: ["K18", "K19", "K20"] });
  const group = findBestSeatGroup(seatMap, 3);

  assert.equal(group.seats.length, 3);
  assert.ok(group.seats.every((seat, index, seats) => index === 0 || seat.column - seats[index - 1].column === 1));
  assert.ok(group.score > 0);
});

test("rankShowings ranks results using the requested group size", () => {
  const seatMap = createSeatMap({ seed: 2, openAnchors: ["K18", "K19", "K20", "K21"] });
  const ranked = rankShowings([
    { id: "later", startTime: "21:00", seatMap },
    { id: "earlier", startTime: "18:00", seatMap },
  ], 4);

  assert.equal(ranked.length, 2);
  assert.equal(ranked[0].bestGroup.seats.length, 4);
  assert.equal(ranked[0].rank, 1);
  assert.ok(ranked.every((showing) => showing.bestGroup.seatKeys.length === 4));
});

test("seat type filtering only ranks groups made from the requested type", () => {
  const seatMap = createSeatMapFromRows([
    { row: "A", seats: [{ number: 1, available: true, typeKey: "standard", typeLabel: "Standard" }, { number: 2, available: true, typeKey: "standard", typeLabel: "Standard" }] },
    { row: "K", seats: [{ number: 1, available: true, typeKey: "lux", typeLabel: "Lux" }, { number: 2, available: true, typeKey: "lux", typeLabel: "Lux" }] },
  ]);

  const ranked = rankShowings([{ id: "typed", startTime: "18:00", seatMap }], 2, { seatTypeKey: "lux" });

  assert.equal(ranked[0].bestGroup.seatRange, "K1–2");
  assert.ok(ranked[0].bestGroup.seats.every((seat) => seat.typeKey === "lux"));
});

test("large-seat geometry keeps a reduced row aligned with the screen", () => {
  const seatMap = createSeatMapFromRows([
    { row: "A", seats: Array.from({ length: 11 }, (_, index) => ({ number: index + 1, layoutColumn: 12 - index, available: false })) },
    { row: "E", seats: Array.from({ length: 7 }, (_, index) => ({ number: index + 1, layoutColumn: 8 - index, largeSeats: true, available: true })) },
  ]);
  const regularRow = seatMap.rows[0];
  const largeRow = seatMap.rows[1];
  const regularEnd = regularRow.seats.at(-1).x + regularRow.seats.at(-1).width / 2;
  const largeEnd = largeRow.seats.at(-1).x + largeRow.seats.at(-1).width / 2;

  assert.ok(largeRow.seats[1].x - largeRow.seats[0].x > regularRow.seats[1].x - regularRow.seats[0].x);
  assert.ok(largeEnd > regularEnd * 0.9);
  assert.deepEqual(findBestSeatGroup(seatMap, 2).seatKeys, ["E4", "E5"]);
});

test("seat type ranking uses the same physical centre as the map", () => {
  const seatMap = createSeatMapFromRows([
    { row: "A", seats: Array.from({ length: 11 }, (_, index) => ({ number: index + 1, layoutColumn: 12 - index, available: false, typeKey: "standard", typeLabel: "Standard" })) },
    { row: "E", seats: Array.from({ length: 7 }, (_, index) => ({ number: index + 1, layoutColumn: 8 - index, largeSeats: true, available: true, typeKey: "ultra-lux", typeLabel: "Ultra Lux" })) },
  ]);
  const ranked = rankShowings([{ id: "ultra", startTime: "18:00", seatMap }], 2, { seatTypeKey: "ultra-lux" });

  assert.deepEqual(ranked[0].bestGroup.seatKeys, ["E4", "E5"]);
  assert.match(ranked[0].bestGroup.reason, /screen centre/);
});
