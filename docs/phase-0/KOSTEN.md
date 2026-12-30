# Kostenschätzung

Alle Beträge sind Schätzungen für den Betrieb, keine Angebote. Entwicklung durch dieses Vorhaben ist nicht in Euro beziffert. Preise ohne Umsatzsteuer. Stand der gelesenen Übersichten: Dezember 2026. Vor jeder Bestellung den Checkout-Preis prüfen.

## Einmalig und jährlich

| Posten | Betrag | Quelle |
| --- | --- | --- |
| Apple Developer Program | 99 USD pro Jahr | Vergleichsseiten und Apple-Angabe, gelesen 30.12.2026 über die Suche |
| Google Play | 25 USD einmal | Play Console Help |
| Domain | etwa 10 bis 20 EUR pro Jahr | grobe Annahme, kein Angebot eingeholt |

Store-Anteil an Abos: für kleine Entwickler oft 15 Prozent. Die genaue Rate hängt vom Store, vom Land und vom Programm ab und wurde nicht auf den Store-Preisseiten selbst nachgerechnet.

## Betrieb, Start

Annahme: wenige tausend Partien am Tag, ein Serverraum in Deutschland.

| Posten | Monat netto | Grundlage |
| --- | --- | --- |
| App und WebSocket, CX33 | 8,49 EUR | Hetzner-Preisübersicht, CX33 8,49 EUR |
| Datenbank und Redis, CX23 | 5,49 EUR | dieselbe Übersicht, CX23 5,49 EUR; eine andere Seite nennt 5,99 EUR inklusive IPv4 |
| Stockfish-Arbeiter, CX43 | 15,99 EUR | dieselbe Übersicht, CX43 15,99 EUR |
| Backups, etwa 20 Prozent | etwa 6 EUR | üblicher Hetzner-Aufschlag auf Server, gerundet |
| Summe Start | etwa 36 bis 45 EUR | gerundet, ohne Domain und ohne Store |

Hetzner Cloud hat in der gelesenen Übersicht kein eigenes Managed PostgreSQL. Sicherung und Wiederherstellung liegen bei uns.

## Betrieb, Wachstum

Annahme: etwa 10.000 täglich aktive Konten. Das ist eine Planungszahl, keine Messung.

| Posten | Monat netto |
| --- | --- |
| Zwei App-Server CX43 | 31,98 EUR |
| Datenbank CX53 | 29,49 EUR |
| Drei Engine-Server CX53 | 88,47 EUR |
| Backups und ein kleiner Redis-Server | etwa 20 EUR |
| Summe Wachstum | etwa 170 bis 220 EUR |

Engine-Last hängt an Review und Bots, nicht an der reinen Zugprüfung. Wenn viele Personen gleichzeitig eine tiefe Analyse wollen, steigen vor allem die Engine-Server.

## Was nicht enthalten ist

Arbeitszeit, Rechtsprüfung, Steuerberatung, Support, Übersetzungen durch Menschen, Marketing, Geräte für Tests, Apple- und Google-Gebühren in Euro umgerechnet, Umsatzsteuer.
