import React, { useEffect } from "react";
import { ArrowLeft, BookOpen, CircleHelp, Crosshair, ScanLine, Users } from "lucide-react";

const sections = [
  ["contiguous-groups", "Contiguous groups"],
  ["visual-centre", "Rear-row visual centre"],
  ["auditorium-scores", "Auditorium-normalized scores"],
  ["availability-evidence", "Availability evidence"],
  ["limitations", "Limits and fixture data"],
];

export default function RankingGuide({ onBack }) {
  useEffect(() => {
    document.getElementById("ranking-guide-title")?.focus();
  }, []);

  return (
    <main className="guide-main" aria-labelledby="ranking-guide-title">
      <div className="guide-wrap">
        <nav className="guide-nav" aria-label="Guide navigation">
          <button type="button" className="guide-back-link" onClick={onBack}>
            <ArrowLeft size={15} aria-hidden="true" />
            Back to seat finder
          </button>
          <span className="guide-breadcrumb" aria-current="page">SeatFinder / Ranking guide</span>
        </nav>

        <article className="ranking-article">
          <header className="article-header">
            <div className="article-mark" aria-hidden="true"><BookOpen size={20} /></div>
            <h1 id="ranking-guide-title" tabIndex={-1}>How SeatFinder chooses a seat group</h1>
            <p className="article-lede">SeatFinder ranks showings by the best group of seats it can find, not by the number of empty seats alone. Here is what the score means, what evidence supports it, and where the method stops being certain.</p>
            <div className="article-meta"><span>SeatFinder method note</span><span>About 4 minutes</span><span>Updated with the current ranking model</span></div>
          </header>

          <div className="article-layout">
            <aside className="article-toc" aria-label="On this page">
              <p>On this page</p>
              <ol>
                {sections.map(([id, label], index) => <li key={id}><a href={`#${id}`}><span>{String(index + 1).padStart(2, "0")}</span>{label}</a></li>)}
              </ol>
            </aside>

            <div className="article-body">
              <section id="contiguous-groups" className="article-section">
                <h2>Start with seats that stay together</h2>
                <p>When you ask for two to eight seats, SeatFinder looks across each row for an open run of exactly that size. A group only qualifies when every seat is next to the previous one in the same row. Two open seats split by an occupied seat or an aisle are not treated as a pair.</p>
                <div className="method-callout">
                  <Users size={18} aria-hidden="true" />
                  <div><strong>Why this comes first</strong><p>A showing with 20 empty seats is not useful to a group of four if those seats cannot be booked together.</p></div>
                </div>
                <p>The list still shows the total number of open seats as supporting evidence. The recommendation itself is driven by the strongest contiguous group that was found for your party size.</p>
              </section>

              <section id="visual-centre" className="article-section">
                <h2>Prefer the rear-row visual centre</h2>
                <p>For every qualifying group, the model calculates its centre point from the seat coordinates. The target is the midpoint of the rear row: a practical proxy for a centred, farther-back view of the screen.</p>
                <div className="method-diagram" aria-label="Diagram showing the rear row visual centre as the target point">
                  <div className="diagram-screen">SCREEN</div>
                  <div className="diagram-rows"><span>front</span><i /><i /><i /><i /><strong><b aria-hidden="true" /> rear row · visual centre</strong></div>
                </div>
                <p>Distance from that target reduces the score. Groups with a wider spread also receive a small penalty, which keeps the centre of a group meaningful rather than rewarding a loosely distributed set of seats.</p>
              </section>

              <section id="auditorium-scores" className="article-section">
                <h2>Read the score as an auditorium-relative guide</h2>
                <p>The displayed score starts at 100 and subtracts a distance penalty plus a smaller spread penalty, then floors at zero. In shorthand: <code>100 − (distance × 8) − (spread × 0.75)</code>.</p>
                <p>SeatFinder treats each showing’s seat map as its own coordinate space. That is what “normalized per auditorium” means in the interface: the score is about position within the available map, not a bonus for IMAX, Laser, price, or a particular cinema brand.</p>
                <div className="method-callout method-callout--quiet">
                  <CircleHelp size={18} aria-hidden="true" />
                  <div><strong>Do not compare scores as universal grades</strong><p>A 92 in one map is a ranking signal, not proof that it is objectively better than an 88 in a different auditorium. Keep the format, room, and actual seat diagram in view.</p></div>
                </div>
              </section>

              <section id="availability-evidence" className="article-section">
                <h2>Use availability as evidence, not a promise</h2>
                <p>A live scan visits Vue’s film and booking pages, finds bookable showings, and reads the seat states that are exposed there. Showings without a usable seat map are left out of the ranked results and surfaced as worker notes when possible.</p>
                <div className="evidence-strip"><span><ScanLine size={17} aria-hidden="true" /><strong>Live scan</strong><small>Seat states read from Vue</small></span><span><Crosshair size={17} aria-hidden="true" /><strong>Ranked group</strong><small>Position calculated from the map</small></span><span><BookOpen size={17} aria-hidden="true" /><strong>Booking check</strong><small>Confirm before you pay</small></span></div>
                <p>Availability can change between the scan and checkout. Use the booking link to confirm the showing, seat state, price, and any restrictions before purchase.</p>
              </section>

              <section id="limitations" className="article-section article-section--last">
                <h2>Know the limits of the current model</h2>
                <p>Before a live scan runs, the app shows saved fixture data. That preview is useful for demonstrating the workflow, but it is not a current Vue inventory and should not be read as a live promise.</p>
                <p>The current seat model also uses SeatFinder’s row-and-seat coordinate system. A live scan fills that model with the seat states it can read from Vue; it does not independently verify every auditorium’s physical layout, aisles, sightlines, accessible seating, recliners, or premium-seat rules. If the source markup changes or the map is incomplete, SeatFinder may omit the showing or add a worker warning.</p>
                <div className="limitation-note"><strong>The short version</strong><span>SeatFinder is a fast way to narrow the field. Vue remains the source of truth at checkout.</span></div>
              </section>
            </div>
          </div>

          <footer className="article-footer">
            <p>Want to compare a showing now?</p>
            <button type="button" className="guide-back-action" onClick={onBack}><ArrowLeft size={15} aria-hidden="true" /> Return to seat finder</button>
          </footer>
        </article>
      </div>
    </main>
  );
}
