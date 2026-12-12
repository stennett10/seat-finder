export const SEAT_ROWS = ["A", "B", "C", "D", "E", "F", "G", "H", "J", "K"];
export const SEATS_PER_ROW = 36;

// Vue marks recliner rows with `largeSeats`. These relative footprints mirror
// the rendered map: large seats are wider, seats still form pairs, and a
// larger gap separates each pair. The same coordinates drive the map and the
// recommendation score.
const REGULAR_SEAT_WIDTH = 1;
const LARGE_SEAT_WIDTH = 1.4;
const REGULAR_GAP = 0.27;
const LARGE_PAIR_GAP = 0.41;
const LARGE_GROUP_GAP = 0.73;

function visualColumn(number) {
  return number + (number > 9 ? 1 : 0) + (number > 27 ? 1 : 0);
}

// The fixture's 36-seat row is the widest baseline we support. Live maps can
// exceed it, in which case the UI expands to the live width instead.
export const MAX_DEFAULT_DISPLAY_LAYOUT_WIDTH = visualColumn(SEATS_PER_ROW) + 0.5;

function isFiniteNumber(value) {
  return value !== null && value !== "" && Number.isFinite(Number(value));
}

function round(value) {
  return Math.round(value * 10) / 10;
}

function seatFromDefinition({ row, rowIndex, number, available, typeKey, typeLabel, column, x, width, layoutColumn, largeSeats, order }) {
  const fallbackColumn = visualColumn(number);
  return {
    key: `${row}${number}`,
    row,
    number,
    column: isFiniteNumber(column) ? Number(column) : fallbackColumn,
    x: isFiniteNumber(x) ? Number(x) : fallbackColumn,
    width: isFiniteNumber(width) ? Number(width) : REGULAR_SEAT_WIDTH,
    y: rowIndex,
    available: Boolean(available),
    ...(isFiniteNumber(layoutColumn) ? { layoutColumn: Number(layoutColumn) } : {}),
    ...(largeSeats ? { largeSeats: true } : {}),
    ...(isFiniteNumber(order) ? { order: Number(order) } : {}),
    ...(typeKey ? { typeKey } : {}),
    ...(typeLabel ? { typeLabel } : {}),
  };
}

function hasPhysicalGeometry(rowDefinitions) {
  return rowDefinitions.some((definition) => definition.seats.some((seat) =>
    isFiniteNumber(seat.layoutColumn) || isFiniteNumber(seat.x) || isFiniteNumber(seat.width) || seat.largeSeats));
}

function sortSeatDefinitions(left, right) {
  if (isFiniteNumber(left.layoutColumn) && isFiniteNumber(right.layoutColumn)) {
    return Number(right.layoutColumn) - Number(left.layoutColumn);
  }
  return Number(left.number) - Number(right.number);
}

function layoutRowDefinition(definition) {
  const sortedSeats = [...definition.seats].sort(sortSeatDefinitions);
  let cursor = 0;
  let previousSeat = null;
  let previousLargePosition = 0;
  let previousLayoutColumn = null;

  const seats = sortedSeats.map((seat, order) => {
    const width = isFiniteNumber(seat.width)
      ? Number(seat.width)
      : seat.largeSeats ? LARGE_SEAT_WIDTH : REGULAR_SEAT_WIDTH;
    const largeSeat = Boolean(seat.largeSeats);
    const gap = !previousSeat
      ? 0
      : previousSeat.largeSeats && largeSeat
        ? (previousLargePosition % 2 === 0 ? LARGE_PAIR_GAP : LARGE_GROUP_GAP)
        : REGULAR_GAP;
    const missingColumns = isFiniteNumber(previousLayoutColumn) && isFiniteNumber(seat.layoutColumn)
      ? Math.max(0, Number(previousLayoutColumn) - Number(seat.layoutColumn) - 1)
      : 0;

    cursor += gap + missingColumns * (REGULAR_SEAT_WIDTH + REGULAR_GAP);
    const x = cursor + width / 2;
    cursor += width;

    previousLargePosition = largeSeat
      ? previousSeat?.largeSeats ? previousLargePosition + 1 : 0
      : 0;
    previousSeat = { ...seat, largeSeats: largeSeat };
    previousLayoutColumn = isFiniteNumber(seat.layoutColumn) ? Number(seat.layoutColumn) : null;

    return { ...seat, x, width, order };
  });

  return { ...definition, seats, layoutWidth: cursor };
}

function finalizeSeatMap(rows, entryExits = [], physicalLayout = false) {
  const columnCount = Math.max(1, ...rows.flatMap((row) => row.seats.map((seat) => seat.column)));
  const layoutWidth = Math.max(1, ...rows.flatMap((row) => row.seats.map((seat) => seat.x + seat.width / 2)));
  const seatKinds = [...new Map(rows
    .flatMap((row) => row.seats)
    .filter((seat) => seat.typeKey && seat.typeLabel)
    .map((seat) => [seat.typeKey, { key: seat.typeKey, label: seat.typeLabel }])).values()];

  return { rows, columnCount, layoutWidth: physicalLayout ? layoutWidth : columnCount + 0.5, physicalLayout, seatKinds, entryExits };
}

export function createSeatMapFromRows(rowDefinitions, { entryExits = [] } = {}) {
  const physicalLayout = hasPhysicalGeometry(rowDefinitions);
  const preparedDefinitions = physicalLayout ? rowDefinitions.map(layoutRowDefinition) : rowDefinitions;
  const rows = preparedDefinitions.map((definition, index) => {
    const rowIndex = isFiniteNumber(definition.rowIndex) ? Number(definition.rowIndex) : index;
    return {
      row: definition.row,
      rowIndex,
      seats: definition.seats
        .map((seat) => seatFromDefinition({ ...seat, row: definition.row, rowIndex }))
        .sort((left, right) => left.x - right.x),
    };
  });

  return finalizeSeatMap(rows, entryExits, physicalLayout);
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

function matchesSeatType(seat, seatTypeKey) {
  if (!seatTypeKey) return true;
  if (seatTypeKey === "standard") return !seat.typeKey || seat.typeKey === "standard";
  return seat.typeKey === seatTypeKey;
}

function isAdjacent(left, right) {
  if (left.row !== right.row) return false;
  if (isFiniteNumber(left.layoutColumn) && isFiniteNumber(right.layoutColumn)) {
    return Math.abs(right.layoutColumn - left.layoutColumn) === 1;
  }
  return right.column - left.column === 1;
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
    reason: distance < 0.1 ? "Exact centre of the screen" : "Closest contiguous group to screen centre",
  };
}

export function findBestSeatGroup(seatMap, groupSize = 1, { seatTypeKey = null } = {}) {
  const safeSize = Math.max(1, Math.min(8, Number(groupSize) || 1));
  const rearRow = seatMap.rows.at(-1);
  const targetX = seatMap.physicalLayout
    ? (seatMap.layoutWidth || seatMap.columnCount || 1) / 2
    : ((rearRow?.seats[0]?.x || 1) + (rearRow?.seats.at(-1)?.x || 1)) / 2;
  const target = { x: targetX, y: rearRow?.rowIndex || 0 };
  const candidates = [];

  for (const row of seatMap.rows) {
    const available = row.seats.filter((seat) => seat.available && matchesSeatType(seat, seatTypeKey));
    for (let start = 0; start <= available.length - safeSize; start += 1) {
      const group = available.slice(start, start + safeSize);
      if (group.every((seat, index) => index === 0 || isAdjacent(group[index - 1], seat))) candidates.push(scoreGroup(group, target));
    }
  }

  return candidates.sort((left, right) => right.score - left.score || left.distance - right.distance)[0] ?? null;
}

export function rankShowings(showings, groupSize = 1, options = {}) {
  return showings
    .map((showing) => ({ ...showing, bestGroup: findBestSeatGroup(showing.seatMap, groupSize, options), available: showing.seatMap.rows.flatMap((row) => row.seats).filter((seat) => seat.available).length }))
    .filter((showing) => showing.bestGroup)
    .sort((left, right) => right.bestGroup.score - left.bestGroup.score || left.bestGroup.distance - right.bestGroup.distance || left.startTime.localeCompare(right.startTime))
    .map((showing, index) => ({ ...showing, rank: index + 1 }));
}
