# Architektur

## Stack

| Teil | Wahl | Grund |
| --- | --- | --- |
| App | Expo und React Native, TypeScript | Eine Codebasis für iOS und Android. Web-Ziel zum Prüfen auf diesem Rechner. |
| Regeln | Eigenes Paket `packages/rules`, oder chess.js nur für Standardschach | chess.js ist BSD-2-Clause. Varianten brauchen eigene Regeln. chessground, chessops und Fairy-Stockfish sind GPL und kommen nicht in die App. |
| Brett | Eigene Ansicht | Premoves, Pfeile, Screenreader und 60 fps bleiben unter unserer Kontrolle. |
| Server | Node.js, Fastify, WebSocket | Gleicher Sprachraum wie die App. |
| Daten | PostgreSQL | Partien, Wertung, Konten. |
| Kurzzeit | Redis | Matchmaking, Uhr-Sitzungen, Wiederverbinden. |
| Engine | Stockfish nur als Serverprozess über UCI | Die App erhält die Engine nicht. Siehe `LIZENZEN.md`. |
| Offline-Bots | Eigene, schwächere Engine auf dem Gerät | Kein GPL-Code in der Store-App. Starke Analyse bleibt online. |

Flutter wurde verworfen, weil Regeln, Server und App dann zwei Sprachen brauchen. Native Swift und Kotlin wurden verworfen, weil zwei Apps denselben Funktionsumfang doppelt tragen.

## Serverautorität

1. Die App sendet einen Zugwunsch.
2. Der Server lädt die Partie, prüft Legalität mit denselben Regeln und lehnt illegale Züge ab.
3. Der Server schreibt den Zug, stellt die Uhr und schickt den neuen Stand an beide Seiten und an Zuschauer.
4. Die Uhr läuft auf dem Server. Die App zeigt sie nur an. Nach Verbindungsabbruch gilt die Serverzeit, nicht die Gerätezeit.

Fernschach-Fristen, Urlaub und bedingte Züge liegen ebenfalls auf dem Server.

## Wiederverbinden

Jede Partie hat eine Sitzungsnummer und die letzte Zugnummer. Die App verbindet sich neu, sendet beide Nummern und erhält fehlende Züge. Ein zweites Gerät derselben Person übernimmt die Sitzung, das erste wird Zuschauer.

## Anti-Cheat

Kein Verfahren erkennt jede Hilfe. Geplant: Server prüft Züge, Zeitstempel und unmögliche Zugfolgen. Nach der Partie vergleicht die Engine die Züge mit der Bewertung. Auffällige Konten gehen in eine menschliche Prüfung. Gemeldete Partien bleiben gespeichert, bis die Prüfung endet. Sanktionen: Warnung, Wertungssperre, Kontosperre.

## Konten und Kinder

Anmeldung mit E-Mail und Passwort, Passwort nur als Hash. Später Apple und Google. Kinderprofil: Geburtsjahr, keine öffentliche Suche, kein öffentlicher Chat, Einladungen nur über das Familienprofil. Kontolöschung in der App entfernt Profil, Chat und öffentliche Partiebezugnahme; die Partie selbst bleibt ohne Namen erhalten, damit die Wertung der Gegner stimmt.

## Offline

Lokale Partie, Bots, Archiv, PGN und FEN laufen ohne Netz. Sobald Netz da ist, lädt die App nur, was die Person freigibt.

## Ordner, sobald Phase 1 beginnt

```
apps/mobile
apps/server
packages/rules
packages/engine-local
schema/schema.sql
docs/
```

Phase 0 legt nur `schema/`, `docs/` und die Prüfung an.
