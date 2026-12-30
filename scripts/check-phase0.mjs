import { readFileSync, existsSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

const root = join(dirname(fileURLToPath(import.meta.url)), "..");

const requiredFiles = [
  "README.md",
  "docs/CHECKLISTE.md",
  "docs/phase-0/KONZEPT.md",
  "docs/phase-0/SCREENS.md",
  "docs/phase-0/ARCHITEKTUR.md",
  "docs/phase-0/DATENMODELL.md",
  "docs/phase-0/KOSTEN.md",
  "docs/phase-0/LIZENZEN.md",
  "docs/phase-0/MONETARISIERUNG.md",
  "docs/phase-0/START.md",
  "docs/phase-0/OFFEN.md",
  "schema/schema.sql",
];

const requiredIds = [
  "R01", "R02", "R03", "R04", "R05", "R06", "R07", "R08", "R09", "R10", "R11", "R12", "R13", "R14",
  "S01", "S02", "S03", "S04", "S05", "S06", "S07", "S08", "S09", "S10", "S11", "S12", "S13", "S14", "S15", "S16", "S17", "S18", "S19",
  "W01", "W02", "W03", "W04", "W05", "W06", "W07",
  "L01", "L02", "L03", "L04", "L05", "L06", "L07", "L08", "L09", "L10",
  "A01", "A02", "A03", "A04", "A05", "A06", "A07", "A08",
  "C01", "C02", "C03", "C04", "C05", "C06", "C07", "C08", "C09", "C10",
  "D01", "D02", "D03", "D04", "D05", "D06", "D07", "D08",
  "T01", "T02", "T03", "T04", "T05", "T06", "T07", "T08", "T09", "T10", "T11", "T12",
  "M01",
  "E01", "E02", "E03", "E04", "E05", "E06", "E07", "E08", "E09", "E10", "E11", "E12",
  "P01", "P02", "P03", "P04", "P05",
];

const requiredTables = [
  "users", "sessions", "ratings", "games", "game_players", "moves", "clocks",
  "conditional_lines", "vacations", "puzzles", "puzzle_attempts", "reviews",
  "friendships", "blocks", "reports", "clubs", "tournaments", "messages",
];

const allowedStatus = new Set(["geplant", "konzept", "teilweise", "fertig"]);
const errors = [];

for (const file of requiredFiles) {
  if (!existsSync(join(root, file))) errors.push(`Datei fehlt: ${file}`);
}

const checklist = readFileSync(join(root, "docs/CHECKLISTE.md"), "utf8");
const found = new Map();
for (const line of checklist.split(/\r?\n/)) {
  const match = line.match(/^\| ([A-Z][0-9]{2}) \| .+ \| [0-5] \| ([a-z]+) \|$/);
  if (!match) continue;
  const [, id, status] = match;
  if (found.has(id)) errors.push(`Doppelte ID: ${id}`);
  if (!allowedStatus.has(status)) errors.push(`Ungültiger Status bei ${id}: ${status}`);
  found.set(id, status);
}

for (const id of requiredIds) {
  if (!found.has(id)) errors.push(`Checkliste ohne ID: ${id}`);
}

const eigene = requiredIds.filter((id) => id.startsWith("E"));
if (eigene.length < 10) errors.push("Weniger als 10 eigene Funktionen");

for (const id of eigene) {
  if (found.get(id) !== "konzept") errors.push(`${id} muss in Phase 0 den Status konzept haben`);
}

const fertigVerboten = ["R01", "S01", "S11", "W01", "L01", "A01", "C01"];
for (const id of fertigVerboten) {
  if (found.get(id) === "fertig") errors.push(`${id} darf in Phase 0 nicht fertig sein`);
}

const konzept = readFileSync(join(root, "docs/phase-0/KONZEPT.md"), "utf8");
if (!konzept.includes("Zugwerk")) errors.push("Konzept nennt den Namen Zugwerk nicht");
for (const id of eigene) {
  if (!konzept.includes(id)) errors.push(`Konzept nennt ${id} nicht`);
}

const licenses = readFileSync(join(root, "docs/phase-0/LIZENZEN.md"), "utf8");
for (const needle of ["Stockfish", "GPLv3", "BSD-2-Clause", "CC0", "chessground"]) {
  if (!licenses.includes(needle)) errors.push(`Lizenzen ohne ${needle}`);
}

const schema = readFileSync(join(root, "schema/schema.sql"), "utf8");
for (const table of requiredTables) {
  if (!schema.includes(`CREATE TABLE ${table} (`)) errors.push(`Schema ohne Tabelle ${table}`);
}

if (errors.length) {
  console.error("Phase 0 Prüfung fehlgeschlagen");
  for (const error of errors) console.error(`- ${error}`);
  process.exit(1);
}

console.log("Phase 0 Prüfung bestanden");
console.log(`Dateien: ${requiredFiles.length}`);
console.log(`Checklistenpunkte: ${found.size}`);
console.log(`Eigene Funktionen: ${eigene.length}`);
console.log(`Tabellen: ${requiredTables.length}`);
