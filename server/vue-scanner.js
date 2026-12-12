import fs from "node:fs";
import { createSeatMapFromRows } from "../src/ranking.js";

const VUE_ORIGIN = "https://www.myvue.com";
const VUE_API_ORIGIN = VUE_ORIGIN + "/api/microservice";
const BOOKING_LINK = /\/book-tickets\/summary\/(\d+)\/([^/]+)\/([^/?#]+)/i;
export const DEFAULT_DATE_WINDOW_DAYS = 3;
export const DEFAULT_SEAT_CONCURRENCY = 128;
const JSON_REQUEST_TIMEOUT_MS = 15000;

export class JsonEndpointError extends Error {
  constructor(message, cause) {
    super(message, { cause });
    this.name = "JsonEndpointError";
    this.code = "JSON_ENDPOINTS_UNAVAILABLE";
  }
}

export class JsonRequestTimeoutError extends Error {
  constructor(message, cause) {
    super(message, { cause });
    this.name = "JsonRequestTimeoutError";
    this.code = "JSON_REQUEST_TIMEOUT";
  }
}

function isTimeoutError(error) {
  return error?.name === "TimeoutError" || error?.name === "AbortError" || error?.code === "ETIMEDOUT";
}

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

async function fetchVueJson(path, timeoutMs = 3000) {
  const response = await fetch(VUE_API_ORIGIN + path, {
    headers: { Accept: "application/json" },
    signal: AbortSignal.timeout(timeoutMs),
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
    key: `${year}-${String(month).padStart(2, "0")}-${String(day).padStart(2, "0")}`,
    date: String(day).padStart(2, "0") + " " + date.toLocaleString("en-GB", { month: "short", timeZone: "UTC" }) + " " + year,
    weekday: date.toLocaleString("en-GB", { weekday: "short", timeZone: "UTC" }),
  };
}

function dateKey(value) {
  const date = new Date(value);
  return `${date.getUTCFullYear()}-${String(date.getUTCMonth() + 1).padStart(2, "0")}-${String(date.getUTCDate()).padStart(2, "0")}`;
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

export function mapVueShowings({ film, location, payload, dateWindowDays = 0, format = "All", referenceDate = new Date() }) {
  const result = Array.isArray(payload) ? payload : payload?.result;
  const groups = Array.isArray(result?.[0]?.showingGroups) ? result[0].showingGroups : result;
  if (!Array.isArray(groups)) return [];
  const todayKey = dateKey(referenceDate);
  const selectedDateKeys = dateWindowDays
    ? new Set([...new Set(groups
      .map((group) => dateParts(group.date))
      .filter((date) => date && date.key >= todayKey)
      .map((date) => date.key))]
      .sort()
      .slice(0, dateWindowDays))
    : null;
  return groups.flatMap((group) => {
    const date = dateParts(group.date);
    if (!date || (selectedDateKeys && !selectedDateKeys.has(date.key)) || !Array.isArray(group.sessions)) return [];
    return group.sessions.flatMap((session) => {
      const startTime = timePart(session.showTimeWithTimeZone || session.startTime);
      const endTime = timePart(session.endTime);
      if (!session.sessionId || !session.bookingUrl || !startTime || !endTime) return [];
      if (session.isSoldOut || session.isBookingAvailable === false) return [];
      const text = sessionText(session);
      const detectedFormat = detectFormat(text);
      if (format !== "All" && detectedFormat !== format) return [];
      const booking = String(session.bookingUrl).match(BOOKING_LINK);
      return [{
        id: "vue-" + (booking?.[3] || session.sessionId),
        filmId: slugify(film.filmTitle),
        locationId: location.id,
        date: date.date,
        weekday: date.weekday,
        startTime,
        endTime,
        format: detectedFormat,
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
  const cleaned = String(value).trim().replace(/\s+/g, " ");
  const normalized = cleaned.toLowerCase();
  if (/^ultra\s*lux$/.test(normalized)) return "Ultra Lux";
  if (/^lux(?:\s+(?:saver|super\s+saver))?$/.test(normalized)) return cleaned.replace(/\b\w/g, (character) => character.toUpperCase());
  if (/standard|regular|general/.test(normalized)) return "Standard";
  if (/luxe|luxury|recliner/.test(normalized)) return cleaned.replace(/\b\w/g, (character) => character.toUpperCase());
  if (/premium|vip|deluxe|comfort/.test(normalized)) return "Premium";
  return cleaned.replace(/\b\w/g, (character) => character.toUpperCase());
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
      layoutColumn: record.layoutColumn ?? record.columnIndex,
      layoutRowIndex: record.layoutRowIndex ?? record.rowIndex,
      largeSeats: Boolean(record.largeSeats),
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
    const definition = rows.get(row) || { row, rowIndex: record.layoutRowIndex, seats: [] };
    if (!definition.seats.some((seat) => seat.number === Number(match[2]))) definition.seats.push({
      number: Number(match[2]),
      available: record.available,
      typeKey: record.typeKey,
      typeLabel: record.typeLabel,
      layoutColumn: record.layoutColumn,
      largeSeats: record.largeSeats,
    });
    rows.set(row, definition);
  }
  return createSeatMapFromRows([...rows.values()], { entryExits });
}

function mapVueSeatPayload(payload, seed) {
  const result = payload?.result || {};
  const rows = result.seatRows;
  if (!Array.isArray(rows)) return null;
  const areaNamesByCode = new Map((result.areaCategories || [])
    .filter((category) => category?.areaCategoryCode && category?.areaName)
    .map((category) => [String(category.areaCategoryCode), category.areaName]));
  const areaGeometryByCode = new Map((result.areaCategories || [])
    .filter((category) => category?.areaCategoryCode)
    .map((category) => [String(category.areaCategoryCode), category]));
  const records = rows.flatMap((row) => (row.columns || []).filter(Boolean).map((seat) => ({
    ...seat,
    name: seatNameForRow(row.rowLabel || row.label, seat),
    seatTypeName: areaNamesByCode.get(String(seat.areaCategoryCode)) || seat.seatTypeName,
    layoutColumn: seat.columnIndex,
    layoutRowIndex: row.rowIndex,
    largeSeats: Boolean(areaGeometryByCode.get(String(seat.areaCategoryCode))?.largeSeats),
    available: [0, 3, 7].includes(seat.seatStatus),
  })));
  return buildSeatMap(records, seed, accessPointsFromPayload(payload));
}

export function mapVueSeats(payload, seed = 0) {
  return mapVueSeatPayload(payload, seed);
}

export function seatEndpointFromBookingHref(href) {
  const booking = String(href || "").match(BOOKING_LINK);
  return booking ? `${VUE_API_ORIGIN}/booking/Session/${booking[1]}/${booking[3]}/seats` : null;
}

async function readJsonFromPage(page, endpoint, timeoutMs = 15000) {
  const startedAt = Date.now();
  let response;
  for (let attempt = 0; attempt < 2; attempt += 1) {
    const remaining = timeoutMs - (Date.now() - startedAt);
    if (remaining <= 0) break;
    try {
      response = await page.evaluate(async ({ url, timeout }) => {
        const controller = new AbortController();
        const timer = window.setTimeout(() => controller.abort(), timeout);
        try {
          const result = await fetch(url, { headers: { Accept: "application/json" }, signal: controller.signal });
          return { status: result.status, text: await result.text() };
        } catch (error) {
          return { status: 0, error: error.message, errorName: error.name };
        } finally {
          window.clearTimeout(timer);
        }
      }, { url: endpoint, timeout: remaining });
    } catch (error) {
      throw new JsonEndpointError("Could not execute a Vue JSON request.", error);
    }
    if (![401, 403].includes(response.status) || attempt === 1) break;
    await page.waitForTimeout(Math.min(200, Math.max(0, timeoutMs - (Date.now() - startedAt))));
  }
  if (!response || response.status !== 200) {
    if (response?.status === 0 && (response.errorName === "AbortError" || /abort|timeout/i.test(response.error || ""))) {
      throw new JsonRequestTimeoutError("Vue JSON request timed out.");
    }
    throw new JsonEndpointError(`Vue JSON endpoint returned ${response?.status || "no response"} for ${endpoint}${response?.error ? ` (${response.error})` : ""}`);
  }
  try {
    return JSON.parse(response.text);
  } catch (error) {
    throw new JsonEndpointError("Vue JSON endpoint returned invalid JSON.", error);
  }
}

async function readSeatMapJson(page, href, seed, timeoutMs) {
  const endpoint = seatEndpointFromBookingHref(href);
  if (!endpoint) throw new JsonEndpointError("Vue booking URL did not contain a session seat endpoint.");
  const payload = await readJsonFromPage(page, endpoint, timeoutMs);
  const seatMap = mapVueSeatPayload(payload, seed);
  if (!seatMap) throw new JsonEndpointError("Vue JSON seat payload did not contain a usable seat map.");
  return seatMap;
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
    columnIndex: Number(element.getAttribute("data-column")) || undefined,
    rowIndex: Number(element.getAttribute("data-row")) || undefined,
    available: !element.matches('[aria-disabled="true"], [disabled], .disabled, [class*="unavailable" i], [class*="occupied" i]'),
  })));
  const accessPoints = await page.locator('[data-test*="entrance"], [data-test*="exit"], [class*="entrance"], [class*="exit"]').evaluateAll((elements) => elements.map((element) => element.getAttribute("aria-label") || element.getAttribute("title") || element.innerText || "").filter(Boolean));
  return buildSeatMap(records, seed, accessPoints.map(normalizeAccessPoint));
}

async function readVueSessionPayload(page, film, cinema, { prime = true, timeoutMs = 30000, preferDirect = false } = {}) {
  const apiPath = "/showings/cinemas/" + encodeURIComponent(cinema.cinemaId) + "/films";
  const endpoint = VUE_API_ORIGIN + apiPath + "?filmId=" + encodeURIComponent(film.filmId) + "&minEmbargoLevel=1&includesSession=true&includeSessionAttributes=true";
  if (!prime) {
    try {
      return (await readJsonFromPage(page, endpoint, timeoutMs)).result;
    } catch {
      // Re-prime the shared browser session if Vue rotated its auth token.
    }
  }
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
  }, { timeout: preferDirect ? Math.min(2000, timeoutMs) : timeoutMs }).catch(() => null);
  const venueSlug = pathSlug(cinema.whatsOnUrl);
  const filmSlug = pathSlug(film.filmUrl) || slugify(film.filmTitle);
  try {
    await page.goto(VUE_ORIGIN + "/cinema/" + venueSlug + "/film/" + filmSlug, { waitUntil: "domcontentloaded", timeout: timeoutMs });
  } catch (error) {
    if (isTimeoutError(error)) throw new JsonRequestTimeoutError("Vue film page timed out while establishing JSON access.", error);
    throw new JsonEndpointError("Vue film page could not be opened to establish JSON access.", error);
  }
  if (preferDirect) {
    try {
      return (await readJsonFromPage(page, endpoint, Math.min(2000, timeoutMs))).result;
    } catch (error) {
      const apiResponse = await responsePromise;
      if (apiResponse) return (await apiResponse.json()).result;
      throw error;
    }
  }
  const apiResponse = await responsePromise;
  if (apiResponse) return (await apiResponse.json()).result;

  return (await readJsonFromPage(page, endpoint, timeoutMs)).result;
}

function showingWithSeatMap(session, seatMap) {
  const { listingText, booking, ...showing } = session;
  return { ...showing, seatMap };
}

async function readJsonSeatMaps({ page, sessions, location, locationIndex, locationCount, onProgress, concurrency }) {
  const results = [];
  let nextIndex = 0;
  let completed = 0;
  let failures = 0;
  let requestTimeouts = 0;

  const updateProgress = () => {
    completed += 1;
    onProgress?.(60 + Math.round(((locationIndex + completed / sessions.length) / Math.max(1, locationCount)) * 35), "Reading seats at " + location.name);
  };

  const worker = async () => {
    while (true) {
      const sessionIndex = nextIndex;
      nextIndex += 1;
      if (sessionIndex >= sessions.length) return;
      const session = sessions[sessionIndex];
      try {
        const seatMap = await readSeatMapJson(page, session.href, locationIndex * 1000 + sessionIndex, JSON_REQUEST_TIMEOUT_MS);
        results[sessionIndex] = showingWithSeatMap(session, seatMap);
      } catch (error) {
        if (error.code === "JSON_REQUEST_TIMEOUT") requestTimeouts += 1;
        else failures += 1;
      } finally {
        updateProgress();
      }
    }
  };

  await Promise.all(Array.from({ length: Math.min(concurrency, sessions.length) }, worker));
  return { showings: results.filter(Boolean), failures, requestTimeouts };
}

export async function scanVue({
  filmTitle,
  locations,
  format = "All",
  dateWindowDays = DEFAULT_DATE_WINDOW_DAYS,
  mode = "json",
  seatConcurrency = DEFAULT_SEAT_CONCURRENCY,
  onProgress,
}) {
  const warnings = [];
  const showings = [];
  const normalizedMode = mode === "scrape" ? "scrape" : "json";
  const normalizedDateWindowDays = Math.max(0, Math.min(31, Number(dateWindowDays) || 0));
  let films;
  try {
    films = await fetchVueJson("/showings/films");
  } catch (error) {
    if (normalizedMode === "json") {
      if (isTimeoutError(error)) throw new JsonRequestTimeoutError("Vue film catalogue JSON request timed out.", error);
      throw new JsonEndpointError("Vue film catalogue JSON endpoint is unavailable.", error);
    }
    throw error;
  }
  const film = findVueFilm(Array.isArray(films) ? films : [], filmTitle);
  if (!film) {
    return {
      film: { id: slugify(filmTitle), title: filmTitle, subtitle: "Live Vue scan", initials: initials(filmTitle) },
      showings: [],
      warnings: ["Vue did not find a film matching “" + filmTitle + "”."],
    };
  }
  let cinemasPayload;
  try {
    cinemasPayload = await fetchVueJson("/showings/cinemas");
  } catch (error) {
    if (normalizedMode === "json") {
      if (isTimeoutError(error)) throw new JsonRequestTimeoutError("Vue cinema directory JSON request timed out.", error);
      throw new JsonEndpointError("Vue cinema directory JSON endpoint is unavailable.", error);
    }
    throw error;
  }
  const cinemas = flattenVueCinemas(cinemasPayload);
  const { chromium } = await import("playwright");
  const executablePath = process.env.PLAYWRIGHT_EXECUTABLE_PATH || chromium.executablePath();
  if (!fs.existsSync(executablePath)) throw new Error("Playwright Chromium is not installed. Run npx playwright install chromium or use the Docker deployment.");
  const browser = await chromium.launch({ headless: true, executablePath, timeout: 30000 });
  const jsonPage = normalizedMode === "json" ? await browser.newPage() : null;
  let jsonSessionPrimed = false;
  let seatFailures = 0;
  let requestTimeouts = 0;
  let sessionsConsidered = 0;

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
      if (normalizedMode === "json") {
        const sessionPayload = await readVueSessionPayload(jsonPage, film, cinema, {
          prime: !jsonSessionPrimed,
          timeoutMs: JSON_REQUEST_TIMEOUT_MS,
          preferDirect: true,
        });
        jsonSessionPrimed = true;
        const sessions = mapVueShowings({ film, location, payload: sessionPayload, dateWindowDays: normalizedDateWindowDays, format });
        if (!sessions.length) {
          warnings.push(location.name + ": Vue returned no bookable sessions.");
          continue;
        }
        sessionsConsidered += sessions.length;
        const result = await readJsonSeatMaps({
          page: jsonPage,
          sessions,
          location,
          locationIndex,
          locationCount: locations.length,
          onProgress,
          concurrency: Math.max(1, Math.min(128, Number(seatConcurrency) || DEFAULT_SEAT_CONCURRENCY)),
        });
        showings.push(...result.showings);
        seatFailures += result.failures;
        requestTimeouts += result.requestTimeouts;
        if (result.failures) warnings.push(location.name + ": " + result.failures + " seat JSON responses were unavailable.");
        continue;
      }

      const page = await browser.newPage();
      try {
        const sessionPayload = await readVueSessionPayload(page, film, cinema);
        const sessions = mapVueShowings({ film, location, payload: sessionPayload, dateWindowDays: normalizedDateWindowDays, format });
        sessionsConsidered += sessions.length;
        if (!sessions.length) {
          warnings.push(location.name + ": Vue returned no bookable sessions.");
          continue;
        }
        for (const [sessionIndex, session] of sessions.entries()) {
          onProgress?.(60 + Math.round(((locationIndex + sessionIndex / sessions.length) / Math.max(1, locations.length)) * 35), "Reading seats at " + location.name);
          const seatMap = await readSeatMap(page, session.href, locationIndex * 1000 + sessionIndex);
          if (!seatMap) {
            warnings.push(location.name + " " + session.startTime + ": the seat map was not available.");
            continue;
          }
          showings.push(showingWithSeatMap(session, seatMap));
        }
      } finally {
        await page.close();
      }
    }
  } finally {
    await jsonPage?.close();
    await browser.close();
  }

  if (normalizedMode === "json" && sessionsConsidered > 0 && !showings.length && seatFailures > 0) {
    throw new JsonEndpointError("Vue JSON seat endpoints did not return any usable seat maps.");
  }

  return {
    film: { id: slugify(film.filmTitle), title: film.filmTitle, subtitle: "Live Vue scan", initials: initials(film.filmTitle) },
    showings,
    warnings,
    scanMode: normalizedMode,
    fallbackAvailable: normalizedMode === "json" && seatFailures > 0,
    stats: { sessionsConsidered, seatFailures, requestTimeouts },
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
