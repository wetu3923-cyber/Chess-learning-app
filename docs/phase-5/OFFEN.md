# Offene Punkte

Stand 31.12.2026.

Gebaut und geprüft sind lokale Partien, Online mit Serveruhr, Fernschach, Puzzles, Lektionen, Varianten, Community, Zuschauen, Stockfish-Analyse und die eigenen Funktionen in einfacher Form.

Noch offen, weil dieser Rechner oder der bisherige Stand das nicht hergibt:

- Eine native iOS-App braucht einen Mac mit Xcode. Ein Android-Paket braucht Android Studio. Beides fehlt hier. Die Hinweise stehen in `docs/phase-5/MOBIL.md`.
- Die Store-Einreichung, Impressum einer echten Firma und eine anwaltliche Lizenzprüfung fehlen.
- Events starten ab zwei Spielern und paaren weitere Runden. Arena und Schweizer System spielen drei Runden. K.-o. spielt, bis ein Sieger feststeht. Ein Remis im K.-o. geht an die Seite mit mehr Restzeit.
- Bughouse zeigt beide Bretter untereinander. Auf dem Handy muss man zum zweiten Brett scrollen.
- Die Statistik prüft bis zu fünf Archivpartien mit der Engine.
- Der Fehlerplan öffnet die Übungsstellung auf dem Brett. Er prüft nur den einen gesuchten Zug.
- Anti-Cheat lehnt illegale Züge und fremde Uhrzeiten ab. Nach einer gewerteten Partie mit mindestens zehn Zügen vergleicht der Server die Züge mit Stockfish. Eine hohe Übereinstimmung wird vermerkt und führt nicht automatisch zum Ausschluss.
- Die Rangliste unter Turniere zeigt die Blitz-Wertung. Die Wochenliga zählt Punkte der letzten sieben Tage. Auf- und Abstieg zwischen Ligagruppen ist noch nicht angebunden.
- Das Brett zeigte in der mobilen Prüfung 60 bis 61 Bilder pro Sekunde.
