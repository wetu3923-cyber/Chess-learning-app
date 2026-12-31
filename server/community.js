import { randomBytes } from "node:crypto";

const SCHEMA = `
CREATE TABLE IF NOT EXISTS friendships (
  user_id TEXT NOT NULL,
  friend_id TEXT NOT NULL,
  created_at TEXT NOT NULL,
  PRIMARY KEY (user_id, friend_id)
);
CREATE TABLE IF NOT EXISTS blocks (
  user_id TEXT NOT NULL,
  blocked_id TEXT NOT NULL,
  created_at TEXT NOT NULL,
  PRIMARY KEY (user_id, blocked_id)
);
CREATE TABLE IF NOT EXISTS reports (
  id TEXT PRIMARY KEY,
  reporter_id TEXT NOT NULL,
  target_id TEXT NOT NULL,
  reason TEXT NOT NULL,
  created_at TEXT NOT NULL
);
CREATE TABLE IF NOT EXISTS messages (
  id TEXT PRIMARY KEY,
  sender_id TEXT NOT NULL,
  recipient_id TEXT NOT NULL,
  body TEXT NOT NULL,
  created_at TEXT NOT NULL
);
CREATE TABLE IF NOT EXISTS clubs (
  id TEXT PRIMARY KEY,
  name TEXT NOT NULL,
  owner_id TEXT NOT NULL,
  created_at TEXT NOT NULL
);
CREATE TABLE IF NOT EXISTS club_members (
  club_id TEXT NOT NULL,
  user_id TEXT NOT NULL,
  PRIMARY KEY (club_id, user_id)
);
CREATE TABLE IF NOT EXISTS forum_posts (
  id TEXT PRIMARY KEY,
  author_id TEXT NOT NULL,
  title TEXT NOT NULL,
  body TEXT NOT NULL,
  created_at TEXT NOT NULL
);
`;

function id() {
  return randomBytes(8).toString("hex");
}

export function createCommunity(db) {
  db.exec(SCHEMA);

  function userByName(name) {
    const rows = db.prepare("SELECT id, name, role FROM users WHERE name = ? AND deleted_at IS NULL").all(name);
    if (rows.length > 1) {
      const error = new Error("Dieser Name ist nicht eindeutig.");
      error.status = 409;
      throw error;
    }
    return rows[0] || null;
  }

  function requireAdult(user) {
    if (user.role === "child") {
      const error = new Error("Kinderprofile nutzen keinen öffentlichen Chat und kein Forum.");
      error.status = 403;
      throw error;
    }
  }

  function blocked(a, b) {
    return Boolean(
      db.prepare("SELECT 1 FROM blocks WHERE (user_id = ? AND blocked_id = ?) OR (user_id = ? AND blocked_id = ?)").get(a, b, b, a),
    );
  }

  return {
    addFriend(user, name) {
      const friend = userByName(name);
      if (!friend || friend.id === user.id) throw Object.assign(new Error("Person nicht gefunden."), { status: 404 });
      if (blocked(user.id, friend.id)) throw Object.assign(new Error("Diese Person ist blockiert."), { status: 403 });
      const now = new Date().toISOString();
      db.prepare("INSERT OR IGNORE INTO friendships (user_id, friend_id, created_at) VALUES (?, ?, ?)").run(user.id, friend.id, now);
      db.prepare("INSERT OR IGNORE INTO friendships (user_id, friend_id, created_at) VALUES (?, ?, ?)").run(friend.id, user.id, now);
      return { ok: true };
    },
    listFriends(user) {
      return db.prepare(`SELECT users.name AS name FROM friendships JOIN users ON users.id = friendships.friend_id
        WHERE friendships.user_id = ? AND users.deleted_at IS NULL`).all(user.id);
    },
    sendMessage(user, name, body) {
      requireAdult(user);
      const friend = userByName(name);
      const text = String(body || "").trim();
      if (!friend || !text) throw Object.assign(new Error("Nachricht unvollständig."), { status: 400 });
      if (friend.role === "child") throw Object.assign(new Error("An Kinderprofile geht kein Chat."), { status: 403 });
      if (blocked(user.id, friend.id)) throw Object.assign(new Error("Diese Person ist blockiert."), { status: 403 });
      db.prepare("INSERT INTO messages (id, sender_id, recipient_id, body, created_at) VALUES (?, ?, ?, ?, ?)")
        .run(id(), user.id, friend.id, text.slice(0, 500), new Date().toISOString());
      return { ok: true };
    },
    listMessages(user, name) {
      requireAdult(user);
      const friend = userByName(name);
      if (!friend) throw Object.assign(new Error("Person nicht gefunden."), { status: 404 });
      return db.prepare(`SELECT messages.body AS body, users.name AS sender, messages.created_at AS at
        FROM messages JOIN users ON users.id = messages.sender_id
        WHERE (sender_id = ? AND recipient_id = ?) OR (sender_id = ? AND recipient_id = ?)
        ORDER BY messages.created_at`).all(user.id, friend.id, friend.id, user.id);
    },
    createClub(user, name) {
      requireAdult(user);
      const title = String(name || "").trim();
      if (title.length < 2) throw Object.assign(new Error("Clubname fehlt."), { status: 400 });
      const clubId = id();
      db.prepare("INSERT INTO clubs (id, name, owner_id, created_at) VALUES (?, ?, ?, ?)").run(clubId, title, user.id, new Date().toISOString());
      db.prepare("INSERT INTO club_members (club_id, user_id) VALUES (?, ?)").run(clubId, user.id);
      return { id: clubId, name: title };
    },
    listClubs() {
      return db.prepare("SELECT id, name FROM clubs ORDER BY name").all();
    },
    joinClub(user, clubId) {
      requireAdult(user);
      const club = db.prepare("SELECT id FROM clubs WHERE id = ?").get(clubId);
      if (!club) throw Object.assign(new Error("Club nicht gefunden."), { status: 404 });
      db.prepare("INSERT OR IGNORE INTO club_members (club_id, user_id) VALUES (?, ?)").run(clubId, user.id);
      return { ok: true };
    },
    postForum(user, title, body) {
      requireAdult(user);
      const head = String(title || "").trim();
      const text = String(body || "").trim();
      if (!head || !text) throw Object.assign(new Error("Beitrag unvollständig."), { status: 400 });
      db.prepare("INSERT INTO forum_posts (id, author_id, title, body, created_at) VALUES (?, ?, ?, ?, ?)")
        .run(id(), user.id, head.slice(0, 80), text.slice(0, 1000), new Date().toISOString());
      return { ok: true };
    },
    listForum() {
      return db.prepare(`SELECT forum_posts.title AS title, forum_posts.body AS body, users.name AS author
        FROM forum_posts JOIN users ON users.id = forum_posts.author_id
        ORDER BY forum_posts.created_at DESC LIMIT 50`).all();
    },
    block(user, name) {
      const target = userByName(name);
      if (!target) throw Object.assign(new Error("Person nicht gefunden."), { status: 404 });
      db.prepare("INSERT OR IGNORE INTO blocks (user_id, blocked_id, created_at) VALUES (?, ?, ?)").run(user.id, target.id, new Date().toISOString());
      db.prepare("DELETE FROM friendships WHERE (user_id = ? AND friend_id = ?) OR (user_id = ? AND friend_id = ?)").run(user.id, target.id, target.id, user.id);
      return { ok: true };
    },
    report(user, name, reason) {
      const target = userByName(name);
      const text = String(reason || "").trim();
      if (!target || !text) throw Object.assign(new Error("Meldung unvollständig."), { status: 400 });
      db.prepare("INSERT INTO reports (id, reporter_id, target_id, reason, created_at) VALUES (?, ?, ?, ?, ?)")
        .run(id(), user.id, target.id, text.slice(0, 300), new Date().toISOString());
      return { ok: true };
    },
  };
}
