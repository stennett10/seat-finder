import React, { useEffect, useMemo, useRef, useState } from "react";
import { createRoot } from "react-dom/client";
import {
  ArrowUpRight, CalendarDays, Check, ChevronDown, Clock3, Crosshair, DoorOpen, Film,
  LoaderCircle, MapPin, MapPinned, Minus, Play, Plus, RotateCcw, Search, SlidersHorizontal,
  Star, Ticket, Users, WandSparkles, X,
} from "lucide-react";
import { createScan, getScan, searchFilms } from "./api";
import { FILMS, LOCATIONS } from "./data";
import { MAX_DEFAULT_DISPLAY_LAYOUT_WIDTH, rankShowings } from "./ranking";
import RankingGuide from "./RankingGuide";
import "./styles.css";

const formats = ["All", "70mm IMAX", "Laser", "Standard"];
const FAVOURITE_LOCATION_IDS_KEY = "seatfinder:favourite-location-ids";
const FULL_DAY_MINUTES = 24 * 60;
const FILTER_STEP_MINUTES = 30;

function timeToMinutes(value) {
  const [hours, minutes] = String(value || "").split(":").map(Number);
  return Number.isFinite(hours) && Number.isFinite(minutes) ? (hours * 60) + minutes : null;
}

function formatTimeWindow(minutes) {
  if (minutes >= FULL_DAY_MINUTES) return "24:00";
  return `${String(Math.floor(minutes / 60)).padStart(2, "0")}:${String(minutes % 60).padStart(2, "0")}`;
}

function TimeWindowFilter({ label, min, max, onChange }) {
  const rangeStart = `${(min / FULL_DAY_MINUTES) * 100}%`;
  const rangeWidth = `${((max - min) / FULL_DAY_MINUTES) * 100}%`;
  const updateMin = (event) => onChange({ min: Math.min(Number(event.target.value), max - FILTER_STEP_MINUTES), max });
  const updateMax = (event) => onChange({ min, max: Math.max(Number(event.target.value), min + FILTER_STEP_MINUTES) });

  return <fieldset className="filter-group time-filter">
    <legend>{label}</legend>
    <div className="filter-range-heading"><strong>{min === 0 && max === FULL_DAY_MINUTES ? "Any time" : `${formatTimeWindow(min)} – ${formatTimeWindow(max)}`}</strong><span>local time</span></div>
    <div className="range-slider" style={{ "--range-start": rangeStart, "--range-width": rangeWidth }}>
      <input className="range-input range-input-min" type="range" min="0" max={FULL_DAY_MINUTES} step={FILTER_STEP_MINUTES} value={min} onChange={updateMin} aria-label={`${label} from`} />
      <input className="range-input range-input-max" type="range" min="0" max={FULL_DAY_MINUTES} step={FILTER_STEP_MINUTES} value={max} onChange={updateMax} aria-label={`${label} to`} />
    </div>
    <div className="range-endpoints"><span>00:00</span><span>24:00</span></div>
  </fieldset>;
}

function readFavouriteLocationIds() {
  try {
    const stored = window.localStorage.getItem(FAVOURITE_LOCATION_IDS_KEY);
    const parsed = stored ? JSON.parse(stored) : [];
    return Array.isArray(parsed) ? parsed.filter((id) => typeof id === "string") : [];
  } catch {
    return [];
  }
}

function wait(milliseconds) {
  return new Promise((resolve) => window.setTimeout(resolve, milliseconds));
}

function formatShowingDate(date) {
  return date.replace(/\s2026|\s2027/, "");
}

function App() {
  const guideTriggerRef = useRef(null);
  const [view, setView] = useState(() => new URLSearchParams(window.location.search).get("view") === "ranking-guide" ? "guide" : "finder");
  const [selectedFilmId, setSelectedFilmId] = useState("dune");
  const [customFilm, setCustomFilm] = useState(null);
  const [liveShowings, setLiveShowings] = useState(null);
  const [selectedLocationIds, setSelectedLocationIds] = useState(["manchester-printworks"]);
  const [favouriteLocationIds, setFavouriteLocationIds] = useState(() => readFavouriteLocationIds());
  const locations = LOCATIONS;
  const [filmQuery, setFilmQuery] = useState("");
  const [filmOpen, setFilmOpen] = useState(false);
  const [remoteFilmMatches, setRemoteFilmMatches] = useState([]);
  const [locationOpen, setLocationOpen] = useState(false);
  const [locationQuery, setLocationQuery] = useState("");
  const [groupSize, setGroupSize] = useState(2);
  const [format, setFormat] = useState("All");
  const [dateWindowDays, setDateWindowDays] = useState(3);
  const [selectedId, setSelectedId] = useState("");
  const [search, setSearch] = useState("");
  const [filtersOpen, setFiltersOpen] = useState(true);
  const [startTimeWindow, setStartTimeWindow] = useState({ min: 0, max: FULL_DAY_MINUTES });
  const [endTimeWindow, setEndTimeWindow] = useState({ min: 0, max: FULL_DAY_MINUTES });
  const [minimumScore, setMinimumScore] = useState(0);
  const [seatType, setSeatType] = useState("All");
  const [minimumOpenSeats, setMinimumOpenSeats] = useState(0);
  const [scanId, setScanId] = useState("");
  const [scanStatus, setScanStatus] = useState("fixture");
  const [scanProgress, setScanProgress] = useState(0);
  const [scanMessage, setScanMessage] = useState("");
  const [scanWarnings, setScanWarnings] = useState([]);
  const [scanError, setScanError] = useState("");
  const [scanMode, setScanMode] = useState("json");
  const [scanFallbackAvailable, setScanFallbackAvailable] = useState(false);
  const [isScanning, setIsScanning] = useState(false);

  const selectedFilm = customFilm || FILMS.find((film) => film.id === selectedFilmId) || FILMS[0];
  const selectedLocations = selectedLocationIds
    .map((id) => locations.find((location) => location.id === id) || LOCATIONS.find((location) => location.id === id))
    .filter(Boolean);
  const fixtureMatches = FILMS.filter((film) => film.title.toLowerCase().includes(filmQuery.trim().toLowerCase())).slice(0, 5);
  const remoteOnlyMatches = remoteFilmMatches.filter((film) => !fixtureMatches.some((fixture) => fixture.id === film.id));
  const favouriteLocationIdSet = useMemo(() => new Set(favouriteLocationIds), [favouriteLocationIds]);
  const locationOptions = useMemo(() => {
    const query = locationQuery.trim().toLowerCase();
    return locations
      .filter((location) => !query || `${location.name} ${location.city}`.toLowerCase().includes(query))
      .sort((a, b) => Number(favouriteLocationIdSet.has(b.id)) - Number(favouriteLocationIdSet.has(a.id)));
  }, [locations, locationQuery, favouriteLocationIdSet]);
  const favouriteLocationOptions = locationOptions.filter((location) => favouriteLocationIdSet.has(location.id));
  const directoryLocationOptions = locationOptions.filter((location) => !favouriteLocationIdSet.has(location.id));
  const activeShowings = liveShowings ?? selectedFilm.showings;
  const selectedLocationShowings = activeShowings.filter((showing) => selectedLocationIds.includes(showing.locationId));
  const formatCounts = useMemo(() => formats.reduce((counts, value) => {
    counts[value] = value === "All" ? selectedLocationShowings.length : selectedLocationShowings.filter((showing) => showing.format === value).length;
    return counts;
  }, {}), [selectedLocationShowings]);
  const rankedResults = useMemo(() => rankShowings(
    selectedLocationShowings.filter((showing) => format === "All" || showing.format === format),
    groupSize,
    { seatTypeKey: seatType === "All" ? null : seatType },
  ), [selectedLocationShowings, format, groupSize, seatType]);
  const seatTypeOptions = useMemo(() => {
    const types = new Map();
    selectedLocationShowings.forEach((showing) => {
      const kinds = showing.seatMap?.seatKinds || [];
      if (kinds.length === 0) types.set("standard", { key: "standard", label: "Standard" });
      kinds.forEach((kind) => types.set(kind.key, kind));
    });
    return [{ key: "All", label: "Any seat type" }, ...types.values()];
  }, [selectedLocationShowings]);
  const filteredResults = useMemo(() => {
    const query = search.trim().toLowerCase();
    return rankedResults.filter((result) => {
      const startMinutes = timeToMinutes(result.startTime);
      const endMinutes = timeToMinutes(result.endTime);
      const matchesQuery = !query || `${result.date} ${result.startTime} ${result.endTime} ${result.bestGroup.seatRange} ${result.format} ${result.room} ${result.locationId}`.toLowerCase().includes(query);
      return matchesQuery
        && startMinutes !== null && startMinutes >= startTimeWindow.min && startMinutes <= startTimeWindow.max
        && endMinutes !== null && endMinutes >= endTimeWindow.min && endMinutes <= endTimeWindow.max
        && result.bestGroup.score >= minimumScore
        && result.available >= minimumOpenSeats;
    });
  }, [rankedResults, search, startTimeWindow, endTimeWindow, minimumScore, minimumOpenSeats]);
  const selected = filteredResults.find((result) => result.id === selectedId) ?? filteredResults[0] ?? null;
  const activeFilterCount = [
    format !== "All",
    startTimeWindow.min > 0 || startTimeWindow.max < FULL_DAY_MINUTES,
    endTimeWindow.min > 0 || endTimeWindow.max < FULL_DAY_MINUTES,
    minimumScore > 0,
    seatType !== "All",
    minimumOpenSeats > 0,
  ].filter(Boolean).length;

  useEffect(() => {
    if (seatType !== "All" && !seatTypeOptions.some((option) => option.key === seatType)) setSeatType("All");
  }, [seatType, seatTypeOptions]);
  const scanComplete = scanStatus === "fixture" || scanStatus === "complete";
  const selectedSeatKinds = selected?.seatMap?.seatKinds || [];
  const selectedAccessPoints = selected?.seatMap?.entryExits || [];
  const selectedSeatLayoutWidth = selected?.seatMap?.layoutWidth || 1;
  const seatDisplayWidth = Math.max(MAX_DEFAULT_DISPLAY_LAYOUT_WIDTH, selectedSeatLayoutWidth, ...selectedLocationShowings.map((showing) => showing.seatMap?.layoutWidth || 0));
  const selectedSeatLayoutOffset = (seatDisplayWidth - selectedSeatLayoutWidth) / 2;
  const showSeatKinds = selectedSeatKinds.length > 1 || selectedSeatKinds.some((kind) => kind.key !== "standard");

  useEffect(() => {
    const syncView = () => setView(new URLSearchParams(window.location.search).get("view") === "ranking-guide" ? "guide" : "finder");
    window.addEventListener("popstate", syncView);
    window.addEventListener("hashchange", syncView);
    return () => {
      window.removeEventListener("popstate", syncView);
      window.removeEventListener("hashchange", syncView);
    };
  }, []);

  useEffect(() => {
    if (view === "finder") guideTriggerRef.current?.focus();
  }, [view]);

  useEffect(() => {
    try {
      window.localStorage.setItem(FAVOURITE_LOCATION_IDS_KEY, JSON.stringify(favouriteLocationIds));
    } catch {
      // Favourites still work for the current session when storage is unavailable.
    }
  }, [favouriteLocationIds]);

  const openRankingGuide = () => {
    const url = new URL(window.location.href);
    url.searchParams.set("view", "ranking-guide");
    url.hash = "";
    window.history.pushState({}, "", `${url.pathname}${url.search}`);
    setView("guide");
    window.scrollTo({ top: 0, behavior: "smooth" });
  };

  const closeRankingGuide = () => {
    const url = new URL(window.location.href);
    url.searchParams.delete("view");
    url.hash = "";
    window.history.replaceState({}, "", `${url.pathname}${url.search}`);
    setView("finder");
    window.scrollTo({ top: 0, behavior: "smooth" });
  };

  useEffect(() => {
    if (!filmOpen || filmQuery.trim().length < 2) {
      setRemoteFilmMatches([]);
      return undefined;
    }
    let cancelled = false;
    const timer = window.setTimeout(async () => {
      try {
        const response = await searchFilms(filmQuery.trim());
        if (!cancelled) setRemoteFilmMatches(response.films || []);
      } catch {
        if (!cancelled) setRemoteFilmMatches([]);
      }
    }, 250);
    return () => { cancelled = true; window.clearTimeout(timer); };
  }, [filmOpen, filmQuery]);

  const chooseFilm = (film) => {
    const fixture = FILMS.find((candidate) => candidate.id === film.id);
    if (fixture) {
      setCustomFilm(null);
      setSelectedFilmId(fixture.id);
      setLiveShowings(null);
      setSelectedId(fixture.showings[0]?.id || "");
      setFormat("All");
      setScanStatus("fixture");
      setScanMode("json");
      setScanFallbackAvailable(false);
      setFilmQuery("");
      setFilmOpen(false);
    } else {
      setFilmQuery(film.title);
      setFilmOpen(true);
    }
    setScanError("");
  };

  const toggleLocation = (locationId) => setSelectedLocationIds((current) => current.includes(locationId)
    ? (current.length === 1 ? current : current.filter((id) => id !== locationId))
    : [...current, locationId]);

  const toggleFavourite = (locationId) => setFavouriteLocationIds((current) => current.includes(locationId)
    ? current.filter((id) => id !== locationId)
    : [...current, locationId]);

  const applyScan = (scan) => {
    if (scan.film) setCustomFilm(scan.film);
    setLiveShowings(scan.showings || []);
    setScanId(scan.id);
    setScanStatus(scan.status);
    setScanProgress(scan.progress || 0);
    setScanMessage(scan.statusMessage || "");
    setScanWarnings(scan.warnings || []);
    setScanMode(scan.scanMode || "json");
    setScanFallbackAvailable(Boolean(scan.fallbackAvailable));
    setSelectedId(scan.results?.[0]?.id || scan.showings?.[0]?.id || "");
  };

  const startScan = async (requestedMode = "json") => {
    const filmTitle = filmQuery.trim() || selectedFilm.title;
    const effectiveMode = requestedMode === "scrape" ? "scrape" : "json";
    if (!filmTitle || isScanning) return;
    setFilmOpen(false);
    setLocationOpen(false);
    setSearch("");
    setScanError("");
    setScanWarnings([]);
    setScanStatus("queued");
    setScanProgress(0);
    setScanMessage("Creating scan");
    setScanMode(effectiveMode);
    setScanFallbackAvailable(false);
    setIsScanning(true);
    try {
      const response = await createScan({ filmTitle, locationIds: selectedLocationIds, groupSize, format, dateWindowDays, scanMode: effectiveMode });
      let current = response.scan;
      setScanId(current.id);
      setCustomFilm(current.film);
      setLiveShowings([]);
      while (current.status === "queued" || current.status === "running") {
        setScanStatus(current.status);
        setScanProgress(current.progress || 0);
        setScanMessage(current.statusMessage || "Working");
        await wait(700);
        current = (await getScan(current.id)).scan;
      }
      applyScan(current);
      if (current.status === "failed") {
        setScanError(current.errorCode === "JSON_ENDPOINTS_UNAVAILABLE"
          ? "Vue JSON endpoints are not working for this scan."
          : current.error || "The scan failed. Check the worker logs for details.");
      }
    } catch (error) {
      setScanStatus("failed");
      setScanError(error.message.includes("Failed to fetch") ? "Scan service is unavailable. Start the SeatFinder server or open the Docker deployment." : error.message);
      setScanMessage("Could not create scan");
    } finally {
      setIsScanning(false);
    }
  };

  const statusLabel = scanStatus === "fixture"
    ? "Fixture preview"
    : scanStatus === "complete"
      ? "Scan complete"
      : scanStatus === "failed"
        ? "Scan failed"
        : scanStatus === "queued"
          ? "Scan queued"
          : "Scan in progress";
  const locationName = (id) => locations.find((location) => location.id === id)?.name || LOCATIONS.find((location) => location.id === id)?.name || id;
  const statusDetail = scanStatus === "fixture" ? "Saved preview data" : scanComplete ? `${scanMode === "scrape" ? "Page scrape" : "JSON scan"} · seat availability checked` : scanMessage || "Worker is checking selected Vue cinemas";
  const dateWindowLabel = dateWindowDays === 0 ? "All dates" : `Next ${dateWindowDays} showing days`;
  const clearResultFilters = () => {
    setFormat("All");
    setStartTimeWindow({ min: 0, max: FULL_DAY_MINUTES });
    setEndTimeWindow({ min: 0, max: FULL_DAY_MINUTES });
    setMinimumScore(0);
    setSeatType("All");
    setMinimumOpenSeats(0);
  };

  const renderLocationOption = (location) => {
    const checked = selectedLocationIds.includes(location.id);
    const isFavourite = favouriteLocationIdSet.has(location.id);
    return <div className={`location-option ${checked ? "is-checked" : ""}`} key={location.id}>
      <button type="button" className="picker-option location-option-select" onClick={() => toggleLocation(location.id)} aria-pressed={checked}>
        <span className="check-box">{checked && <Check size={12} />}</span>
        <span><strong>{location.name}</strong><small>{location.city}</small></span>
      </button>
      <button type="button" className={`favourite-toggle ${isFavourite ? "is-favourite" : ""}`} onClick={() => toggleFavourite(location.id)} aria-label={`${isFavourite ? "Remove" : "Add"} ${location.name} ${isFavourite ? "from" : "to"} favourites`} aria-pressed={isFavourite} title={`${isFavourite ? "Remove" : "Add"} favourite`}>
        <Star size={15} fill={isFavourite ? "currentColor" : "none"} />
      </button>
    </div>;
  };

  return (
    <div className="app-shell">
      <header className="topbar">
        <div className="brand-lockup">
          <span className="brand-mark"><Crosshair size={17} strokeWidth={2.4} /></span>
          <span className="brand-name">SeatFinder</span>
          <span className="brand-context">Seat intelligence for cinema nights</span>
        </div>
      </header>

      {view === "guide" ? <RankingGuide onBack={closeRankingGuide} /> : <main id="main-content" className="main-content">
        <div className="page-wrap">
          <section className="hero-row">
            <div>
              <h1>Find your best seats.</h1>
              <p className="hero-copy">Compare Vue showings by the seats that are actually open—then hand off to booking.</p>
            </div>
            <div className="scan-state">
              <span className={`scan-state-dot ${scanStatus === "failed" ? "is-error" : scanComplete ? "is-ready" : "is-working"}`} />
              <div><strong>{statusLabel}</strong><span>{statusDetail}{scanStatus === "complete" ? " · just now" : ""}</span></div>
            </div>
          </section>

          <section className="scan-panel" aria-label="Create a seat scan">
            <div className="scan-panel-head">
              <div><h2>Set your search</h2><p>Choose the night, venues, and group you are planning for.</p></div>
              <span className="scan-panel-note">{selectedLocations.length} {selectedLocations.length === 1 ? "venue" : "venues"} · {dateWindowLabel}</span>
            </div>
            <div className="scan-controls">
              <div className="control-block film-picker">
                <label htmlFor="film-query">Film</label>
                <div className="control-shell"><Film size={16} /><input id="film-query" value={filmQuery} placeholder={selectedFilm.title} onFocus={() => setFilmOpen(true)} onKeyDown={(event) => { if (event.key === "Enter") startScan(); }} onChange={(event) => { setFilmQuery(event.target.value); setFilmOpen(true); }} aria-label="Film to scan" /><button aria-label="Search films" onClick={() => { setFilmOpen(true); if (filmQuery.trim()) startScan(); }}><Search size={15} /></button></div>
                {filmOpen && <div className="picker-menu film-menu" role="listbox"><div className="menu-heading">Saved films</div>{fixtureMatches.map((film) => <button key={film.id} className="picker-option" onClick={() => chooseFilm(film)}><span className="film-thumb">{film.initials}</span><span><strong>{film.title}</strong><small>{film.subtitle}</small></span><ArrowUpRight size={14} /></button>)}{remoteOnlyMatches.map((film) => <button key={film.id} className="picker-option" onClick={() => chooseFilm(film)}><span className="film-thumb">{film.initials}</span><span><strong>{film.title}</strong><small>{film.subtitle}</small></span><ArrowUpRight size={14} /></button>)}{filmQuery.trim() && <button className="picker-action" onClick={startScan}><span className="picker-action-icon"><Search size={14} /></span><span><strong>Search seats for “{filmQuery.trim()}”</strong><small>Start a new live Vue scan</small></span><ArrowUpRight size={14} /></button>}{!filmQuery.trim() && !fixtureMatches.length && <div className="menu-empty">Type a film title to create a new scan.</div>}<button className="menu-dismiss" onClick={() => setFilmOpen(false)}>Close search <X size={13} /></button></div>}
              </div>

              <div className="control-block location-picker">
                <label>Vue cinemas</label>
                <button className="control-shell location-trigger" onClick={() => setLocationOpen((open) => !open)}><MapPinned size={16} /><span>{selectedLocations.length === 1 ? selectedLocations[0].name : `${selectedLocations.length} cinemas selected`}</span><ChevronDown size={15} /></button>
                {locationOpen && <div className="picker-menu location-menu"><div className="location-tools"><label className="location-search"><Search size={14} /><input value={locationQuery} onChange={(event) => setLocationQuery(event.target.value)} placeholder="Search town or cinema" aria-label="Search cinemas" /></label></div>{favouriteLocationOptions.length > 0 && <><div className="location-context location-context-favourites">Favourites</div>{favouriteLocationOptions.map(renderLocationOption)}</>}{directoryLocationOptions.length > 0 && <><div className="location-context">{favouriteLocationOptions.length > 0 ? "All Vue cinemas" : "Vue cinema directory"}</div>{directoryLocationOptions.map(renderLocationOption)}</>}{!locationOptions.length && <div className="menu-empty">No Vue cinemas match that search.</div>}<div className="menu-foot"><span>{selectedLocations.length} selected</span><button type="button" onClick={() => setLocationOpen(false)}>Done</button></div></div>}
              </div>

              <div className="control-block group-picker">
                <label>Seats together</label>
                <div className="group-control"><Users size={16} /><span className="group-control-value"><strong>{groupSize}</strong><small>{groupSize === 1 ? "person" : "people"}</small></span><button aria-label="Decrease group size" onClick={() => setGroupSize((size) => Math.max(1, size - 1))} disabled={groupSize === 1}><Minus size={14} /></button><button aria-label="Increase group size" onClick={() => setGroupSize((size) => Math.min(8, size + 1))} disabled={groupSize === 8}><Plus size={14} /></button></div>
              </div>

              <div className="control-block window-picker">
                <label htmlFor="date-window">Search window</label>
                <div className="control-shell select-shell"><CalendarDays size={16} /><select id="date-window" value={dateWindowDays} onChange={(event) => setDateWindowDays(Number(event.target.value))} aria-label="Search date window"><option value="3">Next 3 showing days</option><option value="7">Next 7 showing days</option><option value="0">All dates</option></select></div>
              </div>

              <button className={`scan-action ${isScanning ? "is-loading" : ""}`} onClick={startScan} disabled={isScanning}>{isScanning ? <LoaderCircle size={17} className="spin" /> : <Play size={15} fill="currentColor" />}{isScanning ? "Scanning seats" : filmQuery.trim() ? "Search seats" : "Scan seats"}</button>
            </div>
          </section>

          <section className="results-section" aria-label="Seat scan results">
            <div className="results-toolbar">
              <div><h2>Ranked showings</h2><p>{filteredResults.length === rankedResults.length ? `${filteredResults.length} available options` : `${filteredResults.length} of ${rankedResults.length} options`} · strongest contiguous groups first</p></div>
              <div className="results-actions">
                <label className="results-search"><Search size={15} /><input value={search} onChange={(event) => setSearch(event.target.value)} placeholder="Find a date, seat, or cinema" aria-label="Search ranked showings" /></label>
                <button className={`filter-toggle ${filtersOpen ? "is-open" : ""}`} type="button" onClick={() => setFiltersOpen((open) => !open)} aria-expanded={filtersOpen} aria-controls="result-filters"><SlidersHorizontal size={15} /> Filters {activeFilterCount > 0 && <span>{activeFilterCount}</span>}<ChevronDown size={14} /></button>
              </div>
            </div>
            {filtersOpen && <div className="filter-panel" id="result-filters">
              <div className="filter-panel-head"><div><strong>Refine this list</strong><span>Time windows apply to each showing’s local start and end time.</span></div>{activeFilterCount > 0 && <button type="button" className="clear-filters" onClick={clearResultFilters}><RotateCcw size={13} /> Clear filters</button>}</div>
              <div className="screen-type-filter"><span className="filter-label">Screen type</span><div className="format-tabs" role="tablist" aria-label="Screen type">{formats.map((value) => <button key={value} className={format === value ? "is-selected" : ""} onClick={() => setFormat(value)} role="tab" aria-selected={format === value}><span>{value}</span><small>{formatCounts[value] ?? 0}</small></button>)}</div></div>
              <div className="filter-grid">
                <TimeWindowFilter label="Start time" min={startTimeWindow.min} max={startTimeWindow.max} onChange={setStartTimeWindow} />
                <TimeWindowFilter label="End time" min={endTimeWindow.min} max={endTimeWindow.max} onChange={setEndTimeWindow} />
                <label className="filter-group filter-select"><span>Minimum score</span><div className="select-filter-shell"><select value={minimumScore} onChange={(event) => setMinimumScore(Number(event.target.value))} aria-label="Minimum seat score"><option value="0">Any score</option><option value="80">80 / 100 or better</option><option value="85">85 / 100 or better</option><option value="90">90 / 100 or better</option><option value="95">95 / 100 or better</option></select><ChevronDown size={14} /></div></label>
                <label className="filter-group filter-select"><span>Seat type</span><div className="select-filter-shell"><select value={seatType} onChange={(event) => setSeatType(event.target.value)} aria-label="Seat type">{seatTypeOptions.map((option) => <option key={option.key} value={option.key}>{option.label}</option>)}</select><ChevronDown size={14} /></div></label>
                <label className="filter-group filter-select"><span>Open seats at least</span><div className="select-filter-shell"><select value={minimumOpenSeats} onChange={(event) => setMinimumOpenSeats(Number(event.target.value))} aria-label="Minimum open seats"><option value="0">Any availability</option><option value="2">2 seats</option><option value="10">10 seats</option><option value="20">20 seats</option><option value="50">50 seats</option></select><ChevronDown size={14} /></div></label>
              </div>
            </div>}

            <div className="work-grid">
              <section className="results-card">
                <div className="card-heading"><div><h3>{selectedFilm.title}</h3><p>{selectedLocations.length === 1 ? selectedLocations[0].name : `${selectedLocations.length} Vue cinemas`} · {groupSize} {groupSize === 1 ? "seat" : "seats"} together</p></div><span className="sort-note">Position first</span></div>
                {isScanning && <div className="scan-progress"><div className="progress-copy"><span><LoaderCircle size={14} className="spin" /> {scanMessage || "Scanning Vue cinemas"}</span><strong>{scanProgress}%</strong></div><div className="progress-track"><div className="progress-fill" style={{ width: `${Math.max(4, scanProgress)}%` }} /></div></div>}
                {scanError && <div className="scan-alert"><strong>Scan unavailable</strong><span>{scanError}</span>{scanFallbackAvailable && <div className="scan-alert-actions"><button className="scan-retry-button" onClick={() => startScan("scrape")}>Try web page scraping</button><button className="scan-retry-button is-secondary" onClick={() => startScan("json")}>Try JSON again</button></div>}</div>}
                {filteredResults.length > 0 && <div className="results-list" role="listbox" aria-label="Ranked seat results"><div className="list-head" aria-hidden="true"><span>#</span><span>Showing</span><span>Venue / format</span><span>Seats</span><span>Score</span><span /></div>{filteredResults.map((result) => <button className={`result-row ${selected?.id === result.id ? "is-selected" : ""}`} key={result.id} onClick={() => setSelectedId(result.id)} role="option" aria-selected={selected?.id === result.id}><span className="rank-number">{String(result.rank).padStart(2, "0")}</span><span className="showing-cell"><strong>{result.weekday} {formatShowingDate(result.date)}</strong><span><Clock3 size={12} /> {result.startTime}–{result.endTime} <em>{result.available} open</em></span></span><span className="venue-cell"><span className={`format-dot ${result.format.includes("IMAX") ? "is-imax" : result.format === "Laser" ? "is-laser" : "is-standard"}`} /> <span><strong>{result.format}</strong><small>{locationName(result.locationId).replace("Manchester ", "")}</small></span></span><span className="seat-code">{result.bestGroup.seatRange}</span><span className="score-cell"><strong>{result.bestGroup.score}</strong><small>/ 100</small></span><span className="row-arrow"><ArrowUpRight size={16} /></span></button>)}</div>}
                {filteredResults.length === 0 && <div className="empty-state"><Search size={24} /><strong>{isScanning ? "Looking for showings" : scanStatus === "failed" ? "Scan could not be completed" : liveShowings !== null ? "No seats found in this scan" : "No compatible groups found"}</strong><span>{isScanning ? "The worker is checking the selected Vue cinemas." : scanWarnings[0] || (liveShowings !== null ? "Try another location, format, date, or group size." : "Try another format, location, or a smaller group size.")}</span></div>}
                {scanWarnings.length > 0 && !isScanning && <div className="scan-warning"><strong>Worker notes</strong><span>{scanWarnings.slice(0, 2).join(" ")}</span>{scanFallbackAvailable && <div className="scan-alert-actions"><button className="scan-retry-button" onClick={() => startScan("scrape")}>Try web page scraping</button><button className="scan-retry-button is-secondary" onClick={() => startScan("json")}>Try JSON again</button></div>}</div>}
                <div className="results-footer"><span><i className="legend-dot available-dot" /> Available now</span><span><i className="legend-dot" /> Score normalized per auditorium</span></div>
              </section>

              <aside className="detail-card">{selected ? <><div className="detail-header"><div><h3>{selected.weekday} {selected.date}</h3><p>{selected.startTime} to {selected.endTime}</p></div><span className="rank-badge">#{String(selected.rank).padStart(2, "0")}</span></div><div className="detail-meta"><span className={`format-tag ${selected.format.includes("IMAX") ? "is-imax" : selected.format === "Laser" ? "is-laser" : "is-standard"}`}>{selected.format}</span><span>{selected.room}</span><span><MapPin size={13} /> {locationName(selected.locationId)}</span></div><div className="seat-map-wrap"><div className="screen-label"><span /> Screen <span /></div><div className="seat-map" style={{ "--seat-layout-width": seatDisplayWidth }} aria-label={`Seat map with ${selected.bestGroup.seatRange} selected`}>{selected.seatMap.rows.map((row) => <div className={`seat-row ${row.row === "K" ? "rear-row" : ""}`} key={row.row}><span className="row-label">{row.row}</span>{row.seats.map((seat) => { const picked = selected.bestGroup.seatKeys.includes(seat.key); return <span className={`seat-cell ${picked ? "is-picked" : seat.available ? "is-open" : "is-taken"} ${seat.typeKey ? `kind-${seat.typeKey}` : ""}`} style={{ "--seat-left": (selectedSeatLayoutOffset + seat.x - seat.width / 2) / seatDisplayWidth, "--seat-width": seat.width / seatDisplayWidth }} key={seat.key} title={`${seat.key}${seat.typeLabel ? ` · ${seat.typeLabel}` : ""}`} />; })}</div>)}</div>{selectedAccessPoints.length > 0 && <div className="access-points" aria-label="Known entry and exit points"><span className="access-points-label"><DoorOpen size={11} /> Entry / exit</span><div className="access-points-list">{selectedAccessPoints.map((point, index) => <span className={`access-point access-point-${point.side}`} key={`${point.side}-${index}`}><i /> {point.label}</span>)}</div></div>}<div className="map-legend"><div className="map-legend-group" aria-label="Seat status"><span><i className="seat-swatch picked" /> {selected.bestGroup.seatRange} selected</span><span><i className="seat-swatch open" /> Open</span><span><i className="seat-swatch taken" /> Taken</span></div>{showSeatKinds && <div className="map-legend-group seat-kind-legend" aria-label="Seat type"><strong>Seat type</strong>{selectedSeatKinds.map((kind) => <span key={kind.key}><i className={`seat-swatch kind-${kind.key}`} /> {kind.label}</span>)}</div>}</div></div><div className="seat-recommendation"><div><span>Best group for {groupSize}</span><strong>{selected.bestGroup.seatRange}</strong><p>{selected.bestGroup.reason}. All seats are adjacent.</p></div><div className="callout-score"><strong>{selected.bestGroup.score}</strong><span>/ 100</span></div></div><div className="detail-specs"><div><span>Tickets from</span><strong>{selected.price}</strong></div><div><span>Open seats</span><strong>{selected.available}</strong></div><div><span>Scan age</span><strong>{scanComplete ? (scanStatus === "fixture" ? "Saved" : "Now") : "Working"}</strong></div></div>{selected.href && <a className="booking-button" href={selected.href} target="_blank" rel="noreferrer"><Ticket size={16} /> Open Vue booking <ArrowUpRight size={15} /></a>}</> : <div className="empty-detail"><MapPinned size={24} /><strong>No compatible group</strong><span>Choose another filter or reduce the group size.</span></div>}</aside>
            </div>
          </section>

          <footer className="method-note"><WandSparkles size={16} /><span><strong>How SeatFinder scores groups</strong> Contiguous seats are measured against the screen centre using each row’s physical seat geometry. Each auditorium is normalized independently.</span><button ref={guideTriggerRef} type="button" onClick={openRankingGuide}><WandSparkles size={14} /> Read the ranking guide</button></footer>
        </div>
      </main>}
    </div>
  );
}

createRoot(document.getElementById("root")).render(<App />);
