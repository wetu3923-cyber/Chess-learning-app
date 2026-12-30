# Datenmodell

Die verbindliche Fassung ist `schema/schema.sql`. Hier die Bedeutung.

## Konto

`users` hält E-Mail, Anzeigename, Sprache, Geburtsjahr und die Rolle `player`, `child` oder `parent`. `sessions` hält angemeldete Geräte. Löschung setzt `deleted_at` und entfernt die E-Mail.

## Wertung

`ratings` hat eine Zeile je Person und Pool: bullet, blitz, rapid, daily, chess960 und die weiteren Varianten, sobald sie gewertet sind. Gespeichert werden Glicko-2-Wert, Abweichung und Volatilität.

## Partie

`games` hält Variante, Zeitkontrolle, FEN, PGN, Ergebnis und ob die Partie gewertet ist. `game_players` verbindet Personen oder Bots mit einer Farbe. `moves` ist die vom Server angenommene Zugliste mit Restzeit. `clocks` ist der Serverstand der Uhr.

`conditional_lines` speichert bedingte Fernschachzüge. `vacations` gilt für eine Person und, wenn `game_id` gesetzt ist, nur für diese Partie.

## Training und Analyse

`puzzles` kommt aus der CC0-Datenbank. `puzzle_attempts` gehört einer Person. `reviews` speichert Genauigkeit und Fehlerklassen je Partie. `lessons` und `lesson_progress` kommen in Phase 4.

## Wettbewerb und Community

`tournaments`, `tournament_players`, `leagues`, `clubs`, `friendships`, `blocks`, `reports`, `messages`. Chat-Nachrichten von Kindern werden nicht in öffentlichen Räumen gespeichert, weil es diese Räume für sie nicht gibt.

## Was das Modell noch nicht leistet

Es ist SQL-Text. Es wurde in Phase 0 gegen keine laufende Datenbank ausgeführt. Indizes für Matchmaking und das Löschkonzept im Detail folgen mit dem Server in Phase 2.
