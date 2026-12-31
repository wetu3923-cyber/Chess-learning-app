export function serverBase() {
  return (localStorage.getItem("zugwerk-server") || "").replace(/\/$/, "");
}

export function installNetwork() {
  const original = window.fetch.bind(window);
  window.fetch = (input, init) => {
    const url = typeof input === "string" ? input : input?.url;
    const base = serverBase();
    if (base && typeof url === "string" && (url.startsWith("/api") || url.startsWith("/ws"))) {
      const next = `${base}${url}`;
      if (typeof input === "string") return original(next, init);
      return original(new Request(next, input), init);
    }
    return original(input, init);
  };
}

export function socketUrl(token, gameId) {
  const base = serverBase();
  if (base) {
    const url = new URL(base);
    const protocol = url.protocol === "https:" ? "wss:" : "ws:";
    return `${protocol}//${url.host}/ws?token=${encodeURIComponent(token)}&game=${encodeURIComponent(gameId)}`;
  }
  const protocol = location.protocol === "https:" ? "wss" : "ws";
  return `${protocol}://${location.host}/ws?token=${encodeURIComponent(token)}&game=${encodeURIComponent(gameId)}`;
}
