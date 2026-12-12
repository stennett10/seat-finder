import fs from "node:fs";
import { createSeatMapFromRows } from "../src/ranking.js";

const VUE_ORIGIN = "https://www.myvue.com";
const VUE_API_ORIGIN = VUE_ORIGIN + "/api/microservice";
const BOOKING_LINK = /\/book-tickets\/summary\/(\d+)\/([^/]+)\/([^/?#]+)/i;

export function slugify(value) {
  return value
    .normalize("NFKD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/&/g, " and ")
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-|-$/g, "");
}

function initials(title) {
  return title.split(/\s+/).filter(Boolean).slice(0, 2).map((word) => word[0]).join("").toUpperCase() || "SF";
}

function detectFormat(value) {
  const text = value.toLowerCase();
  if (text.includes("70mm") && text.includes("imax")) return "70mm IMAX";
  if (text.includes("imax")) return "IMAX";
  if (text.includes("laser")) return "Laser";
  if (text.includes("3d")) return "3D";
  return "Standard";
}

function detectRoom(value) {
  return value.match(/\b(?:IMAX|Screen|Auditorium|Studio)\s*\d+\b/i)?.[0] || "Vue screen";
}

async function fetchVueJson(path) {
  const response = await fetch(VUE_API_ORIGIN + path, {
    headers: { Accept: "application/json" },
  });
  if (!response.ok) throw new Error("Vue API returned " + response.status + " for " + path);
  const payload = await response.json();
  if (payload.responseCode && payload.errorMessage) throw new Error(payload.errorMessage);
  return payload.result;
}

function flattenVueCinemas(groups) {
  return Array.isArray(groups) ? groups.flatMap((group) => group.cinemas || []) : [];
}

function pathSlug(value) {
  try {
    return new URL(value).pathname.split("/").filter(Boolean)[1] || "";
  } catch {
    return "";
  }
}

function normalizedCinemaName(value) {
  return slugify(String(value || "").replace(/[()]/g, " "));
}

export function findVueFilm(films, filmTitle) {
  const query = slugify(filmTitle);
  const exact = films.find((film) => {
    const filmUrlSlug = pathSlug(film.filmUrl);
    return slugify(film.filmTitle || "") === query || filmUrlSlug === query;
  });
  return exact || films.find((film) => slugify(film.filmTitle || "").includes(query) || query.includes(slugify(film.filmTitle || "")));
}

export function findVueCinema(cinemas, location) {
  const byPath = cinemas.find((cinema) => pathSlug(cinema.whatsOnUrl) === location.slug);
  if (byPath) return byPath;
  const name = normalizedCinemaName(location.name);
  const byName = cinemas.find((cinema) => normalizedCinemaName(cinema.cinemaName) === name)
    || cinemas.find((cinema) => normalizedCinemaName(cinema.fullName) === name);
  if (byName) return byName;
  const byItemName = cinemas.filter((cinema) => {
    const itemName = normalizedCinemaName(cinema.itemName);
    return itemName.length >= 6 && name.includes(itemName);
  });
  return byItemName.length === 1 ? byItemName[0] : undefined;
}

function dateParts(value) {
  const match = String(value || "").match(/^(20\d{2})-(\d{2})-(\d{2})/);
  if (!match) return null;
  const year = Number(match[1]);
  const month = Number(match[2]);
  const day = Number(match[3]);
  const date = new Date(Date.UTC(year, month - 1, day));
  if (Number.isNaN(date.getTime()) || date.getUTCFullYear() !== year || date.getUTCMonth() !== month - 1 || date.getUTCDate() !== day) return null;
  return {
    date: String(day).padStart(2, "0") + " " + date.toLocaleString("en-GB", { month: "short", timeZone: "UTC" }) + " " + year,
    weekday: date.toLocaleString("en-GB", { weekday: "short", timeZone: "UTC" }),
  };
}

function timePart(value) {
  return String(value || "").match(/T(\d{2}:\d{2})/)?.[1] || null;
}

function sessionText(session) {
  return [
    session.screenName,
    ...(Array.isArray(session.attributes) ? session.attributes.flatMap((attribute) => [attribute.name, attribute.shortName, attribute.value]) : []),
  ].filter(Boolean).join(" ");
}

export function mapVueShowings({ film, location, payload }) {
  const result = Array.isArray(payload) ? payload : payload?.result;
  const groups = Array.isArray(result?.[0]?.showingGroups) ? result[0].showingGroups : result;
  if (!Array.isArray(groups)) return [];
  return groups.flatMap((group) => {
    const date = dateParts(group.date);
    if (!date || !Array.isArray(group.sessions)) return [];
    return group.sessions.flatMap((session) => {
      const startTime = timePart(session.showTimeWithTimeZone || session.startTime);
      const endTime = timePart(session.endTime);
      if (!session.sessionId || !session.bookingUrl || !startTime || !endTime) return [];
      if (session.isSoldOut || session.isBookingAvailable === false) return [];
      const text = sessionText(session);
      const booking = String(session.bookingUrl).match(BOOKING_LINK);
      return [{
        id: "vue-" + (booking?.[3] || session.sessionId),
        filmId: slugify(film.filmTitle),
        locationId: location.id,
        date: date.date,
        weekday: date.weekday,
        startTime,
        endTime,
        format: detectFormat(text),
        room: session.screenName || detectRoom(text),
        price: session.isPriceVisible === false ? "See Vue" : session.formattedPrice || "See Vue",
        href: new URL(session.bookingUrl, VUE_ORIGIN).href,
        listingText: text,
      }];
    });
  });
}

function seatKeyFromRecord(record) {
  const value = String(record.name || "") + " " + String(record.label || "") + " " + String(record.title || "") + " " + String(record.text || "");
  const match = value.match(/\b([A-HJ-K])\s*0?(\d{1,2})\b/i);
  return match ? match[1].toUpperCase() + Number(match[2]) : null;
}

function seatNameForRow(rowLabel, seat) {
  const name = seat.name || seat.seatName || seat.label;
  if (!name) return null;
  return /^[A-Z]+\s*\d+$/i.test(String(name)) ? name : `${rowLabel || ""}${name}`;
}

function seatTypeLabel(record) {
  const nestedType = record.seatType && typeof record.seatType === "object" ? record.seatType : null;
  const value = [
    record.seatTypeName,
    record.seatTypeDescription,
    record.seatCategoryName,
    record.categoryName,
    record.seatClassName,
    record.typeName,
    nestedType?.name,
    nestedType?.description,
    typeof record.seatType === "string" ? record.seatType : "",
    typeof record.type === "string" ? record.type : "",
  ].find((candidate) => candidate && !/^\d+$/.test(String(candidate).trim()));
  if (!value) return null;
  const normalized = String(value).trim().toLowerCase();
  if (/standard|regular|general/.test(normalized)) return "Standard";
  if (/luxe|luxury|recliner/.test(normalized)) return "Luxe";
  if (/premium|vip|deluxe|comfort/.test(normalized)) return "Premium";
  return String(value).trim().replace(/\b\w/g, (character) => character.toUpperCase());
}

function seatTypeKey(label) {
  return label?.toLowerCase().replace(/[^a-z0-9]+/g, "-") || null;
}

function normalizeAccessPoint(point) {
  const text = typeof point === "string"
    ? point
    : [point?.side, point?.position, point?.location, point?.label, point?.name].filter(Boolean).join(" ");
  const normalized = text.toLowerCase();
  const side = /left|side-a|west/.test(normalized) ? "left" : /right|side-b|east/.test(normalized) ? "right" : "center";
  const label = typeof point === "object" && point.label ? point.label : `${side === "center" ? "Centre" : side[0].toUpperCase() + side.slice(1)} entry / exit`;
  return { side, label };
}

function accessPointsFromPayload(payload) {
  const result = payload?.result || payload;
  const candidates = [
    result?.entryExitPoints,
    result?.entryExits,
    result?.accessPoints,
    result?.layout?.entryExitPoints,
    result?.seatMap?.entryExitPoints,
  ];
  const points = candidates.find(Array.isArray);
  return points ? points.map(normalizeAccessPoint) : [];
}

function buildSeatMap(records, seed = 0, entryExits = []) {
  const parsed = records.map((record) => {
    const key = seatKeyFromRecord(record);
    const typeLabel = seatTypeLabel(record);
    const value = String(record.name || "") + " " + String(record.label || "") + " " + String(record.title || "") + " " + String(record.text || "");
    return {
      key,
      typeKey: seatTypeKey(typeLabel),
      typeLabel,
      available: typeof record.available === "boolean"
        ? record.available
        : !/occupied|sold|taken|unavailable|disabled|blocked/i.test(value),
    };
  }).filter((record) => record.key);
  if (parsed.length < 10) return null;
  const rows = new Map();
  for (const record of parsed) {
    const match = record.key.match(/^([A-Z]+)(\d+)$/);
    if (!match) continue;
    const row = match[1];
    const seats = rows.get(row) || [];
    if (!seats.some((seat) => seat.number === Number(match[2]))) seats.push({
      number: Number(match[2]),
      available: record.available,
      typeKey: record.typeKey,
      typeLabel: record.typeLabel,
    });
    rows.set(row, seats);
  }
  return createSeatMapFromRows([...rows.entries()].map(([row, seats]) => ({ row, seats })), { entryExits });
}

function mapVueSeatPayload(payload, seed) {
  const rows = payload?.result?.seatRows;
  if (!Array.isArray(rows)) return null;
  const records = rows.flatMap((row) => (row.columns || []).filter(Boolean).map((seat) => ({
    ...seat,
    name: seatNameForRow(row.rowLabel || row.label, seat),
    available: [0, 3, 7].includes(seat.seatStatus),
  })));
  return buildSeatMap(records, seed, accessPointsFromPayload(payload));
}

export function mapVueSeats(payload, seed = 0) {
  return mapVueSeatPayload(payload, seed);
}

async function readSeatMap(page, href, seed) {
  const seatResponse = page.waitForResponse((response) => {
    try {
      return response.status() === 200
        && /\/api\/microservice\/booking\/Session\/\d+\/\d+\/seats$/.test(new URL(response.url()).pathname);
    } catch {
      return false;
    }
  }, { timeout: 15000 }).catch(() => null);

  await page.goto(href, { waitUntil: "domcontentloaded", timeout: 60000 });
  const structuredResponse = await seatResponse;
  if (structuredResponse) {
    try {
      const seatMap = mapVueSeatPayload(await structuredResponse.json(), seed);
      if (seatMap) return seatMap;
    } catch {
      // Fall through to the visible seat map if Vue's JSON contract is incomplete.
    }
  }

  await page.waitForTimeout(1200);
  const records = await page.locator('[data-test*="seat"], [class*="seat-map__seat"], [aria-label*="seat" i]').evaluateAll((elements) => elements.map((element) => ({
    name: element.getAttribute("data-seat") || element.getAttribute("data-seat-name") || element.getAttribute("data-testid"),
    label: element.getAttribute("aria-label"),
    title: element.getAttribute("title"),
    text: element.innerText || "",
    seatTypeName: element.getAttribute("data-seat-type") || element.getAttribute("data-seat-category"),
    available: !element.matches('[aria-disabled="true"], [disabled], .disabled, [class*="unavailable" i], [class*="occupied" i]'),
  })));
  const accessPoints = await page.locator('[data-test*="entrance"], [data-test*="exit"], [class*="entrance"], [class*="exit"]').evaluateAll((elements) => elements.map((element) => element.getAttribute("aria-label") || element.getAttribute("title") || element.innerText || "").filter(Boolean));
  return buildSeatMap(records, seed, accessPoints.map(normalizeAccessPoint));
}

async function readVueSessionPayload(page, film, cinema) {
  const apiPath = "/showings/cinemas/" + encodeURIComponent(cinema.cinemaId) + "/films";
  const endpoint = VUE_API_ORIGIN + apiPath + "?filmId=" + encodeURIComponent(film.filmId) + "&minEmbargoLevel=1&includesSession=true&includeSessionAttributes=true";
  const responsePromise = page.waitForResponse((response) => {
    try {
      const url = new URL(response.url());
      return response.status() === 200
        && url.pathname === VUE_API_ORIGIN.replace(VUE_ORIGIN, "") + apiPath
        && url.searchParams.get("filmId") === film.filmId
        && url.searchParams.get("includesSession") === "true";
    } catch {
      return false;
    }
  }, { timeout: 30000 }).catch(() => null);
  const venueSlug = pathSlug(cinema.whatsOnUrl);
  const filmSlug = pathSlug(film.filmUrl) || slugify(film.filmTitle);
  await page.goto(VUE_ORIGIN + "/cinema/" + venueSlug + "/film/" + filmSlug, { waitUntil: "domcontentloaded", timeout: 60000 });
  const apiResponse = await responsePromise;
  if (apiResponse) return (await apiResponse.json()).result;

  const fallback = await page.evaluate(async (url) => {
    const response = await fetch(url, { headers: { Accept: "application/json" } });
    return { status: response.status, text: await response.text() };
  }, endpoint);
  if (fallback.status !== 200) throw new Error("Vue session API returned " + fallback.status + " for " + apiPath);
  return JSON.parse(fallback.text).result;
}

export async function scanVue({ filmTitle, locations, onProgress }) {
  const warnings = [];
  const showings = [];
  const films = await fetchVueJson("/showings/films");
  const film = findVueFilm(Array.isArray(films) ? films : [], filmTitle);
  if (!film) {
    return {
      film: { id: slugify(filmTitle), title: filmTitle, subtitle: "Live Vue scan", initials: initials(filmTitle) },
      showings: [],
      warnings: ["Vue did not find a film matching “" + filmTitle + "”."],
    };
  }
  const cinemas = flattenVueCinemas(await fetchVueJson("/showings/cinemas"));
  const { chromium } = await import("playwright");
  const executablePath = process.env.PLAYWRIGHT_EXECUTABLE_PATH || chromium.executablePath();
  if (!fs.existsSync(executablePath)) throw new Error("Playwright Chromium is not installed. Run npx playwright install chromium or use the Docker deployment.");
  const browser = await chromium.launch({ headless: true, executablePath, timeout: 30000 });

  try {
    for (const [locationIndex, location] of locations.entries()) {
      onProgress?.(10 + Math.round((locationIndex / Math.max(1, locations.length)) * 50), "Reading " + location.name);
      const cinema = findVueCinema(cinemas, location);
      if (!cinema) {
        warnings.push(location.name + ": Vue venue directory did not contain a matching cinema.");
        continue;
      }
      if (Array.isArray(film.showingInCinemas) && !film.showingInCinemas.map(String).includes(String(cinema.cinemaId))) {
        warnings.push(location.name + ": Vue has no current showings for " + film.filmTitle + ".");
        continue;
      }
      const page = await browser.newPage();
      try {
        const sessionPayload = await readVueSessionPayload(page, film, cinema);
        const sessions = mapVueShowings({ film, location, payload: sessionPayload });
        if (!sessions.length) {
          warnings.push(location.name + ": Vue returned no bookable sessions.");
          continue;
        }
        for (const [sessionIndex, session] of sessions.entries()) {
          onProgress?.(60 + Math.round(((locationIndex + sessionIndex / sessions.length) / Math.max(1, locations.length)) * 35), "Reading seats at " + location.name);
          const seatMap = await readSeatMap(page, session.href, locationIndex * 100 + sessionIndex);
          if (!seatMap) {
            warnings.push(location.name + " " + session.startTime + ": the seat map was not available.");
            continue;
          }
          const { listingText, booking, ...showing } = session;
          showing.seatMap = seatMap;
          showings.push(showing);
        }
      } finally {
        await page.close();
      }
    }
  } finally {
    await browser.close();
  }

  return {
    film: { id: slugify(film.filmTitle), title: film.filmTitle, subtitle: "Live Vue scan", initials: initials(film.filmTitle) },
    showings,
    warnings,
  };
}

export async function searchVueFilms(query) {
  const normalized = query.trim();
  if (!normalized) return [];
  const typedFilm = { id: slugify(normalized), title: normalized, subtitle: "Search Vue for a new scan", initials: initials(normalized), slug: slugify(normalized), live: true };
  try {
    const films = await fetchVueJson("/showings/films");
    const matches = (Array.isArray(films) ? films : [])
      .filter((film) => film.filmTitle?.toLowerCase().includes(normalized.toLowerCase()) || slugify(film.filmTitle || "").includes(slugify(normalized)))
      .map((film) => ({ id: film.filmId, slug: slugify(film.filmTitle), title: film.filmTitle, subtitle: "Vue film catalogue", initials: initials(film.filmTitle) }))
      .filter((film, index, all) => all.findIndex((candidate) => candidate.id === film.id) === index)
      .slice(0, 5);
    return [typedFilm, ...matches.filter((film) => film.id !== typedFilm.id)].slice(0, 6);
  } catch {
    return [typedFilm];
  }
}
