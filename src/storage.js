const KEY = "zugwerk-v1";

export function loadStore() {
  try {
    return JSON.parse(localStorage.getItem(KEY)) || {};
  } catch {
    return {};
  }
}

export function saveStore(patch) {
  const next = { ...loadStore(), ...patch };
  localStorage.setItem(KEY, JSON.stringify(next));
  return next;
}

export function saveGame(record) {
  const store = loadStore();
  const games = [record, ...(store.games || [])].slice(0, 40);
  saveStore({ games });
  return games;
}

export function loadActiveGame() {
  return loadStore().activeGame || null;
}

export function saveActiveGame(record) {
  saveStore({ activeGame: record });
}

export function clearActiveGame() {
  saveStore({ activeGame: null });
}
