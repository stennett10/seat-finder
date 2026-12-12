export const SEAT_ROWS = ["A", "B", "C", "D", "E", "F", "G", "H", "J", "K"];
export const SEATS_PER_ROW = 36;

function visualColumn(number) {
  return number + (number > 9 ? 1 : 0) + (number > 27 ? 1 : 0);
}

function round(value) {
  return Math.round(value * 10) / 10;
}

function seatFromDefinition({ row, rowIndex, number, available, typeKey, typeLabel }) {
  return {
    key: `${row}${number}`,
    row,
    number,
    column: visualColumn(number),
    x: visualColumn(number),
    y: rowIndex,
    available: Boolean(available),
    ...(typeKey ? { typeKey } : {}),
    ...(typeLabel ? { typeLabel } : {}),
  };
}

function finalizeSeatMap(rows, entryExits = []) {
  const columnCount = Math.max(1, ...rows.flatMap((row) => row.seats.map((seat) => seat.column)));
  const seatKinds = [...new Map(rows
    .flatMap((row) => row.seats)
    .filter((seat) => seat.typeKey && seat.typeLabel)
    .map((seat) => [seat.typeKey, { key: seat.typeKey, label: seat.typeLabel }])).values()];

  return { rows, columnCount, seatKinds, entryExits };
}

export function createSeatMapFromRows(rowDefinitions, { entryExits = [] } = {}) {
  const rows = rowDefinitions.map((definition, rowIndex) => ({
    row: definition.row,
    rowIndex,
    seats: definition.seats
      .map((seat) => seatFromDefinition({ ...seat, row: definition.row, rowIndex }))
      .sort((left, right) => left.number - right.number),
  }));

  return finalizeSeatMap(rows, entryExits);
}

export function createSeatMap({ seed = 0, openAnchors = [], seatCount = SEATS_PER_ROW, entryExits = [] } = {}) {
  const anchors = new Set(openAnchors);
  const rowDefinitions = SEAT_ROWS.map((row) => ({
    row,
    seats: Array.from({ length: seatCount }, (_, index) => {
      const number = index + 1;
      const key = `${row}${number}`;
      const naturallyOpen = ((number * 17 + row.charCodeAt(0) * 7 + seed * 13) % 19) > 2;
      return { number, available: anchors.has(key) || naturallyOpen };
    }),
  }));

  return createSeatMapFromRows(rowDefinitions, { entryExits });
}

function isAdjacent(left, right) {
  return left.row === right.row && right.column - left.column === 1;
}

function scoreGroup(group, target) {
  const centerX = group.reduce((total, seat) => total + seat.x, 0) / group.length;
  const centerY = group.reduce((total, seat) => total + seat.y, 0) / group.length;
  const distance = Math.hypot(centerX - target.x, centerY - target.y);
  const spread = Math.max(...group.map((seat) => Math.hypot(seat.x - centerX, seat.y - centerY)));
  const score = Math.max(0, 100 - distance * 8 - spread * 0.75);

  return {
    seats: group,
    seatKeys: group.map((seat) => seat.key),
    seatRange: group.length === 1 ? group[0].key : `${group[0].row}${group[0].number}–${group[group.length - 1].number}`,
    row: group[0].row,
    distance: round(distance),
    score: round(score),
    reason: distance < 0.1 ? "Exact centre of the rear row" : "Closest contiguous group to rear-row centre",
  };
}

export function findBestSeatGroup(seatMap, groupSize = 1) {
  const safeSize = Math.max(1, Math.min(8, Number(groupSize) || 1));
  const rearRow = seatMap.rows.at(-1);
  const target = { x: (rearRow.seats[0].x + rearRow.seats.at(-1).x) / 2, y: rearRow.rowIndex };
  const candidates = [];

  for (const row of seatMap.rows) {
    const available = row.seats.filter((seat) => seat.available);
    for (let start = 0; start <= available.length - safeSize; start += 1) {
      const group = available.slice(start, start + safeSize);
      if (group.every((seat, index) => index === 0 || isAdjacent(group[index - 1], seat))) candidates.push(scoreGroup(group, target));
    }
  }

  return candidates.sort((left, right) => right.score - left.score || left.distance - right.distance)[0] ?? null;
}

export function rankShowings(showings, groupSize = 1) {
  return showings
    .map((showing) => ({ ...showing, bestGroup: findBestSeatGroup(showing.seatMap, groupSize), available: showing.seatMap.rows.flatMap((row) => row.seats).filter((seat) => seat.available).length }))
    .filter((showing) => showing.bestGroup)
    .sort((left, right) => right.bestGroup.score - left.bestGroup.score || left.bestGroup.distance - right.bestGroup.distance || left.startTime.localeCompare(right.startTime))
    .map((showing, index) => ({ ...showing, rank: index + 1 }));
}
