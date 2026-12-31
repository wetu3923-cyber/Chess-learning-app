import { useState } from "react";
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

export function Stats({ locale = "de", onNav }) {
  const en = locale === "en";
  const games = loadStore().games || [];
  const summary = summarizeGames(games);
  const [reviewNote, setReviewNote] = useState("");

  async function reviewArchive() {
    const pending = games.filter((game) => game.pgn).slice(0, 5);
    if (!pending.length) {
      setReviewNote("Keine gespeicherte Partie.");
      return;
    }
    setReviewNote(`Die Engine prüft ${pending.length} Partien.`);
    let accuracy = 0;
    let weak = 0;
    let counted = 0;
    try {
      for (const game of pending) {
        const response = await fetch("/api/review", {
          method: "POST",
          headers: { "content-type": "application/json" },
          body: JSON.stringify({ pgn: game.pgn }),
        });
        const data = await response.json();
        if (!response.ok) continue;
        accuracy += data.accuracy || 0;
        weak += (data.moves || []).filter((move) => move.classification !== "gut").length;
        counted += 1;
      }
      if (!counted) {
        setReviewNote("Prüfung fehlgeschlagen.");
        return;
      }
      setReviewNote(`${counted} ${counted === 1 ? "Partie" : "Partien"} geprüft. Mittlere Genauigkeit ${Math.round(accuracy / counted)}. Schwache Züge: ${weak}.`);
    } catch {
      setReviewNote("Der Server ist nicht erreichbar.");
    }
  }
  return (
    <section className="stack">
      <h1>{en ? "Stats" : "Statistik"}</h1>
      <p>{en ? "Saved games" : "Gespeicherte Partien"}: {summary.finished}</p>
      <div className="card stack">
        <strong>{en ? "Common first moves" : "Häufige erste Züge"}</strong>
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
      <button onClick={reviewArchive}>{en ? "Review archive with the engine" : "Archiv mit der Engine prüfen"}</button>
      {reviewNote && <p className="banner">{reviewNote}</p>}
      <p className="muted">Die Schwächenkarte ist im freien Tarif sichtbar. Sie zählt Enden und erste Züge aus dem lokalen Archiv.</p>
      <button onClick={() => onNav("home")}>{en ? "Home" : "Start"}</button>
    </section>
  );
}
