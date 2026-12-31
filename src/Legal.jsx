export function Legal({ onNav }) {
  return (
    <section className="stack">
      <h1>Datenschutz</h1>
      <p>Zugwerk speichert lokale Partien nur in diesem Browser. Ein Konto speichert E-Mail, Name, Geburtsjahr und Partien auf dem Server, den du selbst startest.</p>
      <p>Kinderprofile unter 16 Jahren bekommen keinen öffentlichen Chat und kein Forum.</p>
      <p>Die Kontolöschung entfernt die Anmeldung und ersetzt Name und E-Mail. Partien bleiben ohne den gelöschten Namen erhalten, damit die Wertung der Gegner stimmt.</p>
      <p>Stockfish läuft nur auf dem Server und wird nicht mit der App ausgeliefert. chess.js steht unter BSD-2-Clause.</p>
      <p>Zugwerk Plus ist vorbereitet: 4,99 EUR im Monat oder 39,99 EUR im Jahr. Der Kauf ist noch nicht angebunden. Ein Abo ändert weder Wertung noch Bedenkzeit.</p>
      <p>Gewertete Online-Züge nimmt nur der Server an. Die Uhr läuft auf dem Server. Ein Zug, der gegen die Regeln verstößt, wird abgelehnt.</p>
      <p>Nach einer gewerteten Partie mit mindestens zehn Zügen vergleicht der Server die Züge mit Stockfish. Eine hohe Übereinstimmung wird vermerkt. Das ist ein Hinweis, kein automatischer Ausschluss.</p>
      <button onClick={() => onNav("home")}>Start</button>
    </section>
  );
}
