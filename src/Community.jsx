import { useEffect, useState } from "react";

async function api(path, { method = "GET", token, body } = {}) {
  const response = await fetch(path, {
    method,
    headers: {
      "content-type": "application/json",
      ...(token ? { authorization: `Bearer ${token}` } : {}),
    },
    body: body ? JSON.stringify(body) : undefined,
  });
  const data = await response.json();
  if (!response.ok) throw new Error(data.error || "Fehler");
  return data;
}

export function Community({ onNav, childProfile = false }) {
  const [token, setToken] = useState(() => localStorage.getItem("zugwerk-token") || "");
  const [name, setName] = useState("");
  const [text, setText] = useState("");
  const [friends, setFriends] = useState([]);
  const [messages, setMessages] = useState([]);
  const [clubs, setClubs] = useState([]);
  const [posts, setPosts] = useState([]);
  const [notice, setNotice] = useState(token ? "" : "Bitte zuerst unter Online anmelden.");

  async function refresh() {
    const clubData = await api("/api/clubs");
    const forumData = await api("/api/forum");
    setClubs(clubData.clubs || []);
    setPosts(forumData.posts || []);
    if (!token) return;
    const friendData = await api("/api/friends", { token });
    setFriends(friendData.friends || []);
  }

  useEffect(() => {
    const sync = () => setToken(localStorage.getItem("zugwerk-token") || "");
    sync();
    window.addEventListener("focus", sync);
    return () => window.removeEventListener("focus", sync);
  }, []);

  useEffect(() => {
    if (childProfile) return;
    refresh().catch((error) => setNotice(error.message));
  }, [childProfile, token]);

  if (childProfile) {
    return (
      <section className="stack">
        <h1>Community</h1>
        <p>Dieses Familienprofil ist ein Kinderprofil. Chat, Forum und Clubs bleiben gesperrt.</p>
        <button onClick={() => onNav("home")}>Start</button>
      </section>
    );
  }

  async function run(action) {
    try {
      await action();
      setNotice("");
      await refresh();
    } catch (error) {
      setNotice(error.message);
    }
  }

  return (
    <section className="stack">
      <h1>Community</h1>
      {notice && <p className="banner">{notice}</p>}
      <div className="card stack">
        <label>Name für Freund, Club oder Beitrag<input aria-label="Name" placeholder="Name" value={name} onChange={(event) => setName(event.target.value)} /></label>
        <div className="row">
          <button onClick={() => run(() => api("/api/friends", { method: "POST", token, body: { name } }))}>Freund hinzufügen</button>
          <button onClick={() => run(() => api("/api/block", { method: "POST", token, body: { name } }))}>Blockieren</button>
          <button onClick={() => run(() => api("/api/report", { method: "POST", token, body: { name, reason: text || "Gemeldet" } }))}>Melden</button>
        </div>
        {friends.map((friend) => <p key={friend.name}>{friend.name}</p>)}
      </div>
      <div className="card stack">
        <label>Nachricht oder Beitrag<input aria-label="Nachricht" placeholder="Nachricht" value={text} onChange={(event) => setText(event.target.value)} /></label>
        <button onClick={() => run(async () => {
          await api("/api/chat", { method: "POST", token, body: { name, body: text } });
          const data = await api(`/api/chat?with=${encodeURIComponent(name)}`, { token });
          setMessages(data.messages || []);
        })}>Senden</button>
        <button onClick={() => run(async () => {
          const data = await api(`/api/chat?with=${encodeURIComponent(name)}`, { token });
          setMessages(data.messages || []);
        })}>Chat laden</button>
        {messages.map((message) => <p key={message.at + message.body}>{message.sender}: {message.body}</p>)}
      </div>
      <div className="card stack">
        <button onClick={() => run(() => api("/api/clubs", { method: "POST", token, body: { name: name || "Club" } }))}>Club gründen</button>
        {clubs.map((club) => (
          <button key={club.id} onClick={() => run(() => api("/api/clubs/join", { method: "POST", token, body: { id: club.id } }))}>{club.name}</button>
        ))}
      </div>
      <div className="card stack">
        <button onClick={() => run(() => api("/api/forum", { method: "POST", token, body: { title: name || "Beitrag", body: text || "Hallo" } }))}>Im Forum schreiben</button>
        {posts.map((post) => <p key={post.title + post.author}>{post.author}: {post.title} — {post.body}</p>)}
      </div>
      <button onClick={() => onNav("home")}>Start</button>
    </section>
  );
}
