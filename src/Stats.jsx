import { loadStore } from "./storage.js";
import { summarizeGames } from "./stats.js";

const REASON = {
  checkmate: "Matt",
  stalemate: "Patt",
  resignReason: "Aufgabe",
  agreed: "Remis",
  timeout: "Zeit",
  threefold: "Wiederholung",
  fifty: "50 Züge",
  material: "Material",
};

export function Stats({ onNav }) {
  const summary = summarizeGames(loadStore().games || []);
  return (
    <section className="stack">
      <h1>Statistik</h1>
      <p>Gespeicherte Partien: {summary.finished}</p>
      <div className="card stack">
        <strong>Häufige erste Züge</strong>
        {summary.topOpenings.length === 0 && <p className="muted">Noch keine Partie im Archiv.</p>}
        {summary.topOpenings.map((item) => <p key={item.name}>{item.name} · {item.count}</p>)}
      </div>
      <div className="card stack">
        <strong>Zeitnutzung</strong>
        <p>{summary.averageMoveMs ? `Durchschnitt je eigenem Zug: ${(summary.averageMoveMs / 1000).toFixed(1)} Sekunden.` : "Noch keine gemessenen Zugzeiten."}</p>
      </div>
      <div className="card stack">
        <strong>Schwächenkarte der Woche</strong>
        <p>{summary.week === 1 ? "1 Partie" : `${summary.week} Partien`} in den letzten sieben Tagen.</p>
        {Object.keys(summary.weekReasons).length === 0 && <p className="muted">Diese Woche noch keine gespeicherte Partie.</p>}
        {Object.entries(summary.weekReasons).map(([reason, count]) => (
          <p key={reason}>{REASON[reason] || reason} · {count}</p>
        ))}
      </div>
      <div className="card stack">
        <strong>Wie Partien endeten</strong>
        {Object.entries(summary.reasons).map(([reason, count]) => (
          <p key={reason}>{REASON[reason] || reason} · {count}</p>
        ))}
      </div>
      <p className="muted">Die Schwächenkarte ist im freien Tarif sichtbar. Sie zählt Enden und erste Züge aus dem lokalen Archiv.</p>
      <button onClick={() => onNav("home")}>Start</button>
    </section>
  );
}
