import assert from "node:assert/strict";
import test from "node:test";
import { createSeatMap, findBestSeatGroup, rankShowings } from "./ranking.js";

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
