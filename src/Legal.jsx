export function Legal({ locale = "de", onNav }) {
  const en = locale === "en";
  return (
    <section className="stack">
      <h1>{en ? "Privacy" : "Datenschutz"}</h1>
      <p>{en ? "Zugwerk stores local games only in this browser. An account stores email, name, birth year and games on the server you start yourself." : "Zugwerk speichert lokale Partien nur in diesem Browser. Ein Konto speichert E-Mail, Name, Geburtsjahr und Partien auf dem Server, den du selbst startest."}</p>
      <p>{en ? "Child profiles under 16 get no public chat and no forum." : "Kinderprofile unter 16 Jahren bekommen keinen öffentlichen Chat und kein Forum."}</p>
      <p>{en ? "Deleting an account removes the login and replaces name and email. Games stay without the deleted name so opponents' ratings remain correct." : "Die Kontolöschung entfernt die Anmeldung und ersetzt Name und E-Mail. Partien bleiben ohne den gelöschten Namen erhalten, damit die Wertung der Gegner stimmt."}</p>
      <p>{en ? "Stockfish runs only on the server and is not shipped with the app. chess.js is under BSD-2-Clause." : "Stockfish läuft nur auf dem Server und wird nicht mit der App ausgeliefert. chess.js steht unter BSD-2-Clause."}</p>
      <p>{en ? "This version has no payment model. A later subscription must not change rating or thinking time." : "Es gibt kein Bezahlmodell in dieser Version. Ein späteres Abo darf weder Wertung noch Bedenkzeit ändern."}</p>
      <p>{en ? "Only the server accepts rated online moves. The clock runs on the server. An illegal move is rejected." : "Gewertete Online-Züge nimmt nur der Server an. Die Uhr läuft auf dem Server. Ein Zug, der gegen die Regeln verstößt, wird abgelehnt."}</p>
      <p>{en ? "After a rated game of at least ten moves, the server compares the moves with Stockfish. A high match is noted. That is a hint, not an automatic ban." : "Nach einer gewerteten Partie mit mindestens zehn Zügen vergleicht der Server die Züge mit Stockfish. Eine hohe Übereinstimmung wird vermerkt. Das ist ein Hinweis, kein automatischer Ausschluss."}</p>
      <button onClick={() => onNav("home")}>{en ? "Home" : "Start"}</button>
    </section>
  );
}
