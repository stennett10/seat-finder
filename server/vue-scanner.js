import fs from "node:fs";
import { createSeatMap, SEAT_ROWS } from "../src/ranking.js";

const VUE_ORIGIN = "https://www.myvue.com";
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

function parseTime(value) {
  const match = value.match(/\b(\d{1,2})(?::(\d{2}))?\s*(am|pm)?\b/i);
  if (!match) return null;
  let hour = Number(match[1]);
  const minute = Number(match[2] || 0);
  const meridiem = match[3]?.toLowerCase();
  if (meridiem === "pm" && hour < 12) hour += 12;
  if (meridiem === "am" && hour === 12) hour = 0;
  return `${String(hour).padStart(2, "0")}:${String(minute).padStart(2, "0")}`;
}

function parseDate(value) {
  const match = value.match(/\b(?:Mon|Tue|Wed|Thu|Fri|Sat|Sun)[a-z]*\s+(\d{1,2})\s+(Jan|Feb|Mar|Apr|May|Jun|Jul|Aug|Sep|Oct|Nov|Dec)[a-z]*(?:\s+(20\d{2}))?/i) || value.match(/\b(\d{1,2})\s+(Jan|Feb|Mar|Apr|May|Jun|Jul|Aug|Sep|Oct|Nov|Dec)[a-z]*(?:\s+(20\d{2}))?/i);
  if (!match) return null;
  const year = Number(match[3] || new Date().getFullYear());
  const date = new Date(`${match[1]} ${match[2]} ${year}`);
  if (Number.isNaN(date.getTime())) return null;
  return {
    date: `${String(date.getDate()).padStart(2, "0")} ${date.toLocaleString("en-GB", { month: "short" })} ${year}`,
    weekday: date.toLocaleString("en-GB", { weekday: "short" }),
  };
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

async function readShowings(page, location, filmTitle) {
  const links = await page.locator('a[href*="/book-tickets/summary/"]').evaluateAll((elements) => elements.map((element) => {
    const container = element.closest("li, article, section, div") || element;
    return { href: element.href, text: `${element.innerText || ""} ${container.innerText || ""}`.replace(/\s+/g, " ").trim() };
  }));
  const unique = new Map();
  for (const link of links) unique.set(link.href, link);

  return [...unique.values()].map((link, index) => {
    const date = parseDate(link.text) || { date: "Date pending", weekday: "" };
    const times = [...link.text.matchAll(/\b(?:[01]?\d|2[0-3])(?::[0-5]\d)\s*(?:am|pm)?\b|\b(?:1[0-2]|0?\d)\s*(?:am|pm)\b/gi)].map((match) => parseTime(match[0])).filter(Boolean);
    const booking = link.href.match(BOOKING_LINK);
    return {
      id: `vue-${booking?.[3] || `${location.id}-${index}`}`,
      filmId: slugify(filmTitle),
      locationId: location.id,
      date: date.date,
      weekday: date.weekday,
      startTime: times[0] || "Time pending",
      endTime: times[1] || "",
      format: detectFormat(link.text),
      room: detectRoom(link.text),
      price: "See Vue",
      href: link.href,
      listingText: link.text,
      booking,
    };
  });
}

function seatKeyFromRecord(record) {
  const match = `${record.name || ""} ${record.label || ""} ${record.title || ""} ${record.text || ""}`.match(/\b([A-HJ-K])\s*0?(\d{1,2})\b/i);
  return match ? `${match[1].toUpperCase()}${Number(match[2])}` : null;
}

function buildSeatMap(records, seed = 0) {
  const parsed = records.map((record) => ({ key: seatKeyFromRecord(record), unavailable: /occupied|sold|taken|unavailable|disabled|blocked/i.test(`${record.name} ${record.label} ${record.title} ${record.text}`) })).filter((record) => record.key);
  if (parsed.length < 10) return null;
  const map = createSeatMap({ seed });
  for (const row of map.rows) {
    for (const seat of row.seats) {
      const match = parsed.find((record) => record.key === seat.key);
      seat.available = Boolean(match && !match.unavailable);
    }
  }
  return map;
}

async function readSeatMap(page, href, seed) {
  await page.goto(href, { waitUntil: "domcontentloaded", timeout: 60000 });
  await page.waitForTimeout(1200);
  const records = await page.locator('[data-test*="seat"], [class*="seat-map__seat"], [aria-label*="seat" i]').evaluateAll((elements) => elements.map((element) => ({
    name: element.getAttribute("data-seat") || element.getAttribute("data-seat-name") || element.getAttribute("data-testid"),
    label: element.getAttribute("aria-label"),
    title: element.getAttribute("title"),
    text: element.innerText || "",
  })));
  return buildSeatMap(records, seed);
}

export async function scanVue({ filmTitle, locations, onProgress }) {
  const filmSlug = slugify(filmTitle);
  const warnings = [];
  const showings = [];
  const { chromium } = await import("playwright");
  const executablePath = chromium.executablePath();
  if (!fs.existsSync(executablePath)) throw new Error("Playwright Chromium is not installed. Run `npx playwright install chromium` or use the Docker deployment.");
  const browser = await chromium.launch({ headless: true, timeout: 30000 });

  try {
    for (const [locationIndex, location] of locations.entries()) {
      onProgress?.(10 + Math.round((locationIndex / Math.max(1, locations.length)) * 50), `Reading ${location.name}`);
      const page = await browser.newPage();
      const url = `${VUE_ORIGIN}/cinema/${location.slug}/film/${filmSlug}`;
      try {
        const response = await page.goto(url, { waitUntil: "domcontentloaded", timeout: 60000 });
        if (!response || response.status() >= 400) {
          warnings.push(`${location.name}: Vue returned ${response?.status() || "no response"} for ${filmTitle}.`);
          continue;
        }
        await page.waitForTimeout(800);
        const sessions = await readShowings(page, location, filmTitle);
        if (!sessions.length) {
          warnings.push(`${location.name}: no bookable showings were found.`);
          continue;
        }
        for (const [sessionIndex, session] of sessions.entries()) {
          onProgress?.(60 + Math.round(((locationIndex + sessionIndex / sessions.length) / Math.max(1, locations.length)) * 35), `Reading seats at ${location.name}`);
          const seatMap = session.href ? await readSeatMap(page, session.href, locationIndex * 100 + sessionIndex) : null;
          if (!seatMap) {
            warnings.push(`${location.name} ${session.startTime}: the seat map was not available.`);
            continue;
          }
          const { listingText, booking, ...showing } = session;
          showing.seatMap = seatMap;
          showings.push(showing);
        }
      } catch (error) {
        warnings.push(`${location.name}: ${error.message}`);
      } finally {
        await page.close();
      }
    }
  } finally {
    await browser.close();
  }

  return {
    film: { id: filmSlug, title: filmTitle, subtitle: "Live Vue scan", initials: initials(filmTitle) },
    showings,
    warnings,
  };
}

export async function searchVueFilms(query) {
  const normalized = query.trim();
  if (!normalized) return [];
  const typedFilm = { id: slugify(normalized), title: normalized, subtitle: "Search Vue for a new scan", initials: initials(normalized), slug: slugify(normalized), live: true };
  try {
    const response = await fetch(`${VUE_ORIGIN}/whats-on`);
    const html = await response.text();
    const matches = [...html.matchAll(/href="\/film\/([^"/?#]+)"[^>]*>([^<]+)</gi)]
      .map((match) => ({ id: match[1], slug: match[1], title: match[2].replace(/\s+/g, " ").trim(), subtitle: "Vue film catalogue", initials: initials(match[2]) }))
      .filter((film, index, all) => all.findIndex((candidate) => candidate.id === film.id) === index)
      .filter((film) => film.title.toLowerCase().includes(normalized.toLowerCase()) || film.id.includes(slugify(normalized)))
      .slice(0, 5);
    return [typedFilm, ...matches.filter((film) => film.id !== typedFilm.id)].slice(0, 6);
  } catch {
    return [typedFilm];
  }
}
