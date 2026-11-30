import React, { useEffect, useMemo, useState } from "react";
import { createRoot } from "react-dom/client";
import {
  ArrowUpRight, CalendarDays, Check, ChevronDown, CircleHelp, Clock3, Crosshair, Database, Film,
  LayoutGrid, LocateFixed, LoaderCircle, MapPin, MapPinned, Minus, Play, Plus, Search, Settings2,
  SlidersHorizontal, Ticket, TimerReset, Users, WandSparkles, X,
} from "lucide-react";
import { createScan, getScan, searchFilms, searchLocations } from "./api";
import { FILMS, LOCATIONS } from "./data";
import { rankShowings } from "./ranking";
import "./styles.css";

const navItems = [
  { label: "Seat scans", icon: Crosshair },
  { label: "Saved films", icon: Film },
  { label: "Scan history", icon: TimerReset },
];
const formats = ["All", "70mm IMAX", "Laser", "Standard"];

function mergeLocations(current, incoming) {
  const byId = new Map(current.map((location) => [location.id, location]));
  incoming.forEach((location) => byId.set(location.id, { ...byId.get(location.id), ...location }));
  return [...byId.values()];
}

function locationLabel(location) {
  return location?.distanceLabel || location?.distance || "Vue cinema";
}

function wait(milliseconds) {
  return new Promise((resolve) => window.setTimeout(resolve, milliseconds));
}

function App() {
  const [selectedFilmId, setSelectedFilmId] = useState("dune");
  const [customFilm, setCustomFilm] = useState(null);
  const [liveShowings, setLiveShowings] = useState(null);
  const [selectedLocationIds, setSelectedLocationIds] = useState(["manchester-printworks"]);
  const [locations, setLocations] = useState(LOCATIONS);
  const [filmQuery, setFilmQuery] = useState("");
  const [filmOpen, setFilmOpen] = useState(false);
  const [remoteFilmMatches, setRemoteFilmMatches] = useState([]);
  const [locationOpen, setLocationOpen] = useState(false);
  const [locationQuery, setLocationQuery] = useState("");
  const [locationLoading, setLocationLoading] = useState(false);
  const [locationError, setLocationError] = useState("");
  const [userPosition, setUserPosition] = useState(null);
  const [groupSize, setGroupSize] = useState(2);
  const [format, setFormat] = useState("70mm IMAX");
  const [selectedId, setSelectedId] = useState("dune-manchester-1");
  const [search, setSearch] = useState("");
  const [scanId, setScanId] = useState("");
  const [scanStatus, setScanStatus] = useState("fixture");
  const [scanProgress, setScanProgress] = useState(0);
  const [scanMessage, setScanMessage] = useState("");
  const [scanWarnings, setScanWarnings] = useState([]);
  const [scanError, setScanError] = useState("");
  const [isScanning, setIsScanning] = useState(false);
  const [activeNav, setActiveNav] = useState("Seat scans");

  const selectedFilm = customFilm || FILMS.find((film) => film.id === selectedFilmId) || FILMS[0];
  const selectedLocations = selectedLocationIds.map((id) => locations.find((location) => location.id === id) || LOCATIONS.find((location) => location.id === id)).filter(Boolean);
  const fixtureMatches = FILMS.filter((film) => film.title.toLowerCase().includes(filmQuery.trim().toLowerCase())).slice(0, 5);
  const remoteOnlyMatches = remoteFilmMatches.filter((film) => !fixtureMatches.some((fixture) => fixture.id === film.id));
  const locationOptions = useMemo(() => {
    const query = locationQuery.trim().toLowerCase();
    return locations.filter((location) => !query || `${location.name} ${location.city}`.toLowerCase().includes(query)).slice(0, 30);
  }, [locations, locationQuery]);
  const activeShowings = liveShowings ?? selectedFilm.showings;
  const rankedResults = useMemo(() => rankShowings(activeShowings.filter((showing) => selectedLocationIds.includes(showing.locationId) && (format === "All" || showing.format === format)), groupSize), [activeShowings, selectedLocationIds, format, groupSize]);
  const filteredResults = useMemo(() => {
    const query = search.trim().toLowerCase();
    if (!query) return rankedResults;
    return rankedResults.filter((result) => `${result.date} ${result.startTime} ${result.bestGroup.seatRange} ${result.locationId}`.toLowerCase().includes(query));
  }, [rankedResults, search]);
  const selected = filteredResults.find((result) => result.id === selectedId) ?? rankedResults[0] ?? null;
  const bestGroup = rankedResults[0]?.bestGroup;
  const scanComplete = scanStatus === "fixture" || scanStatus === "complete";

  useEffect(() => {
    if (!locationOpen) return undefined;
    let cancelled = false;
    const timer = window.setTimeout(async () => {
      setLocationLoading(true);
      setLocationError("");
      try {
        const response = await searchLocations({ query: locationQuery, latitude: userPosition?.latitude, longitude: userPosition?.longitude });
        if (!cancelled && response.locations?.length) setLocations((current) => mergeLocations(current, response.locations));
      } catch {
        if (!cancelled && locationQuery) setLocationError("Location search is unavailable. The saved venue directory is still available.");
      } finally {
        if (!cancelled) setLocationLoading(false);
      }
    }, 180);
    return () => { cancelled = true; window.clearTimeout(timer); };
  }, [locationOpen, locationQuery, userPosition]);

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
      setFilmQuery("");
      setFilmOpen(false);
    } else {
      setFilmQuery(film.title);
      setFilmOpen(true);
    }
    setScanError("");
  };

  const toggleLocation = (locationId) => setSelectedLocationIds((current) => current.includes(locationId) ? (current.length === 1 ? current : current.filter((id) => id !== locationId)) : [...current, locationId]);

  const useMyLocation = () => {
    if (!navigator.geolocation) {
      setLocationError("This browser does not expose location services. Search by town or postcode instead.");
      return;
    }
    setLocationLoading(true);
    setLocationError("");
    navigator.geolocation.getCurrentPosition(
      ({ coords }) => {
        setUserPosition({ latitude: coords.latitude, longitude: coords.longitude });
        setLocationQuery("");
        setLocationLoading(false);
      },
      () => {
        setLocationLoading(false);
        setLocationError("Location permission was not available. Search by town or postcode instead.");
      },
      { enableHighAccuracy: false, timeout: 10000, maximumAge: 300000 },
    );
  };

  const applyScan = (scan) => {
    if (scan.film) setCustomFilm(scan.film);
    setLiveShowings(scan.showings || []);
    setScanId(scan.id);
    setScanStatus(scan.status);
    setScanProgress(scan.progress || 0);
    setScanMessage(scan.statusMessage || "");
    setScanWarnings(scan.warnings || []);
    setSelectedId(scan.results?.[0]?.id || scan.showings?.[0]?.id || "");
  };

  const startScan = async () => {
    const filmTitle = filmQuery.trim() || selectedFilm.title;
    if (!filmTitle || isScanning) return;
    setFilmOpen(false);
    setLocationOpen(false);
    setSearch("");
    setScanError("");
    setScanWarnings([]);
    setScanStatus("queued");
    setScanProgress(0);
    setScanMessage("Creating scan");
    setIsScanning(true);
    try {
      const response = await createScan({ filmTitle, locationIds: selectedLocationIds, groupSize, format });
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
      if (current.status === "failed") setScanError(current.error || "The scan failed. Check the worker logs for details.");
    } catch (error) {
      setScanStatus("failed");
      setScanError(error.message.includes("Failed to fetch") ? "Scan service is unavailable. Start the SeatFinder server or open the Docker deployment." : error.message);
      setScanMessage("Could not create scan");
    } finally {
      setIsScanning(false);
    }
  };

  const statusLabel = scanStatus === "fixture" ? "Fixture preview" : scanStatus === "complete" ? "Scan complete" : scanStatus === "failed" ? "Scan failed" : scanStatus === "queued" ? "Scan queued" : "Scan in progress";
  const locationName = (id) => locations.find((location) => location.id === id)?.name || LOCATIONS.find((location) => location.id === id)?.name || id;

  return (
    <div className="app-shell">
      <aside className="sidebar">
        <div className="brand-lockup"><div className="brand-mark"><Crosshair size={17} strokeWidth={2.3} /></div><div><div className="brand-name">SeatFinder</div><div className="brand-subtitle">Cinema intelligence</div></div></div>
        <nav className="primary-nav" aria-label="Primary navigation"><div className="nav-label">Workspace</div>{navItems.map(({ label, icon: Icon }) => <button className={`nav-item ${activeNav === label ? "is-active" : ""}`} key={label} onClick={() => setActiveNav(label)}><Icon size={16} /><span>{label}</span>{label === "Seat scans" && <span className="nav-count">{scanId ? "1" : "—"}</span>}</button>)}</nav>
        <div className="sidebar-rule" /><div className="nav-label">Current scan</div>
        <button className="current-scan" onClick={() => setActiveNav("Seat scans")}><div className="film-thumb">{selectedFilm.initials}</div><div className="current-copy"><strong>{selectedFilm.title}</strong><span>{selectedLocations[0]?.name || "No cinema selected"}</span></div><span className={`status-dot ${scanStatus === "failed" ? "status-dot-error" : ""}`} aria-label={statusLabel} /></button>
        <div className="sidebar-footer"><button className="utility-link"><Settings2 size={15} /> Settings</button><button className="utility-link"><CircleHelp size={15} /> How scoring works</button><div className="connection-status"><span className="status-dot" /> Local worker API</div></div>
      </aside>

      <main className="main-content">
        <header className="topbar"><div className="breadcrumbs"><span>Seat scans</span><span className="crumb-divider">/</span><strong>{selectedFilm.title}</strong></div><div className="topbar-actions"><button className="icon-button" aria-label="Data source"><Database size={17} /></button><div className="user-chip"><span className="avatar">S</span><span>Stennett</span><ChevronDown size={14} /></div></div></header>
        <div className="page-wrap">
          <section className="scan-header"><div><div className={`eyebrow ${scanStatus === "failed" ? "eyebrow-error" : ""}`}><span className="live-dot" /> {statusLabel}{scanStatus === "complete" ? " · just now" : ""}</div><h1>{selectedFilm.title}</h1><div className="venue-line"><MapPin size={15} /> {selectedLocations.length === 1 ? selectedLocations[0].name : `${selectedLocations.length} Vue locations`} <span>·</span> {rankedResults.length} ranked showings</div></div><button className={`primary-action ${isScanning ? "is-loading" : ""}`} onClick={startScan} disabled={isScanning}>{isScanning ? <LoaderCircle size={16} className="spin" /> : <Play size={15} fill="currentColor" />}{isScanning ? "Scanning seats" : filmQuery.trim() ? "Search seats" : "Run scan again"}</button></section>

          <section className="setup-strip" aria-label="Create a seat scan">
            <div className="setup-field film-picker"><label>Film to scan</label><div className="setup-input"><Film size={15} /><input value={filmQuery} placeholder={selectedFilm.title} onFocus={() => setFilmOpen(true)} onKeyDown={(event) => { if (event.key === "Enter") startScan(); }} onChange={(event) => { setFilmQuery(event.target.value); setFilmOpen(true); }} aria-label="Film to scan" /><button aria-label="Search films" onClick={() => { setFilmOpen(true); if (filmQuery.trim()) startScan(); }}><Search size={14} /></button></div>{filmOpen && <div className="suggestion-menu"><div className="menu-heading">Previous scans</div>{fixtureMatches.map((film) => <button key={film.id} className="film-suggestion" onClick={() => chooseFilm(film)}><span className="film-thumb">{film.initials}</span><span><strong>{film.title}</strong><small>{film.subtitle}</small></span><ArrowUpRight size={14} /></button>)}{remoteOnlyMatches.map((film) => <button key={film.id} className="film-suggestion" onClick={() => chooseFilm(film)}><span className="film-thumb">{film.initials}</span><span><strong>{film.title}</strong><small>{film.subtitle}</small></span><ArrowUpRight size={14} /></button>)}{filmQuery.trim() && <button className="film-scan-action" onClick={startScan}><span className="film-scan-icon"><Search size={14} /></span><span><strong>Search seats for “{filmQuery.trim()}”</strong><small>Start a new live Vue scan</small></span><ArrowUpRight size={14} /></button>}{!filmQuery.trim() && !fixtureMatches.length && <div className="menu-empty">Type a film title to create a new scan.</div>}<button className="menu-dismiss" onClick={() => setFilmOpen(false)}>Close search <X size={13} /></button></div>}</div>
            <div className="setup-field location-picker"><label>Locations near me</label><button className="setup-input location-trigger" onClick={() => setLocationOpen((open) => !open)}><MapPinned size={15} /><span>{selectedLocations.length === 1 ? selectedLocations[0].name : `${selectedLocations.length} cinemas selected`}</span><ChevronDown size={14} /></button>{locationOpen && <div className="location-menu"><div className="location-tools"><label className="location-search"><Search size={14} /><input value={locationQuery} onChange={(event) => setLocationQuery(event.target.value)} placeholder="Search town or cinema" aria-label="Search cinemas" /></label><button className="nearby-button" onClick={useMyLocation} disabled={locationLoading}><LocateFixed size={14} /> {locationLoading ? "Locating" : "Near me"}</button></div>{locationError && <div className="location-error">{locationError}</div>}<div className="location-context">{userPosition ? "Nearest Vue cinemas" : "Vue cinema directory"}</div>{locationOptions.map((location) => { const checked = selectedLocationIds.includes(location.id); return <button key={location.id} className={`location-option ${checked ? "is-checked" : ""}`} onClick={() => toggleLocation(location.id)}><span className="check-box">{checked && <Check size={12} />}</span><span><strong>{location.name}</strong><small>{location.city} · {locationLabel(location)}</small></span></button>; })}{!locationOptions.length && <div className="menu-empty">No Vue cinemas match that search.</div>}<div className="menu-foot"><span>{selectedLocations.length} selected</span><button onClick={() => setLocationOpen(false)}>Done</button></div></div>}</div>
            <div className="setup-field group-picker"><label>Seats together</label><div className="group-control"><Users size={15} /><span className="group-control-value"><strong>{groupSize}</strong><small>{groupSize === 1 ? "person" : "people"}</small></span><button aria-label="Decrease group size" onClick={() => setGroupSize((size) => Math.max(1, size - 1))} disabled={groupSize === 1}><Minus size={14} /></button><button aria-label="Increase group size" onClick={() => setGroupSize((size) => Math.min(8, size + 1))} disabled={groupSize === 8}><Plus size={14} /></button></div></div>
          </section>

          <section className="stats-strip" aria-label="Scan summary"><div className="stat-cell"><span className="stat-label">Best group</span><strong>{bestGroup?.seatRange ?? "—"}</strong><span className="stat-note">{groupSize} {groupSize === 1 ? "seat" : "seats"} together</span></div><div className="stat-cell"><span className="stat-label">Top score</span><strong>{bestGroup?.score ?? "—"}</strong><span className="stat-note">{bestGroup?.reason ?? (scanComplete ? "No group found" : scanMessage)}</span></div><div className="stat-cell"><span className="stat-label">Locations</span><strong>{selectedLocations.length}</strong><span className="stat-note">{selectedLocations.map((location) => location.city).join(" · ") || "Choose a cinema"}</span></div><div className="stat-cell"><span className="stat-label">Open seats</span><strong>{selected?.available ?? "—"}</strong><span className="stat-note">in selected showing</span></div></section>

          <section className="filters-bar"><div className="filter-tabs" role="tablist" aria-label="Screening format">{formats.map((value) => <button key={value} className={format === value ? "is-selected" : ""} onClick={() => setFormat(value)} role="tab" aria-selected={format === value}>{value}</button>)}</div><div className="filter-tools"><label className="search-field"><Search size={15} /><input value={search} onChange={(event) => setSearch(event.target.value)} placeholder="Find a date, seat, or cinema" /></label><button className="secondary-button"><CalendarDays size={15} /> All dates <ChevronDown size={13} /></button><button className="secondary-button"><SlidersHorizontal size={15} /> Filters</button></div></section>

          <div className="content-grid"><section className="results-panel"><div className="section-heading"><div><h2>Ranked showings</h2><p>{filteredResults.length} {format === "All" ? "showings" : `${format} showings`} · {groupSize} {groupSize === 1 ? "seat" : "seats"} together</p></div><button className="view-toggle is-active" aria-label="List view"><LayoutGrid size={16} /></button></div>{isScanning && <div className="scan-progress"><div className="progress-copy"><span><LoaderCircle size={14} className="spin" /> {scanMessage || "Scanning Vue cinemas"}</span><strong>{scanProgress}%</strong></div><div className="progress-track"><div className="progress-fill" style={{ width: `${Math.max(4, scanProgress)}%` }} /></div></div>}{scanError && <div className="scan-alert"><strong>Scan unavailable</strong><span>{scanError}</span></div>}{filteredResults.length > 0 && <div className="results-table" role="table" aria-label="Ranked seat results"><div className="table-row table-head" role="row"><span>#</span><span>Showing</span><span>Location</span><span>Seats</span><span>Score</span><span /></div>{filteredResults.map((result) => <button className={`table-row result-row ${selected?.id === result.id ? "is-selected" : ""}`} key={result.id} onClick={() => setSelectedId(result.id)} role="row"><span className="rank-number">{String(result.rank).padStart(2, "0")}</span><span className="showing-cell"><strong>{result.weekday} {result.date.replace(/\s2026|\s2027/, "")}</strong><span><Clock3 size={12} /> {result.startTime}–{result.endTime} <em>{result.available} open</em></span></span><span className="format-cell location-cell"><span className={`format-marker ${result.format.includes("IMAX") ? "imax-marker" : "laser-marker"}`} />{locationName(result.locationId).replace("Manchester ", "")}</span><span className="seat-code">{result.bestGroup.seatRange}</span><span className="score-cell"><strong>{result.bestGroup.score}</strong><span>score</span></span><span className="row-arrow"><ArrowUpRight size={16} /></span></button>)}</div>}{filteredResults.length === 0 && <div className="empty-state"><Search size={22} /><strong>{isScanning ? "Looking for showings" : scanStatus === "failed" ? "Scan could not be completed" : liveShowings !== null ? "No seats found in this scan" : "No compatible groups found"}</strong><span>{isScanning ? "The worker is checking the selected Vue cinemas." : scanWarnings[0] || (liveShowings !== null ? "Try another location, format, date, or group size." : "Try another format, location, or a smaller group size.")}</span></div>}{scanWarnings.length > 0 && !isScanning && <div className="scan-warning"><strong>Worker notes</strong><span>{scanWarnings.slice(0, 2).join(" ")}</span></div>}<div className="results-footer"><span><span className="legend-dot available-dot" /> Available now</span><span><span className="legend-dot" /> Score normalized per auditorium</span><button>Export results <ArrowUpRight size={13} /></button></div></section>

            <aside className="detail-panel">{selected ? <><div className="detail-topline"><span>Selected result</span><span className="detail-rank">#{String(selected.rank).padStart(2, "0")}</span></div><div className="detail-date"><strong>{selected.weekday}</strong><span>{selected.date}</span></div><div className="detail-time"><strong>{selected.startTime}</strong><span>to {selected.endTime}</span></div><div className="detail-meta"><span className={`format-marker ${selected.format.includes("IMAX") ? "imax-marker" : "laser-marker"}`} /> {selected.format} <span>·</span> {selected.room}</div><div className="detail-location"><MapPin size={13} /> {locationName(selected.locationId)}</div><div className="seat-map-wrap"><div className="screen-label"><span /> Screen <span /></div><div className="seat-map" aria-label={`Seat map with ${selected.bestGroup.seatRange} selected`}>{selected.seatMap.rows.map((row) => <div className={`seat-row ${row.row === "K" ? "rear-row" : ""}`} key={row.row}><span className="row-label">{row.row}</span>{row.seats.map((seat) => { const picked = selected.bestGroup.seatKeys.includes(seat.key); return <span className={`seat-cell ${picked ? "is-picked" : seat.available ? "is-open" : "is-taken"}`} key={seat.key} title={seat.key} />; })}</div>)}</div><div className="map-legend"><span><i className="seat-swatch picked" /> {selected.bestGroup.seatRange} selected</span><span><i className="seat-swatch open" /> Open</span><span><i className="seat-swatch taken" /> Taken</span></div></div><div className="seat-callout"><div className="seat-callout-icon"><Users size={17} /></div><div><span>Best group for {groupSize}</span><strong>{selected.bestGroup.seatRange}</strong><p>{selected.bestGroup.reason}. All seats are adjacent.</p></div><div className="callout-score"><strong>{selected.bestGroup.score}</strong><span>/ 100</span></div></div><div className="detail-specs"><div><span>Tickets from</span><strong>{selected.price}</strong></div><div><span>Open seats</span><strong>{selected.available}</strong></div><div><span>Scan age</span><strong>{scanComplete ? (scanStatus === "fixture" ? "Saved" : "Now") : "Working"}</strong></div></div>{selected.href && <a className="booking-button" href={selected.href} target="_blank" rel="noreferrer"><Ticket size={16} /> Open Vue booking <ArrowUpRight size={15} /></a>}</> : <div className="empty-detail"><MapPinned size={24} /><strong>No compatible group</strong><span>Choose another filter or reduce the group size.</span></div>}</aside></div>
          <footer className="method-note"><WandSparkles size={15} /><span><strong>How SeatFinder scores groups</strong> Contiguous seats are measured by group centre against the rear-row visual centre. Each auditorium is normalized independently.</span><button><CircleHelp size={14} /> Read method</button></footer>
        </div>
      </main>
    </div>
  );
}

createRoot(document.getElementById("root")).render(<App />);
