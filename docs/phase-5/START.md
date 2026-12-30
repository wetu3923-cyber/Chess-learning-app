# Stockfish auf dem Server

Stockfish 19 liegt auf diesem Rechner unter `C:\agent\engines\stockfish\stockfish\stockfish-windows-x86-64-universal.exe`. Die Datei gehört nicht ins Repository.

Der Server startet sie als eigenes Programm. Die App bekommt nur die Bewertung.

```bash
npm run server
npm run dev
```

In der Analyse eine FEN eintragen und „Stellung bewerten“ tippen. Wenn Stockfish fehlt, rechnet die lokale Engine.

„Partie prüfen“ lässt Stockfish die eingetragene PGN Zug für Zug bewerten. Wenn Stockfish fehlt, prüft die lokale Engine.
