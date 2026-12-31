# Offene Punkte

Stand 31.12.2026.

Die Web-App ist lokal spielbar. Online braucht den lokalen Server. `npm test` prüft Regeln, Bots, Wertung, Turniere, Ligen und die Server-Schnittstellen.

Nicht fertig, weil dieser Rechner oder eine externe Stelle fehlt:

- Die Android-Debug-APK ist gebaut. Ein iOS-Build braucht weiter einen Mac mit Xcode. Die Hinweise stehen in `docs/phase-5/MOBIL.md`.
- Auf diesem Rechner gibt es keinen Android-Emulator und kein angeschlossenes Handy. Die APK wurde gebaut und auf Paketname und enthaltene Web-Dateien geprüft, aber nicht auf einem Gerät gestartet.
- Die Store-Einreichung, ein Impressum mit echter Firma und eine anwaltliche Lizenzprüfung fehlen.
- Die Abo-Seite zeigt Frei und Zugwerk Plus. Der Kauf ist nicht angebunden, es wird nichts abgebucht. Bis dahin bleiben die gebauten Funktionen frei. Ein Abo darf weder Wertung noch Bedenkzeit ändern.

Bekannte Grenzen der gebauten Funktionen:

- Bughouse zeigt beide Bretter untereinander. Auf dem Handy muss man zum zweiten Brett scrollen.
- Die Statistik prüft bis zu fünf Archivpartien mit der Engine.
- Der Fehlerplan öffnet die Übungsstellung und prüft den einen gesuchten Zug.
- Der Engine-Abgleich nach einer Partie ist ein Hinweis und kein automatischer Ausschluss.
- Die Wochenliga teilt Gruppen. Der Erste einer unteren Gruppe steigt auf, der Letzte einer oberen Gruppe steigt ab.
