import { applyWeeklyLeague, leagueTable, splitIntoGroups } from "./compete.js";

export function createLeague(db, ratingFor) {
  db.exec(`CREATE TABLE IF NOT EXISTS league_seats (
    user_id TEXT PRIMARY KEY,
    tier INTEGER NOT NULL,
    group_index INTEGER NOT NULL
  )`);

  function weekPoints() {
    const since = new Date(Date.now() - 7 * 24 * 60 * 60 * 1000).toISOString();
    const games = db.prepare("SELECT white_id, black_id, result FROM games WHERE status = 'finished' AND created_at >= ? AND white_id IS NOT NULL AND black_id IS NOT NULL").all(since);
    const table = new Map();
    function seat(userId) {
      if (!table.has(userId)) {
        const user = db.prepare("SELECT name, role FROM users WHERE id = ? AND deleted_at IS NULL").get(userId);
        if (!user || user.role === "child") return null;
        table.set(userId, {
          id: userId,
          name: user.name,
          points: 0,
          wins: 0,
          draws: 0,
          losses: 0,
          rating: ratingFor(userId, "blitz").rating,
        });
      }
      return table.get(userId);
    }
    for (const game of games) {
      const white = seat(game.white_id);
      const black = seat(game.black_id);
      if (!white || !black) continue;
      if (game.result === "1-0") {
        white.points += 2;
        white.wins += 1;
        black.losses += 1;
      } else if (game.result === "0-1") {
        black.points += 2;
        black.wins += 1;
        white.losses += 1;
      } else if (game.result === "1/2-1/2") {
        white.points += 1;
        black.points += 1;
        white.draws += 1;
        black.draws += 1;
      }
    }
    return [...table.values()];
  }

  function ensureSeats(players) {
    const existing = new Set(db.prepare("SELECT user_id FROM league_seats").all().map((row) => row.user_id));
    const missing = players.filter((player) => !existing.has(player.id));
    if (!missing.length) return;
    const groups = splitIntoGroups(missing, 4);
    const insert = db.prepare("INSERT OR IGNORE INTO league_seats (user_id, tier, group_index) VALUES (?, ?, ?)");
    for (const group of groups) {
      for (const member of group.members) insert.run(member.id, group.index + 1, group.index);
    }
  }

  function groupsOf(players) {
    ensureSeats(players);
    const seats = db.prepare("SELECT user_id, tier, group_index FROM league_seats").all();
    const byId = new Map(players.map((player) => [player.id, player]));
    const buckets = new Map();
    for (const seat of seats) {
      const player = byId.get(seat.user_id);
      if (!player) continue;
      const key = `${seat.tier}:${seat.group_index}`;
      if (!buckets.has(key)) buckets.set(key, { id: key, name: `Liga ${seat.tier}`, tier: seat.tier, members: [] });
      buckets.get(key).members.push(player);
    }
    return [...buckets.values()].sort((a, b) => a.tier - b.tier || a.id.localeCompare(b.id));
  }

  function snapshot() {
    const players = weekPoints();
    const groups = groupsOf(players).map((group) => ({
      ...group,
      members: leagueTable(group.members),
    }));
    const preview = applyWeeklyLeague(groupsOf(players), { promoteCount: 1, relegateCount: 1, groupSize: 4 });
    return {
      name: "Wochenliga",
      week: "letzte 7 Tage",
      groups,
      members: groups[0]?.members || [],
      movements: preview.movements,
    };
  }

  function closeWeek() {
    const current = snapshot();
    const groups = groupsOf(weekPoints());
    const result = applyWeeklyLeague(groups, { promoteCount: 1, relegateCount: 1, groupSize: 4 });
    const next = splitIntoGroups(
      result.groups.flatMap((group) => group.members.map((member) => ({ ...member, tier: group.tier }))),
      4,
    );
    db.prepare("DELETE FROM league_seats").run();
    const insert = db.prepare("INSERT INTO league_seats (user_id, tier, group_index) VALUES (?, ?, ?)");
    const tierById = new Map();
    for (const group of result.groups) {
      for (const member of group.members) tierById.set(member.id, group.tier);
    }
    const byTier = new Map();
    for (const [userId, tier] of tierById) {
      if (!byTier.has(tier)) byTier.set(tier, []);
      byTier.get(tier).push({ id: userId, rating: ratingFor(userId, "blitz").rating, name: userId });
    }
    for (const [tier, members] of byTier) {
      splitIntoGroups(members, 4).forEach((group) => {
        for (const member of group.members) insert.run(member.id, tier, group.index);
      });
    }
    return { ...current, closed: true, nextGroups: next.length, movements: result.movements };
  }

  return { snapshot, closeWeek };
}

export function rebuildBlitz(db, updateRating) {
  db.prepare("DELETE FROM ratings WHERE pool = 'blitz'").run();
  const games = db.prepare("SELECT white_id, black_id, result FROM games WHERE status = 'finished' AND white_id IS NOT NULL AND black_id IS NOT NULL AND result IN ('1-0', '0-1', '1/2-1/2') ORDER BY created_at").all();
  function read(userId) {
    const row = db.prepare("SELECT rating, deviation, volatility, games FROM ratings WHERE user_id = ? AND pool = 'blitz'").get(userId);
    if (row) return row;
    db.prepare("INSERT INTO ratings (user_id, pool, rating, deviation, volatility, games) VALUES (?, 'blitz', 1500, 350, 0.06, 0)").run(userId);
    return { rating: 1500, deviation: 350, volatility: 0.06, games: 0 };
  }
  for (const game of games) {
    const white = read(game.white_id);
    const black = read(game.black_id);
    const whiteScore = game.result === "1-0" ? 1 : game.result === "0-1" ? 0 : 0.5;
    const nextWhite = updateRating(white, [{ ...black, score: whiteScore }]);
    const nextBlack = updateRating(black, [{ ...white, score: 1 - whiteScore }]);
    db.prepare("UPDATE ratings SET rating = ?, deviation = ?, volatility = ?, games = games + 1 WHERE user_id = ? AND pool = 'blitz'")
      .run(nextWhite.rating, nextWhite.deviation, nextWhite.volatility, game.white_id);
    db.prepare("UPDATE ratings SET rating = ?, deviation = ?, volatility = ?, games = games + 1 WHERE user_id = ? AND pool = 'blitz'")
      .run(nextBlack.rating, nextBlack.deviation, nextBlack.volatility, game.black_id);
  }
  return games.length;
}
