export function Abo({ onNav, childProfile = false }) {
  return (
    <section className="stack">
      <h1>Abo</h1>
      <p>Zugwerk bleibt spielbar ohne Abo. Ein Abo ändert weder Wertung noch Bedenkzeit noch erlaubte Züge.</p>
      <div className="card stack">
        <strong>Frei</strong>
        <p>Gewertete Partien, alle Zeitkontrollen, Fernschach, alle 20 Bots, alle Varianten, Puzzles, Tagespuzzle, Ranglisten, Turniere und Clubs.</p>
        <p>Die Schwächenkarte der Woche bleibt frei. Solange der Kauf nicht angebunden ist, bleiben auch die Reviews frei.</p>
      </div>
      <div className="card stack">
        <strong>Zugwerk Plus</strong>
        <p>4,99 EUR im Monat oder 39,99 EUR im Jahr.</p>
        <p>Unbegrenzte tiefe Reviews, längere Engine-Analyse, weiterer Eröffnungs-Explorer, alle Lektionen, zusätzliche Brett- und Figurensätze und mehr Urlaubstage im Fernschach.</p>
      </div>
      <div className="card stack">
        <strong>Wird nicht verkauft</strong>
        <p>Höhere Wertung, mehr Bedenkzeit, Hinweise in einer gewerteten Partie, schwächere Gegner und Schutz vor Anti-Cheat.</p>
      </div>
      {childProfile ? (
        <p className="banner">Ein Kinderprofil kauft nicht selbst. Ein Kauf läuft über das Familienprofil der Eltern.</p>
      ) : (
        <p className="banner">Der Kauf ist noch nicht angebunden. Es wird nichts abgebucht. Bis dahin bleiben alle gebauten Funktionen frei.</p>
      )}
      <button onClick={() => onNav("home")}>Start</button>
    </section>
  );
}
