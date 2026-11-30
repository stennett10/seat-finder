import React, { useMemo, useState } from "react";
import { createRoot } from "react-dom/client";
import {
  ArrowUpRight,
  CalendarDays,
  ChevronDown,
  CircleHelp,
  Clapperboard,
  Clock3,
  Crosshair,
  Database,
  Film,
  Gauge,
  LayoutGrid,
  ListFilter,
  LoaderCircle,
  MapPin,
  Play,
  Plus,
  Search,
  Settings2,
  SlidersHorizontal,
  Sparkles,
  Ticket,
  TimerReset,
  WandSparkles,
} from "lucide-react";
import "./styles.css";

const allResults = [
  { id: 1, date: "28 Dec 2026", weekday: "Mon", time: "07:30", end: "10:15", type: "70mm IMAX", room: "IMAX 1", seat: "K19", score: 100, available: 338, price: "£17.99", href: "https://www.myvue.com/book-tickets/summary/10091/HO00021130/414149" },
  { id: 2, date: "29 Dec 2026", weekday: "Tue", time: "07:30", end: "10:15", type: "70mm IMAX", room: "IMAX 1", seat: "K19", score: 100, available: 343, price: "£17.99", href: "https://www.myvue.com/book-tickets/summary/10091/HO00021130/414155" },
  { id: 3, date: "31 Dec 2026", weekday: "Thu", time: "23:15", end: "02:00", type: "70mm IMAX", room: "IMAX 1", seat: "K19", score: 100, available: 346, price: "£17.99", href: "https://www.myvue.com/book-tickets/summary/10091/HO00021130/414172" },
  { id: 4, date: "2 Jan 2027", weekday: "Sat", time: "23:15", end: "02:00", type: "70mm IMAX", room: "IMAX 1", seat: "K19", score: 100, available: 338, price: "£17.99", href: "https://www.myvue.com/book-tickets/summary/10091/HO00021130/414188" },
  { id: 5, date: "3 Jan 2027", weekday: "Sun", time: "07:30", end: "10:15", type: "70mm IMAX", room: "IMAX 1", seat: "K19", score: 100, available: 348, price: "£17.99", href: "https://www.myvue.com/book-tickets/summary/10091/HO00021130/414182" },
  { id: 6, date: "3 Jan 2027", weekday: "Sun", time: "23:15", end: "02:00", type: "70mm IMAX", room: "IMAX 1", seat: "K19", score: 100, available: 352, price: "£17.99", href: "https://www.myvue.com/book-tickets/summary/10091/HO00021130/414195" },
  { id: 7, date: "4 Jan 2027", weekday: "Mon", time: "07:30", end: "10:15", type: "70mm IMAX", room: "IMAX 1", seat: "K19", score: 100, available: 350, price: "£17.99", href: "https://www.myvue.com/book-tickets/summary/10091/HO00021130/414194" },
  { id: 8, date: "4 Jan 2027", weekday: "Mon", time: "23:15", end: "02:00", type: "70mm IMAX", room: "IMAX 1", seat: "K19", score: 100, available: 341, price: "£17.99", href: "https://www.myvue.com/book-tickets/summary/10091/HO00021130/414189" },
  { id: 9, date: "23 Dec 2026", weekday: "Wed", time: "07:30", end: "10:15", type: "70mm IMAX", room: "IMAX 1", seat: "K18", score: 94.9, available: 340, price: "£17.99", href: "https://www.myvue.com/book-tickets/summary/10091/HO00021130/414679" },
  { id: 10, date: "30 Dec 2026", weekday: "Wed", time: "07:30", end: "10:15", type: "70mm IMAX", room: "IMAX 1", seat: "K18", score: 94.9, available: 346, price: "£17.99", href: "https://www.myvue.com/book-tickets/summary/10091/HO00021130/414161" },
  { id: 11, date: "30 Dec 2026", weekday: "Wed", time: "23:15", end: "02:00", type: "70mm IMAX", room: "IMAX 1", seat: "K18", score: 94.9, available: 333, price: "£17.99", href: "https://www.myvue.com/book-tickets/summary/10091/HO00021130/414166" },
  { id: 12, date: "31 Dec 2026", weekday: "Thu", time: "07:30", end: "10:15", type: "70mm IMAX", room: "IMAX 1", seat: "K18", score: 94.9, available: 349, price: "£17.99", href: "https://www.myvue.com/book-tickets/summary/10091/HO00021130/414167" },
  { id: 13, date: "1 Jan 2027", weekday: "Fri", time: "23:15", end: "02:00", type: "70mm IMAX", room: "IMAX 1", seat: "K18", score: 94.9, available: 345, price: "£17.99", href: "https://www.myvue.com/book-tickets/summary/10091/HO00021130/414173" },
  { id: 14, date: "2 Jan 2027", weekday: "Sat", time: "07:30", end: "10:15", type: "70mm IMAX", room: "IMAX 1", seat: "K18", score: 94.9, available: 348, price: "£17.99", href: "https://www.myvue.com/book-tickets/summary/10091/HO00021130/414183" },
  { id: 15, date: "22 Dec 2026", weekday: "Tue", time: "07:30", end: "10:15", type: "70mm IMAX", room: "IMAX 1", seat: "K21", score: 89.8, available: 329, price: "£17.99", href: "https://www.myvue.com/book-tickets/summary/10091/HO00021130/414678" },
  { id: 16, date: "26 Dec 2026", weekday: "Sat", time: "07:30", end: "10:15", type: "70mm IMAX", room: "IMAX 1", seat: "K21", score: 89.8, available: 336, price: "£17.99", href: "https://www.myvue.com/book-tickets/summary/10091/HO00021130/414137" },
  { id: 17, date: "27 Dec 2026", weekday: "Sun", time: "23:15", end: "02:00", type: "70mm IMAX", room: "IMAX 1", seat: "K17", score: 89.8, available: 320, price: "£17.99", href: "https://www.myvue.com/book-tickets/summary/10091/HO00021130/414143" },
  { id: 18, date: "29 Dec 2026", weekday: "Tue", time: "23:15", end: "02:00", type: "70mm IMAX", room: "IMAX 1", seat: "K17", score: 89.8, available: 324, price: "£17.99", href: "https://www.myvue.com/book-tickets/summary/10091/HO00021130/414160" },
  { id: 19, date: "4 Jan 2027", weekday: "Mon", time: "10:30", end: "13:15", type: "70mm IMAX", room: "IMAX 1", seat: "K21", score: 89.8, available: 323, price: "£17.99", href: "https://www.myvue.com/book-tickets/summary/10091/HO00021130/414193" },
  { id: 20, date: "28 Dec 2026", weekday: "Mon", time: "23:15", end: "02:00", type: "70mm IMAX", room: "IMAX 1", seat: "J17", score: 88.6, available: 317, price: "£17.99", href: "https://www.myvue.com/book-tickets/summary/10091/HO00021130/414154" },
  { id: 21, date: "21 Dec 2026", weekday: "Mon", time: "20:00", end: "22:45", type: "70mm IMAX", room: "IMAX 1", seat: "J18", score: 86.2, available: 181, price: "£17.99", href: "https://www.myvue.com/book-tickets/summary/10091/HO00021130/414045" },
  { id: 22, date: "24 Dec 2026", weekday: "Thu", time: "20:00", end: "22:45", type: "70mm IMAX", room: "IMAX 1", seat: "J18", score: 86.2, available: 84, price: "£17.99", href: "https://www.myvue.com/book-tickets/summary/10091/HO00021130/414081" },
];

const navItems = [
  { label: "Seat scans", icon: Crosshair },
  { label: "Saved films", icon: Film },
  { label: "Scan history", icon: TimerReset },
];

function App() {
  const [format, setFormat] = useState("IMAX");
  const [selectedId, setSelectedId] = useState(1);
  const [search, setSearch] = useState("");
  const [isScanning, setIsScanning] = useState(false);
  const [scanComplete, setScanComplete] = useState(true);
  const [activeNav, setActiveNav] = useState("Seat scans");

  const filteredResults = useMemo(() => {
    const query = search.trim().toLowerCase();
    return allResults.filter((result) => {
      const matchesFormat = format === "All" || (format === "IMAX" && result.type.includes("IMAX"));
      const matchesSearch = !query || `${result.date} ${result.time} ${result.seat}`.toLowerCase().includes(query);
      return matchesFormat && matchesSearch;
    });
  }, [format, search]);

  const selected = allResults.find((result) => result.id === selectedId) ?? filteredResults[0] ?? allResults[0];

  const startScan = () => {
    setIsScanning(true);
    setScanComplete(false);
    window.setTimeout(() => {
      setIsScanning(false);
      setScanComplete(true);
    }, 1600);
  };

  return (
    <div className="app-shell">
      <aside className="sidebar">
        <div className="brand-lockup">
          <div className="brand-mark"><Crosshair size={17} strokeWidth={2.3} /></div>
          <div>
            <div className="brand-name">SeatFinder</div>
            <div className="brand-subtitle">Cinema intelligence</div>
          </div>
        </div>

        <nav className="primary-nav" aria-label="Primary navigation">
          <div className="nav-label">Workspace</div>
          {navItems.map(({ label, icon: Icon }) => (
            <button className={`nav-item ${activeNav === label ? "is-active" : ""}`} key={label} onClick={() => setActiveNav(label)}>
              <Icon size={16} />
              <span>{label}</span>
              {label === "Seat scans" && <span className="nav-count">1</span>}
            </button>
          ))}
        </nav>

        <div className="sidebar-rule" />
        <div className="nav-label">Current scan</div>
        <button className="current-scan" onClick={() => setActiveNav("Seat scans")}>
          <div className="film-thumb">D3</div>
          <div className="current-copy">
            <strong>Dune: Part Three</strong>
            <span>Manchester Printworks</span>
          </div>
          <span className="status-dot" aria-label="Complete" />
        </button>

        <div className="sidebar-footer">
          <button className="utility-link"><Settings2 size={15} /> Settings</button>
          <button className="utility-link"><CircleHelp size={15} /> How scoring works</button>
          <div className="connection-status"><span className="status-dot" /> Local worker online</div>
        </div>
      </aside>

      <main className="main-content">
        <header className="topbar">
          <div className="breadcrumbs"><span>Seat scans</span><span className="crumb-divider">/</span><strong>Dune: Part Three</strong></div>
          <div className="topbar-actions">
            <button className="icon-button" aria-label="Data source"><Database size={17} /></button>
            <div className="user-chip"><span className="avatar">S</span><span>Stennett</span><ChevronDown size={14} /></div>
          </div>
        </header>

        <div className="page-wrap">
          <section className="scan-header">
            <div>
              <div className="eyebrow"><span className="live-dot" /> Scan complete · 2 min ago</div>
              <h1>Dune: Part Three</h1>
              <div className="venue-line"><MapPin size={15} /> Vue Manchester Printworks <span>·</span> 183 showings discovered</div>
            </div>
            <button className={`primary-action ${isScanning ? "is-loading" : ""}`} onClick={startScan} disabled={isScanning}>
              {isScanning ? <LoaderCircle size={16} className="spin" /> : <Play size={15} fill="currentColor" />}
              {isScanning ? "Scanning seats" : "Run scan again"}
            </button>
          </section>

          <section className="stats-strip" aria-label="Scan summary">
            <div className="stat-cell"><span className="stat-label">Best match</span><strong>K19</strong><span className="stat-note">rear-row centre</span></div>
            <div className="stat-cell"><span className="stat-label">Top score</span><strong>100</strong><span className="stat-note">perfect geometry</span></div>
            <div className="stat-cell"><span className="stat-label">Format</span><strong>70mm IMAX</strong><span className="stat-note">IMAX 1 · 1.43:1</span></div>
            <div className="stat-cell"><span className="stat-label">Available</span><strong>338</strong><span className="stat-note">in best showing</span></div>
          </section>

          <section className="filters-bar">
            <div className="filter-tabs" role="tablist" aria-label="Screening format">
              {[
                ["All", "All formats"],
                ["IMAX", "70mm IMAX"],
                ["Laser", "Laser"],
              ].map(([value, label]) => (
                <button key={value} className={format === value ? "is-selected" : ""} onClick={() => setFormat(value)} role="tab" aria-selected={format === value}>{label}</button>
              ))}
            </div>
            <div className="filter-tools">
              <label className="search-field"><Search size={15} /><input value={search} onChange={(event) => setSearch(event.target.value)} placeholder="Find a date or seat" /></label>
              <button className="secondary-button"><CalendarDays size={15} /> All dates <ChevronDown size={13} /></button>
              <button className="secondary-button"><SlidersHorizontal size={15} /> Filters</button>
            </div>
          </section>

          <div className="content-grid">
            <section className="results-panel">
              <div className="section-heading">
                <div><h2>Ranked showings</h2><p>{filteredResults.length} {format === "All" ? "showings" : `${format === "IMAX" ? "IMAX" : "Laser"} showings`} · seat quality only</p></div>
                <button className="view-toggle is-active" aria-label="List view"><LayoutGrid size={16} /></button>
              </div>

              {isScanning && <div className="scan-progress"><div className="progress-copy"><span><LoaderCircle size={14} className="spin" /> Scanning 183 showings</span><strong>64%</strong></div><div className="progress-track"><div className="progress-fill" /></div></div>}

              <div className="results-table" role="table" aria-label="Ranked seat results">
                <div className="table-row table-head" role="row">
                  <span>#</span><span>Showing</span><span>Format</span><span>Seat</span><span>Score</span><span />
                </div>
                {filteredResults.map((result, index) => (
                  <button className={`table-row result-row ${selected.id === result.id ? "is-selected" : ""}`} key={result.id} onClick={() => setSelectedId(result.id)} role="row">
                    <span className="rank-number">{String(index + 1).padStart(2, "0")}</span>
                    <span className="showing-cell"><strong>{result.weekday} {result.date.replace(/\s2026|\s2027/, "")}</strong><span><Clock3 size={12} /> {result.time}–{result.end} <em>{result.available} open</em></span></span>
                    <span className="format-cell"><span className="format-marker imax-marker" />{result.type}</span>
                    <span className="seat-code">{result.seat}</span>
                    <span className="score-cell"><strong>{result.score}</strong><span>score</span></span>
                    <span className="row-arrow"><ArrowUpRight size={16} /></span>
                  </button>
                ))}
              </div>
              {filteredResults.length === 0 && <div className="empty-state"><Search size={22} /><strong>No showings found</strong><span>Try another date, seat, or format.</span></div>}
              <div className="results-footer"><span><span className="legend-dot available-dot" /> Available now</span><span><span className="legend-dot" /> Score is normalized per auditorium</span><button>Export results <ArrowUpRight size={13} /></button></div>
            </section>

            <aside className="detail-panel">
              <div className="detail-topline"><span>Selected result</span><span className="detail-rank">#{String(allResults.findIndex((result) => result.id === selected.id) + 1).padStart(2, "0")}</span></div>
              <div className="detail-date"><strong>{selected.weekday}</strong><span>{selected.date}</span></div>
              <div className="detail-time"><strong>{selected.time}</strong><span>to {selected.end}</span></div>
              <div className="detail-meta"><span className="format-marker imax-marker" /> {selected.type} <span>·</span> {selected.room}</div>

              <div className="seat-map-wrap">
                <div className="screen-label"><span /> Screen <span /></div>
                <div className="seat-map" aria-label={`Seat map with ${selected.seat} selected`}>
                  {['A', 'B', 'C', 'D', 'E', 'F', 'G', 'H', 'J', 'K'].map((row) => <div className={`seat-row ${row === 'K' ? 'rear-row' : ''}`} key={row}><span className="row-label">{row}</span>{Array.from({ length: 13 }, (_, index) => { const seat = index + 13; const isSelected = `${row}${seat}` === selected.seat; const isOpen = (seat + row.charCodeAt(0)) % 5 !== 0; return <span className={`seat-cell ${isSelected ? 'is-picked' : ''} ${isOpen ? 'is-open' : 'is-taken'}`} key={seat} />; })}</div>)}
                </div>
                <div className="map-legend"><span><i className="seat-swatch picked" /> {selected.seat} selected</span><span><i className="seat-swatch open" /> Open</span><span><i className="seat-swatch taken" /> Taken</span></div>
              </div>

              <div className="seat-callout"><div className="seat-callout-icon"><Crosshair size={17} /></div><div><span>Best available seat</span><strong>{selected.seat}</strong><p>Exact rear-row centre for this auditorium.</p></div><div className="callout-score"><strong>{selected.score}</strong><span>/ 100</span></div></div>

              <div className="detail-specs"><div><span>Tickets from</span><strong>{selected.price}</strong></div><div><span>Open seats</span><strong>{selected.available}</strong></div><div><span>Scan age</span><strong>{scanComplete ? "2 min" : "now"}</strong></div></div>
              <a className="booking-button" href={selected.href} target="_blank" rel="noreferrer"><Ticket size={16} /> Open Vue booking <ArrowUpRight size={15} /></a>
            </aside>
          </div>

          <footer className="method-note"><WandSparkles size={15} /><span><strong>How SeatFinder scores seats</strong> Available seats are measured against the visual centre of the rear row. Each auditorium is normalized independently, so use format and score together.</span><button><CircleHelp size={14} /> Read method</button></footer>
        </div>
      </main>
    </div>
  );
}

createRoot(document.getElementById("root")).render(<App />);
