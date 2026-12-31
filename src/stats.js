export function summarizeGames(games, now = Date.now()) {
  const openings = {};
  const reasons = {};
  const weekReasons = {};
  let finished = 0;
  let week = 0;
  let moveMs = 0;
  let moveCount = 0;
  const weekAgo = now - 7 * 24 * 60 * 60 * 1000;
  for (const game of games || []) {
    finished += 1;
    const reason = game.reason || "unbekannt";
    reasons[reason] = (reasons[reason] || 0) + 1;
    const at = Date.parse(game.at || "");
    if (Number.isFinite(at) && at >= weekAgo) {
      week += 1;
      weekReasons[reason] = (weekReasons[reason] || 0) + 1;
    }
    for (const spent of game.moveTimes || []) {
      moveMs += spent;
      moveCount += 1;
    }
    const match = String(game.pgn || "").match(/\b1\.\s*([^\s]+)/);
    const opening = match ? match[1] : "ohne Zug";
    openings[opening] = (openings[opening] || 0) + 1;
  }
  const topOpenings = Object.entries(openings)
    .sort((a, b) => b[1] - a[1])
    .slice(0, 5)
    .map(([name, count]) => ({ name, count }));
  return {
    finished,
    week,
    topOpenings,
    reasons,
    weekReasons,
    averageMoveMs: moveCount ? Math.round(moveMs / moveCount) : 0,
  };
}

export function timeAdvice(moveTimes, clockLeft, initial) {
  if (!initial || !moveTimes?.length) return "Ohne Uhr gibt es kein Zeitmuster.";
  const average = moveTimes.reduce((sum, value) => sum + value, 0) / moveTimes.length;
  if (average < 2500 && clockLeft < initial * 0.25) {
    return "Die Züge kamen sehr schnell und die Uhr wurde knapp. Nimm für die nächste Partie mehr Bedenkzeit.";
  }
  if (clockLeft > initial * 0.55) {
    return "Es blieb viel Zeit übrig. Eine kürzere Bedenkzeit passt zur nächsten Partie.";
  }
  return "Die Zeitverteilung war ausgewogen. Behalte diese Bedenkzeit.";
}

export function styleTwin(bots, botId) {
  const bot = bots.find((item) => item.id === botId);
  if (!bot) return bots[0];
  const twins = bots.filter((item) => item.style === bot.style && item.id !== bot.id);
  const pool = twins.length ? twins : bots.filter((item) => item.id !== bot.id);
  return pool.sort((left, right) => Math.abs(left.elo - bot.elo) - Math.abs(right.elo - bot.elo))[0] || bot;
}

export function planMatches(sentence, task) {
  const words = String(sentence || "").toLowerCase().split(/[^a-zäöüß0-9]+/).filter((word) => word.length > 3);
  const target = String(task || "").toLowerCase();
  if (words.length < 2) return false;
  return words.some((word) => target.includes(word));
}

export function errorPlan(review) {
  const moves = review?.moves || [];
  const byPly = new Map(moves.map((move) => [move.ply, move]));
  const weak = moves.filter((move) => move.classification && move.classification !== "gut");
  const source = weak.length ? weak : (review?.keyMoments || []);
  return source.slice(0, 3).map((moment, index) => {
    const full = byPly.get(moment.ply) || moment;
    const better = full.best?.san || moment.best?.san || "ein ruhigerer Zug";
    return {
      step: index + 1,
      text: `Übe die Stellung vor ${moment.san}. Der bessere Zug war ${better}.`,
      san: moment.san,
      fen: full.fen || moment.fen || "",
      best: better,
    };
  });
}
