import { mkdirSync } from "node:fs";
import { dirname } from "node:path";
import { DatabaseSync } from "node:sqlite";

export const DEFAULT_POOL = "blitz";
export const DEFAULT_GROUP_SIZE = 8;
export const DEFAULT_PROMOTE = 2;
export const DEFAULT_RELEGATE = 2;

function clonePlayer(player) {
  return {
    ...player,
    opponents: [...(player.opponents || [])],
    colors: [...(player.colors || [])],
  };
}

function played(a, b) {
  return (a.opponents || []).includes(b.id) || (b.opponents || []).includes(a.id);
}

function byRatingThenName(a, b) {
  if ((b.rating || 0) !== (a.rating || 0)) return (b.rating || 0) - (a.rating || 0);
  if ((b.games || 0) !== (a.games || 0)) return (b.games || 0) - (a.games || 0);
  const name = String(a.name || a.id).localeCompare(String(b.name || b.id), "de");
  if (name !== 0) return name;
  return String(a.id).localeCompare(String(b.id), "de");
}

function byScoreThenRating(a, b) {
  if ((b.score || 0) !== (a.score || 0)) return (b.score || 0) - (a.score || 0);
  return byRatingThenName(a, b);
}

function byLeagueStanding(a, b) {
  if ((b.points || 0) !== (a.points || 0)) return (b.points || 0) - (a.points || 0);
  if ((b.wins || 0) !== (a.wins || 0)) return (b.wins || 0) - (a.wins || 0);
  return byRatingThenName(a, b);
}

function whitesCount(player) {
  return (player.colors || []).filter((color) => color === "w").length;
}

function blacksCount(player) {
  return (player.colors || []).filter((color) => color === "b").length;
}

function colorDue(player) {
  const whites = whitesCount(player);
  const blacks = blacksCount(player);
  if (whites < blacks) return "w";
  if (blacks < whites) return "b";
  const last = (player.colors || [])[(player.colors || []).length - 1];
  if (last === "w") return "b";
  if (last === "b") return "w";
  return null;
}

export function assignColors(a, b) {
  const aDue = colorDue(a);
  const bDue = colorDue(b);
  if (aDue === "w" && bDue !== "w") return { white: a, black: b };
  if (bDue === "w" && aDue !== "w") return { white: b, black: a };
  if (aDue === "b" && bDue !== "b") return { white: b, black: a };
  if (bDue === "b" && aDue !== "b") return { white: a, black: b };
  if ((a.rating || 0) > (b.rating || 0)) return { white: a, black: b };
  if ((b.rating || 0) > (a.rating || 0)) return { white: b, black: a };
  return String(a.id).localeCompare(String(b.id), "de") <= 0
    ? { white: a, black: b }
    : { white: b, black: a };
}

function pairingFrom(a, b) {
  const colors = assignColors(a, b);
  return {
    white: colors.white.id,
    black: colors.black.id,
    whiteName: colors.white.name || colors.white.id,
    blackName: colors.black.name || colors.black.id,
  };
}

function isIdle(player) {
  if (player.available === false) return false;
  if (player.status === "playing" || player.status === "active") return false;
  return true;
}

export function rankPlayers(entries) {
  return [...entries]
    .map((entry) => ({ ...entry }))
    .sort(byRatingThenName)
    .map((entry, index) => ({ ...entry, rank: index + 1 }));
}

export function leagueTable(members) {
  return [...members]
    .map((member) => ({ ...member }))
    .sort(byLeagueStanding)
    .map((member, index) => ({ ...member, place: index + 1 }));
}

export function splitIntoGroups(players, groupSize = DEFAULT_GROUP_SIZE) {
  const size = Math.max(1, groupSize);
  const ranked = rankPlayers(players);
  const groups = [];
  for (let i = 0; i < ranked.length; i += size) {
    groups.push({
      index: groups.length,
      members: ranked.slice(i, i + size),
    });
  }
  return groups;
}

function movementCounts(tableLength, promoteCount, relegateCount, isTop, isBottom) {
  let promote = isTop ? 0 : Math.min(promoteCount, tableLength);
  let relegate = isBottom ? 0 : Math.min(relegateCount, tableLength);
  if (promote + relegate > tableLength) {
    relegate = Math.max(0, tableLength - promote);
  }
  if (promote + relegate > tableLength) {
    promote = Math.max(0, tableLength - relegate);
  }
  return { promote, relegate };
}

export function applyWeeklyLeague(groups, options = {}) {
  const promoteCount = options.promoteCount ?? DEFAULT_PROMOTE;
  const relegateCount = options.relegateCount ?? DEFAULT_RELEGATE;
  const groupSize = options.groupSize ?? DEFAULT_GROUP_SIZE;
  if (!groups.length) {
    return { groups: [], movements: [], tables: [] };
  }

  const tiers = [...new Set(groups.map((group) => group.tier ?? 1))].sort((a, b) => a - b);
  const topTier = tiers[0];
  const bottomTier = tiers[tiers.length - 1];
  const tables = [];
  const movements = [];
  const nextById = new Map();

  for (const group of groups) {
    const tier = group.tier ?? 1;
    const table = leagueTable(group.members || []);
    tables.push({
      id: group.id,
      name: group.name,
      tier,
      members: table,
    });
    const { promote, relegate } = movementCounts(
      table.length,
      promoteCount,
      relegateCount,
      tier === topTier,
      tier === bottomTier,
    );
    table.forEach((member, index) => {
      let nextTier = tier;
      let reason = "stay";
      if (index < promote) {
        nextTier = tier - 1;
        reason = "promote";
      } else if (index >= table.length - relegate) {
        nextTier = tier + 1;
        reason = "relegate";
      }
      const moved = {
        ...member,
        tier: nextTier,
        points: 0,
        wins: 0,
        draws: 0,
        losses: 0,
      };
      nextById.set(member.id, moved);
      movements.push({
        id: member.id,
        name: member.name,
        fromTier: tier,
        toTier: nextTier,
        fromGroup: group.id,
        place: member.place,
        reason,
      });
    });
  }

  const nextTiers = [...new Set([...nextById.values()].map((player) => player.tier))].sort((a, b) => a - b);
  const nextGroups = [];
  for (const tier of nextTiers) {
    const members = [...nextById.values()].filter((player) => player.tier === tier);
    const split = splitIntoGroups(members, groupSize);
    split.forEach((chunk, index) => {
      nextGroups.push({
        id: `t${tier}-g${index + 1}`,
        name: `Stufe ${tier} Gruppe ${index + 1}`,
        tier,
        members: chunk.members.map((member) => ({
          ...member,
          points: 0,
          wins: 0,
          draws: 0,
          losses: 0,
        })),
      });
    });
  }

  return { groups: nextGroups, movements, tables };
}

function pairIdle(players) {
  const idle = players.filter(isIdle).map(clonePlayer).sort(byScoreThenRating);
  const pairings = [];
  const used = new Set();
  let bye = null;

  if (idle.length % 2 === 1) {
    for (let i = idle.length - 1; i >= 0; i -= 1) {
      if (!idle[i].hadBye) {
        bye = idle[i];
        break;
      }
    }
    if (!bye) bye = idle[idle.length - 1];
    used.add(bye.id);
  }

  for (let i = 0; i < idle.length; i += 1) {
    const player = idle[i];
    if (used.has(player.id)) continue;
    let opponent = null;
    let fallback = null;
    for (let j = i + 1; j < idle.length; j += 1) {
      const candidate = idle[j];
      if (used.has(candidate.id)) continue;
      if (!fallback) fallback = candidate;
      if (!played(player, candidate)) {
        opponent = candidate;
        break;
      }
    }
    const chosen = opponent || fallback;
    if (!chosen) {
      bye = player;
      used.add(player.id);
      continue;
    }
    used.add(player.id);
    used.add(chosen.id);
    pairings.push(pairingFrom(player, chosen));
  }

  return {
    pairings,
    bye: bye ? bye.id : null,
    waiting: players.filter((player) => !isIdle(player)).map((player) => player.id),
  };
}

export function pairArena(players) {
  return pairIdle(players);
}

function dutchPairs(group) {
  const half = Math.floor(group.length / 2);
  const pairs = [];
  for (let i = 0; i < half; i += 1) {
    pairs.push([group[i], group[i + half]]);
  }
  return pairs;
}

function pairCost(a, b, dutchPreferred) {
  let cost = Math.abs((a.score || 0) - (b.score || 0)) * 100;
  cost += Math.abs((a.rating || 0) - (b.rating || 0)) / 100;
  if (played(a, b)) cost += 1000;
  if (!dutchPreferred) cost += 1;
  return cost;
}

function perfectMatching(group, allowRematch) {
  const n = group.length;
  if (n % 2 === 1) return null;
  const dutch = new Set(dutchPairs(group).map(([a, b]) => [a.id, b.id].sort().join("-")));
  let best = null;
  let bestCost = Infinity;
  const used = new Array(n).fill(false);
  const current = [];

  function search(cost) {
    if (cost >= bestCost) return;
    const i = used.findIndex((flag) => !flag);
    if (i === -1) {
      bestCost = cost;
      best = current.map((pair) => pair);
      return;
    }
    used[i] = true;
    for (let j = i + 1; j < n; j += 1) {
      if (used[j]) continue;
      if (!allowRematch && played(group[i], group[j])) continue;
      const key = [group[i].id, group[j].id].sort().join("-");
      used[j] = true;
      current.push([group[i], group[j]]);
      search(cost + pairCost(group[i], group[j], dutch.has(key)));
      current.pop();
      used[j] = false;
    }
    used[i] = false;
  }

  search(0);
  return best;
}

function pairSwissField(list) {
  const ordered = [...list].sort(byScoreThenRating);
  const firstRound = ordered.every((player) => (player.score || 0) === 0 && (player.opponents || []).length === 0);
  if (firstRound && ordered.length % 2 === 0) {
    return dutchPairs(ordered);
  }

  let matching = perfectMatching(ordered, false);
  if (!matching) matching = perfectMatching(ordered, true);
  return matching || [];
}

export function pairSwiss(players) {
  const list = players.map(clonePlayer).sort(byScoreThenRating);
  let byePlayer = null;
  if (list.length % 2 === 1) {
    for (let i = list.length - 1; i >= 0; i -= 1) {
      if (!list[i].hadBye) {
        byePlayer = list[i];
        list.splice(i, 1);
        break;
      }
    }
    if (!byePlayer) byePlayer = list.pop();
  }

  const pairs = pairSwissField(list);
  return {
    pairings: pairs.map(([a, b]) => pairingFrom(a, b)),
    bye: byePlayer ? byePlayer.id : null,
  };
}

function nextPowerOfTwo(n) {
  let size = 1;
  while (size < n) size *= 2;
  return size;
}

function bracketOrder(size) {
  let slots = [1, 2];
  while (slots.length < size) {
    const next = [];
    const span = slots.length * 2;
    for (const seed of slots) {
      next.push(seed);
      next.push(span + 1 - seed);
    }
    slots = next;
  }
  return slots;
}

export function pairKnockout(players, previousMatches = null) {
  if (previousMatches && previousMatches.length) {
    return pairKnockoutNext(previousMatches);
  }
  const seeded = rankPlayers(players);
  const size = nextPowerOfTwo(Math.max(2, seeded.length));
  const order = bracketOrder(size);
  const bySeed = new Map(seeded.map((player, index) => [index + 1, player]));
  const matches = [];
  for (let i = 0; i < order.length; i += 2) {
    const home = bySeed.get(order[i]) || null;
    const away = bySeed.get(order[i + 1]) || null;
    const bye = !home || !away;
    const winner = bye ? (home || away) : null;
    matches.push({
      round: 1,
      slot: matches.length,
      seedWhite: order[i],
      seedBlack: order[i + 1],
      white: home ? home.id : null,
      black: away ? away.id : null,
      whiteName: home ? home.name || home.id : null,
      blackName: away ? away.name || away.id : null,
      bye,
      winner: winner ? winner.id : null,
    });
  }
  return {
    size,
    round: 1,
    matches,
    byes: matches.filter((match) => match.bye).map((match) => match.winner),
  };
}

export function pairKnockoutNext(previousMatches) {
  const winners = previousMatches.map((match) => match.winner).filter(Boolean);
  if (winners.length !== previousMatches.length) {
    throw new Error("Jede Paarung der Vorrunde braucht einen Sieger.");
  }
  if (winners.length === 1) {
    return {
      size: 1,
      round: (previousMatches[0].round || 1) + 1,
      matches: [],
      champion: winners[0],
      byes: [],
    };
  }
  const round = (previousMatches[0].round || 1) + 1;
  const matches = [];
  for (let i = 0; i < previousMatches.length; i += 2) {
    const home = previousMatches[i];
    const away = previousMatches[i + 1];
    matches.push({
      round,
      slot: matches.length,
      white: home.winner,
      black: away ? away.winner : null,
      whiteName: home.winnerName || home.winner,
      blackName: away ? away.winnerName || away.winner : null,
      bye: !away,
      winner: away ? null : home.winner,
    });
  }
  return {
    size: previousMatches.length,
    round,
    matches,
    byes: matches.filter((match) => match.bye).map((match) => match.winner),
  };
}

export function openCompeteDb(path = ":memory:") {
  if (path !== ":memory:") mkdirSync(dirname(path), { recursive: true });
  const db = new DatabaseSync(path);
  db.exec(`
    CREATE TABLE IF NOT EXISTS compete_ratings (
      user_id TEXT NOT NULL,
      name TEXT NOT NULL,
      pool TEXT NOT NULL,
      rating REAL NOT NULL,
      games INTEGER NOT NULL,
      PRIMARY KEY (user_id, pool)
    );
    CREATE TABLE IF NOT EXISTS league_groups (
      id TEXT PRIMARY KEY,
      name TEXT NOT NULL,
      tier INTEGER NOT NULL,
      week TEXT NOT NULL
    );
    CREATE TABLE IF NOT EXISTS league_members (
      user_id TEXT NOT NULL,
      group_id TEXT NOT NULL,
      name TEXT NOT NULL,
      rating REAL NOT NULL,
      points REAL NOT NULL,
      wins INTEGER NOT NULL,
      draws INTEGER NOT NULL,
      losses INTEGER NOT NULL,
      PRIMARY KEY (user_id, group_id)
    );
    CREATE TABLE IF NOT EXISTS tournaments (
      id TEXT PRIMARY KEY,
      name TEXT NOT NULL,
      kind TEXT NOT NULL,
      status TEXT NOT NULL,
      round INTEGER NOT NULL,
      pool TEXT NOT NULL
    );
  `);
  return db;
}

export function rankingFromCompeteDb(db, pool = DEFAULT_POOL) {
  const rows = db.prepare(
    "SELECT user_id AS id, name, rating, games FROM compete_ratings WHERE pool = ?",
  ).all(pool);
  return rankPlayers(rows);
}

export function rankingFromExistingDb(db, pool = DEFAULT_POOL) {
  const rows = db.prepare(`
    SELECT u.id AS id, u.name AS name, r.rating AS rating, r.games AS games
    FROM ratings r
    JOIN users u ON u.id = r.user_id
    WHERE r.pool = ? AND u.deleted_at IS NULL
  `).all(pool);
  return rankPlayers(rows);
}

export function listTournaments(db) {
  return db.prepare(
    "SELECT id, name, kind, status, round, pool FROM tournaments ORDER BY name",
  ).all();
}

export function leagueGroupsFromDb(db) {
  const groups = db.prepare("SELECT id, name, tier, week FROM league_groups ORDER BY tier, name").all();
  return groups.map((group) => ({
    ...group,
    members: db.prepare(
      "SELECT user_id AS id, name, rating, points, wins, draws, losses FROM league_members WHERE group_id = ?",
    ).all(group.id),
  }));
}
