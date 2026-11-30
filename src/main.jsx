import React, { useMemo, useState } from "react";
import { createRoot } from "react-dom/client";
import {
  ArrowUpRight, CalendarDays, Check, ChevronDown, CircleHelp, Clock3, Crosshair, Database, Film,
  LayoutGrid, LoaderCircle, MapPin, MapPinned, Minus, Play, Plus, Search, Settings2,
  SlidersHorizontal, Ticket, TimerReset, Users, WandSparkles, X,
} from "lucide-react";
import { FILMS, LOCATIONS } from "./data";
import { rankShowings } from "./ranking";
import "./styles.css";

const navItems = [
  { label: "Seat scans", icon: Crosshair },
  { label: "Saved films", icon: Film },
  { label: "Scan history", icon: TimerReset },
];
const formats = ["All", "70mm IMAX", "Laser", "Standard"];

function App() {
  const [selectedFilmId, setSelectedFilmId] = useState("dune");
  const [selectedLocationIds, setSelectedLocationIds] = useState(["manchester-printworks"]);
  const [filmQuery, setFilmQuery] = useState("");
  const [filmOpen, setFilmOpen] = useState(false);
  const [locationOpen, setLocationOpen] = useState(false);
  const [groupSize, setGroupSize] = useState(2);
  const [format, setFormat] = useState("70mm IMAX");
  const [selectedId, setSelectedId] = useState("dune-manchester-1");
  const [search, setSearch] = useState("");
  const [isScanning, setIsScanning] = useState(false);
  const [scanComplete, setScanComplete] = useState(true);
  const [activeNav, setActiveNav] = useState("Seat scans");

  const selectedFilm = FILMS.find((film) => film.id === selectedFilmId) ?? FILMS[0];
  const selectedLocations = LOCATIONS.filter((location) => selectedLocationIds.includes(location.id));
  const filmMatches = FILMS.filter((film) => film.title.toLowerCase().includes(filmQuery.trim().toLowerCase())).slice(0, 5);
  const rankedResults = useMemo(() => rankShowings(selectedFilm.showings.filter((showing) => selectedLocationIds.includes(showing.locationId) && (format === "All" || showing.format === format)), groupSize), [selectedFilm, selectedLocationIds, format, groupSize]);
  const filteredResults = useMemo(() => {
    const query = search.trim().toLowerCase();
    if (!query) return rankedResults;
    return rankedResults.filter((result) => `${result.date} ${result.startTime} ${result.bestGroup.seatRange} ${result.locationId}`.toLowerCase().includes(query));
  }, [rankedResults, search]);
  const selected = filteredResults.find((result) => result.id === selectedId) ?? rankedResults[0] ?? null;
  const bestGroup = rankedResults[0]?.bestGroup;

  const chooseFilm = (film) => {
    setSelectedFilmId(film.id); setFilmQuery(""); setFilmOpen(false); setSelectedId(film.showings[0]?.id ?? ""); setFormat("All");
  };
  const toggleLocation = (locationId) => setSelectedLocationIds((current) => current.includes(locationId) ? (current.length === 1 ? current : current.filter((id) => id !== locationId)) : [...current, locationId]);
  const startScan = () => { setIsScanning(true); setScanComplete(false); window.setTimeout(() => { setIsScanning(false); setScanComplete(true); }, 1600); };

  return (
    <div className="app-shell">
      <aside className="sidebar">
        <div className="brand-lockup"><div className="brand-mark"><Crosshair size={17} strokeWidth={2.3} /></div><div><div className="brand-name">SeatFinder</div><div className="brand-subtitle">Cinema intelligence</div></div></div>
        <nav className="primary-nav" aria-label="Primary navigation"><div className="nav-label">Workspace</div>{navItems.map(({ label, icon: Icon }) => <button className={`nav-item ${activeNav === label ? "is-active" : ""}`} key={label} onClick={() => setActiveNav(label)}><Icon size={16} /><span>{label}</span>{label === "Seat scans" && <span className="nav-count">1</span>}</button>)}</nav>
        <div className="sidebar-rule" /><div className="nav-label">Current scan</div>
        <button className="current-scan" onClick={() => setActiveNav("Seat scans")}><div className="film-thumb">{selectedFilm.initials}</div><div className="current-copy"><strong>{selectedFilm.title}</strong><span>{selectedLocations[0]?.name}</span></div><span className="status-dot" aria-label="Complete" /></button>
        <div className="sidebar-footer"><button className="utility-link"><Settings2 size={15} /> Settings</button><button className="utility-link"><CircleHelp size={15} /> How scoring works</button><div className="connection-status"><span className="status-dot" /> Local worker online</div></div>
      </aside>

      <main className="main-content">
        <header className="topbar"><div className="breadcrumbs"><span>Seat scans</span><span className="crumb-divider">/</span><strong>{selectedFilm.title}</strong></div><div className="topbar-actions"><button className="icon-button" aria-label="Data source"><Database size={17} /></button><div className="user-chip"><span className="avatar">S</span><span>Stennett</span><ChevronDown size={14} /></div></div></header>
        <div className="page-wrap">
          <section className="scan-header"><div><div className="eyebrow"><span className="live-dot" /> {scanComplete ? "Scan complete · 2 min ago" : "Scan in progress"}</div><h1>{selectedFilm.title}</h1><div className="venue-line"><MapPin size={15} /> {selectedLocations.length === 1 ? selectedLocations[0].name : `${selectedLocations.length} Vue locations`} <span>·</span> {rankedResults.length} ranked showings</div></div><button className={`primary-action ${isScanning ? "is-loading" : ""}`} onClick={startScan} disabled={isScanning}>{isScanning ? <LoaderCircle size={16} className="spin" /> : <Play size={15} fill="currentColor" />}{isScanning ? "Scanning seats" : "Run scan again"}</button></section>

          <section className="setup-strip" aria-label="Find a screening">
            <div className="setup-field film-picker"><label>Film</label><div className="setup-input"><Film size={15} /><input value={filmQuery} placeholder={selectedFilm.title} onFocus={() => setFilmOpen(true)} onChange={(event) => { setFilmQuery(event.target.value); setFilmOpen(true); }} aria-label="Search films" /><button aria-label="Open film search" onClick={() => { setFilmQuery(""); setFilmOpen(true); }}><Search size={14} /></button></div>{filmOpen && <div className="suggestion-menu">{filmMatches.length ? filmMatches.map((film) => <button key={film.id} className="film-suggestion" onClick={() => chooseFilm(film)}><span className="film-thumb">{film.initials}</span><span><strong>{film.title}</strong><small>{film.subtitle}</small></span><ArrowUpRight size={14} /></button>) : <div className="menu-empty">No films found. Try a different title.</div>}<button className="menu-dismiss" onClick={() => setFilmOpen(false)}>Close search <X size={13} /></button></div>}</div>
            <div className="setup-field location-picker"><label>Locations</label><button className="setup-input location-trigger" onClick={() => setLocationOpen((open) => !open)}><MapPinned size={15} /><span>{selectedLocations.length === 1 ? selectedLocations[0].name : `${selectedLocations.length} locations selected`}</span><ChevronDown size={14} /></button>{locationOpen && <div className="location-menu">{LOCATIONS.map((location) => { const checked = selectedLocationIds.includes(location.id); return <button key={location.id} className={`location-option ${checked ? "is-checked" : ""}`} onClick={() => toggleLocation(location.id)}><span className="check-box">{checked && <Check size={12} />}</span><span><strong>{location.name}</strong><small>{location.city} · {location.distance}</small></span></button>; })}<div className="menu-foot"><span>{selectedLocations.length} selected</span><button onClick={() => setLocationOpen(false)}>Done</button></div></div>}</div>
            <div className="setup-field group-picker"><label>Seats together</label><div className="group-control"><Users size={15} /><span className="group-control-value"><strong>{groupSize}</strong><small>{groupSize === 1 ? "person" : "people"}</small></span><button aria-label="Decrease group size" onClick={() => setGroupSize((size) => Math.max(1, size - 1))} disabled={groupSize === 1}><Minus size={14} /></button><button aria-label="Increase group size" onClick={() => setGroupSize((size) => Math.min(8, size + 1))} disabled={groupSize === 8}><Plus size={14} /></button></div></div>
          </section>

          <section className="stats-strip" aria-label="Scan summary"><div className="stat-cell"><span className="stat-label">Best group</span><strong>{bestGroup?.seatRange ?? "—"}</strong><span className="stat-note">{groupSize} {groupSize === 1 ? "seat" : "seats"} together</span></div><div className="stat-cell"><span className="stat-label">Top score</span><strong>{bestGroup?.score ?? "—"}</strong><span className="stat-note">{bestGroup?.reason ?? "No group found"}</span></div><div className="stat-cell"><span className="stat-label">Locations</span><strong>{selectedLocations.length}</strong><span className="stat-note">{selectedLocations.map((location) => location.city).join(" · ")}</span></div><div className="stat-cell"><span className="stat-label">Open seats</span><strong>{selected?.available ?? "—"}</strong><span className="stat-note">in selected showing</span></div></section>

          <section className="filters-bar"><div className="filter-tabs" role="tablist" aria-label="Screening format">{formats.map((value) => <button key={value} className={format === value ? "is-selected" : ""} onClick={() => setFormat(value)} role="tab" aria-selected={format === value}>{value}</button>)}</div><div className="filter-tools"><label className="search-field"><Search size={15} /><input value={search} onChange={(event) => setSearch(event.target.value)} placeholder="Find a date, seat, or cinema" /></label><button className="secondary-button"><CalendarDays size={15} /> All dates <ChevronDown size={13} /></button><button className="secondary-button"><SlidersHorizontal size={15} /> Filters</button></div></section>

          <div className="content-grid"><section className="results-panel"><div className="section-heading"><div><h2>Ranked showings</h2><p>{filteredResults.length} {format === "All" ? "showings" : `${format} showings`} · {groupSize} {groupSize === 1 ? "seat" : "seats"} together</p></div><button className="view-toggle is-active" aria-label="List view"><LayoutGrid size={16} /></button></div>{isScanning && <div className="scan-progress"><div className="progress-copy"><span><LoaderCircle size={14} className="spin" /> Scanning {selectedLocations.length} {selectedLocations.length === 1 ? "location" : "locations"}</span><strong>64%</strong></div><div className="progress-track"><div className="progress-fill" /></div></div>}<div className="results-table" role="table" aria-label="Ranked seat results"><div className="table-row table-head" role="row"><span>#</span><span>Showing</span><span>Location</span><span>Seats</span><span>Score</span><span /></div>{filteredResults.map((result) => <button className={`table-row result-row ${selected?.id === result.id ? "is-selected" : ""}`} key={result.id} onClick={() => setSelectedId(result.id)} role="row"><span className="rank-number">{String(result.rank).padStart(2, "0")}</span><span className="showing-cell"><strong>{result.weekday} {result.date.replace(/\s2026|\s2027/, "")}</strong><span><Clock3 size={12} /> {result.startTime}–{result.endTime} <em>{result.available} open</em></span></span><span className="format-cell location-cell"><span className={`format-marker ${result.format.includes("IMAX") ? "imax-marker" : "laser-marker"}`} />{LOCATIONS.find((location) => location.id === result.locationId)?.name.replace("Manchester ", "")}</span><span className="seat-code">{result.bestGroup.seatRange}</span><span className="score-cell"><strong>{result.bestGroup.score}</strong><span>score</span></span><span className="row-arrow"><ArrowUpRight size={16} /></span></button>)}</div>{filteredResults.length === 0 && <div className="empty-state"><Search size={22} /><strong>No compatible groups found</strong><span>Try another format, location, or a smaller group size.</span></div>}<div className="results-footer"><span><span className="legend-dot available-dot" /> Available now</span><span><span className="legend-dot" /> Score normalized per auditorium</span><button>Export results <ArrowUpRight size={13} /></button></div></section>

            <aside className="detail-panel">{selected ? <><div className="detail-topline"><span>Selected result</span><span className="detail-rank">#{String(selected.rank).padStart(2, "0")}</span></div><div className="detail-date"><strong>{selected.weekday}</strong><span>{selected.date}</span></div><div className="detail-time"><strong>{selected.startTime}</strong><span>to {selected.endTime}</span></div><div className="detail-meta"><span className={`format-marker ${selected.format.includes("IMAX") ? "imax-marker" : "laser-marker"}`} /> {selected.format} <span>·</span> {selected.room}</div><div className="detail-location"><MapPin size={13} /> {LOCATIONS.find((location) => location.id === selected.locationId)?.name}</div><div className="seat-map-wrap"><div className="screen-label"><span /> Screen <span /></div><div className="seat-map" aria-label={`Seat map with ${selected.bestGroup.seatRange} selected`}>{selected.seatMap.rows.map((row) => <div className={`seat-row ${row.row === "K" ? "rear-row" : ""}`} key={row.row}><span className="row-label">{row.row}</span>{row.seats.map((seat) => { const picked = selected.bestGroup.seatKeys.includes(seat.key); return <span className={`seat-cell ${picked ? "is-picked" : seat.available ? "is-open" : "is-taken"}`} key={seat.key} title={seat.key} />; })}</div>)}</div><div className="map-legend"><span><i className="seat-swatch picked" /> {selected.bestGroup.seatRange} selected</span><span><i className="seat-swatch open" /> Open</span><span><i className="seat-swatch taken" /> Taken</span></div></div><div className="seat-callout"><div className="seat-callout-icon"><Users size={17} /></div><div><span>Best group for {groupSize}</span><strong>{selected.bestGroup.seatRange}</strong><p>{selected.bestGroup.reason}. All seats are adjacent.</p></div><div className="callout-score"><strong>{selected.bestGroup.score}</strong><span>/ 100</span></div></div><div className="detail-specs"><div><span>Tickets from</span><strong>{selected.price}</strong></div><div><span>Open seats</span><strong>{selected.available}</strong></div><div><span>Scan age</span><strong>{scanComplete ? "2 min" : "now"}</strong></div></div><a className="booking-button" href={selected.href} target="_blank" rel="noreferrer"><Ticket size={16} /> Open Vue booking <ArrowUpRight size={15} /></a></> : <div className="empty-detail"><MapPinned size={24} /><strong>No compatible group</strong><span>Choose another filter or reduce the group size.</span></div>}</aside></div>
          <footer className="method-note"><WandSparkles size={15} /><span><strong>How SeatFinder scores groups</strong> Contiguous seats are measured by group centre against the rear-row visual centre. Each auditorium is normalized independently.</span><button><CircleHelp size={14} /> Read method</button></footer>
        </div>
      </main>
    </div>
  );
}

createRoot(document.getElementById("root")).render(<App />);
