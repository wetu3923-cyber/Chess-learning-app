# Offene Punkte

Stand 30.12.2026.

Gebaut und geprüft sind lokale Partien, Online mit Serveruhr, Fernschach, Puzzles, Lektionen, Varianten, Community, Zuschauen, Stockfish-Analyse und die eigenen Funktionen in einfacher Form.

Noch offen, weil dieser Rechner oder der bisherige Stand das nicht hergibt:

- Eine native iOS-App braucht einen Mac mit Xcode. Ein Android-Paket braucht Android Studio. Beides fehlt hier. Die Hinweise stehen in `docs/phase-5/MOBIL.md`.
- Die Store-Einreichung, Impressum einer echten Firma und eine anwaltliche Lizenzprüfung fehlen.
- Events starten noch keine echte Turnierpartie.
- Bughouse zeigt ein Brett zur Zeit. 4-Spieler prüft kein Schach.
- Die Statistik zählt erste Züge, Zugzeiten und Partieenden aus dem lokalen Archiv. Sie wertet nicht jede Archivpartie mit der Engine aus.
- Der Fehlerplan nennt bis zu drei schwache Züge. Er startet die Übungsstellung noch nicht selbst auf dem Brett.
- Anti-Cheat lehnt illegale Züge und fremde Uhrzeiten ab. Eine Erkennung von Engine-Hilfe während der Partie fehlt.
- 60 fps am Brett wurden nicht gemessen.
