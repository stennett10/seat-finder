import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import express from "express";
import { rankShowings } from "../src/ranking.js";
import { findLocation, searchLocations } from "./locations.js";
import { searchVueFilms, scanVue, slugify } from "./vue-scanner.js";
import { ScanStore } from "./store.js";

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const port = Number(process.env.PORT || 8787);
const dataDirectory = process.env.DATA_DIR || path.join(root, "data");
const store = new ScanStore(path.join(dataDirectory, "scans.json"));
const app = express();
const queue = [];
let workerRunning = false;

app.use(express.json({ limit: "256kb" }));
app.use((request, response, next) => {
  response.setHeader("Access-Control-Allow-Origin", process.env.CORS_ORIGIN || "http://localhost:5173");
  response.setHeader("Access-Control-Allow-Headers", "Content-Type");
  response.setHeader("Access-Control-Allow-Methods", "GET,POST,OPTIONS");
  if (request.method === "OPTIONS") return response.sendStatus(204);
  return next();
});

app.get("/api/health", (_request, response) => response.json({ ok: true, service: "seatfinder", worker: "vue-playwright" }));

app.get("/api/films/search", async (request, response) => {
  const query = String(request.query.q || "").trim();
  if (!query) return response.json({ films: [] });
  return response.json({ films: await searchVueFilms(query) });
});

app.get("/api/locations", (request, response) => {
  const locations = searchLocations({ query: String(request.query.q || "") });
  return response.json({ locations });
});

app.get("/api/scans", (_request, response) => response.json({ scans: store.list() }));
app.get("/api/scans/:id", (request, response) => {
  const scan = store.get(request.params.id);
  if (!scan) return response.status(404).json({ error: "Scan not found" });
  return response.json({ scan });
});

app.post("/api/scans", (request, response) => {
  const filmTitle = String(request.body.filmTitle || "").trim();
  const requestedLocationIds = Array.isArray(request.body.locationIds) ? request.body.locationIds : [];
  const locations = requestedLocationIds.map(findLocation).filter(Boolean);
  const groupSize = Math.max(1, Math.min(8, Number(request.body.groupSize) || 1));
  const format = request.body.format ? String(request.body.format) : "All";
  const scanMode = request.body.scanMode === "scrape" ? "scrape" : "json";
  const requestedDateWindowDays = Number(request.body.dateWindowDays);
  const dateWindowDays = Number.isFinite(requestedDateWindowDays)
    ? Math.max(0, Math.min(31, requestedDateWindowDays))
    : 3;
  if (!filmTitle) return response.status(400).json({ error: "filmTitle is required" });
  if (!locations.length) return response.status(400).json({ error: "Select at least one Vue cinema" });

  const scan = store.create({
    film: { id: slugify(filmTitle), title: filmTitle, subtitle: "Queued live Vue scan", initials: filmTitle.split(/\s+/).filter(Boolean).slice(0, 2).map((word) => word[0]).join("").toUpperCase() || "SF" },
    filmTitle,
    locationIds: locations.map((location) => location.id),
    locations,
    groupSize,
    format,
    scanMode,
    dateWindowDays,
    showings: [],
    results: [],
    warnings: [],
  });
  queue.push(scan.id);
  void runQueue();
  return response.status(202).json({ scan });
});

async function runQueue() {
  if (workerRunning || !queue.length) return;
  workerRunning = true;
  const scanId = queue.shift();
  const scan = store.get(scanId);
  if (!scan) {
    workerRunning = false;
    return runQueue();
  }
  store.update(scanId, { status: "running", progress: 4, statusMessage: scan.scanMode === "scrape" ? "Starting page-scrape worker" : "Starting JSON worker" });
  try {
    const result = await scanVue({
      filmTitle: scan.filmTitle,
      locations: scan.locations,
      format: scan.format,
      dateWindowDays: scan.dateWindowDays,
      mode: scan.scanMode,
      onProgress: (progress, statusMessage) => store.update(scanId, { progress, statusMessage }),
    });
    const showings = result.showings.filter((showing) => scan.format === "All" || showing.format === scan.format);
    const results = rankShowings(showings, scan.groupSize);
    store.update(scanId, {
      status: "complete",
      progress: 100,
      statusMessage: result.timedOut ? "Partial scan complete" : results.length ? "Scan complete" : "No compatible groups found",
      completedAt: new Date().toISOString(),
      film: result.film,
      showings,
      results,
      warnings: result.warnings,
      scanMode: result.scanMode || scan.scanMode,
      timedOut: Boolean(result.timedOut),
      fallbackAvailable: Boolean(result.fallbackAvailable),
      stats: result.stats,
    });
  } catch (error) {
    store.update(scanId, {
      status: "failed",
      progress: 100,
      error: error.message,
      errorCode: error.code || "SCAN_FAILED",
      statusMessage: "Scan failed",
      completedAt: new Date().toISOString(),
      fallbackAvailable: scan.scanMode === "json",
    });
  } finally {
    workerRunning = false;
    void runQueue();
  }
}

const distDirectory = path.join(root, "dist");
if (fs.existsSync(distDirectory)) {
  app.use(express.static(distDirectory));
  app.get(/^(?!\/api).*/, (_request, response) => response.sendFile(path.join(distDirectory, "index.html")));
}

app.listen(port, () => console.log(`SeatFinder server listening on http://localhost:${port}`));
