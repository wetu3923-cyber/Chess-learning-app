import { useEffect, useMemo, useState } from "react";

const SAMPLE_RANKING = [
  { id: "p1", name: "Mara", rating: 1842, games: 41 },
  { id: "p2", name: "Jonas", rating: 1790, games: 38 },
  { id: "p3", name: "Lea", rating: 1766, games: 29 },
  { id: "p4", name: "Omar", rating: 1712, games: 33 },
  { id: "p5", name: "Sofia", rating: 1688, games: 22 },
];

const SAMPLE_LEAGUE = {
  name: "Wochenliga Gold 1",
  week: "2026-W53",
  members: [
    { id: "p1", name: "Mara", points: 6, wins: 3, draws: 0, losses: 0, rating: 1842 },
    { id: "p2", name: "Jonas", points: 4, wins: 2, draws: 0, losses: 1, rating: 1790 },
    { id: "p3", name: "Lea", points: 3, wins: 1, draws: 1, losses: 1, rating: 1766 },
    { id: "p4", name: "Omar", points: 2, wins: 1, draws: 0, losses: 2, rating: 1712 },
    { id: "p5", name: "Sofia", points: 1, wins: 0, draws: 1, losses: 2, rating: 1688 },
  ],
};

const SAMPLE_TOURNAMENTS = [
  { id: "t1", name: "Feierabend-Arena", kind: "arena", status: "läuft", round: 4 },
  { id: "t2", name: "Samstag Schweizer", kind: "swiss", status: "Anmeldung", round: 0 },
  { id: "t3", name: "Sonntag K.-o.", kind: "knockout", status: "Anmeldung", round: 0 },
];

function rankSample(entries) {
  return [...entries]
    .sort((a, b) => b.rating - a.rating || b.games - a.games || a.name.localeCompare(b.name, "de"))
    .map((entry, index) => ({ ...entry, rank: index + 1 }));
}

function tableSample(members) {
  return [...members]
    .sort((a, b) => b.points - a.points || b.wins - a.wins || b.rating - a.rating)
    .map((entry, index) => ({ ...entry, place: index + 1 }));
}

const KIND_LABEL = {
  arena: "Arena",
  swiss: "Schweizer",
  knockout: "K.-o.",
};

export function Compete({ ranking: rankingProp, league: leagueProp, tournaments: tournamentProp, connected = false }) {
  const [tab, setTab] = useState("ranking");
  const [ranking, setRanking] = useState(rankingProp || null);
  const [league, setLeague] = useState(leagueProp || null);
  const [tournaments, setTournaments] = useState(tournamentProp || null);
  const [live, setLive] = useState(connected);

  useEffect(() => {
    let cancelled = false;
    Promise.all([
      fetch("/api/leaderboard?pool=blitz").then((response) => response.json()),
      fetch("/api/league").then((response) => response.json()),
      fetch("/api/events").then((response) => response.json()),
    ]).then(([board, leagueData, eventData]) => {
      if (cancelled) return;
      setRanking((board.rows || []).map((row) => ({ id: row.name, name: row.name, rating: row.rating, games: row.games })));
      setLeague({
        name: leagueData.name || "Wochenliga",
        week: "letzte 7 Tage",
        members: leagueData.members || [],
        groups: leagueData.groups || [],
        movements: leagueData.movements || [],
      });
      setTournaments((eventData.events || []).map((event) => ({
        id: event.id,
        name: event.name,
        kind: event.kind === "Arena" ? "arena" : event.kind === "Schweizer" ? "swiss" : "knockout",
        status: event.status === "running" ? "läuft" : event.status === "finished" ? "beendet" : event.status,
        round: event.round || 0,
      })));
      setLive(true);
    }).catch(() => {
      if (!cancelled) setLive(false);
    });
    return () => {
      cancelled = true;
    };
  }, []);

  const usingSample = !live || !ranking || !league || !tournaments;
  const rankingRows = useMemo(
    () => rankSample(usingSample ? SAMPLE_RANKING : ranking),
    [ranking, usingSample],
  );
  const leagueView = usingSample ? SAMPLE_LEAGUE : league;
  const leagueRows = useMemo(() => tableSample(leagueView.members || []), [leagueView]);
  const tournamentRows = usingSample ? SAMPLE_TOURNAMENTS : tournaments;

  return (
    <section className="stack">
      <h2>Wettbewerb</h2>
      {usingSample && (
        <p className="banner">Beispieldaten. Es ist keine echte Datenbank angebunden.</p>
      )}
      <div className="row">
        <button className={tab === "ranking" ? "primary" : ""} onClick={() => setTab("ranking")}>Rangliste</button>
        <button className={tab === "league" ? "primary" : ""} onClick={() => setTab("league")}>Liga</button>
        <button className={tab === "tournaments" ? "primary" : ""} onClick={() => setTab("tournaments")}>Turniere</button>
      </div>

      {tab === "ranking" && (
        <div className="card stack">
          <h2>Rangliste</h2>
          <p className="muted">Sortiert nach Wertung, dann nach Partien.</p>
          {rankingRows.map((row) => (
            <div className="row" key={row.id}>
              <span>{row.rank}.</span>
              <span>{row.name}</span>
              <span className="muted">{Math.round(row.rating)}</span>
            </div>
          ))}
        </div>
      )}

      {tab === "league" && (
        <div className="card stack">
          <h2>Liga-Tabelle</h2>
          <p className="muted">{leagueView.name} · {leagueView.week}</p>
          {(leagueView.groups?.length ? leagueView.groups : [{ id: "one", name: leagueView.name, members: leagueRows }]).map((group) => (
            <div key={group.id} className="stack">
              <strong>{group.name}</strong>
              {(group.members || []).map((row) => (
                <div className="row" key={row.id}>
                  <span>{row.place}.</span>
                  <span>{row.name}</span>
                  <span>{row.points} Pkt</span>
                  <span className="muted">{row.wins}-{row.draws}-{row.losses}</span>
                </div>
              ))}
            </div>
          ))}
          {(leagueView.movements || []).filter((move) => move.reason !== "stay").map((move) => (
            <p key={move.id} className="muted">{move.name || move.id}: {move.reason === "promote" ? "steigt auf" : "steigt ab"}</p>
          ))}
          <p className="muted">Punkte aus beendeten Online-Partien der letzten sieben Tage. Sieg zählt 2, Remis zählt 1. Der Erste einer unteren Gruppe steigt auf, der Letzte einer oberen Gruppe steigt ab.</p>
          {live && <button onClick={async () => {
            const token = localStorage.getItem("zugwerk-token");
            const response = await fetch("/api/league/close", { method: "POST", headers: token ? { authorization: `Bearer ${token}` } : {} });
            const data = await response.json();
            setLeague({
              name: data.name || "Wochenliga",
              week: "letzte 7 Tage",
              members: data.members || [],
              groups: data.groups || [],
              movements: data.movements || [],
            });
          }}>Woche abschließen</button>}
        </div>
      )}

      {tab === "tournaments" && (
        <div className="card stack">
          <h2>Turnierliste</h2>
          {tournamentRows.map((row) => (
            <div className="stack" key={row.id}>
              <div className="row">
                <strong>{row.name}</strong>
                <span className="muted">{KIND_LABEL[row.kind] || row.kind}</span>
              </div>
              <p className="muted">{row.status}{row.round ? ` · Runde ${row.round}` : ""}</p>
            </div>
          ))}
        </div>
      )}
    </section>
  );
}

export default Compete;
