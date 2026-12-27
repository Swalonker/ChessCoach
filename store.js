// Where the archive lives.
//
// On claude.ai the archive is saved to the viewer's own private area of the
// artifact's database, so it follows them across devices. Where that is not
// available, it is kept in this browser (IndexedDB), and failing that in memory.
//
// Shape: one record per game, holding its summary, its PGN and the player's
// mistakes (each with its review box and due date), plus one stats record.

const EMPTY_STATS = { attempts: 0, correct: 0, player: "" };
const PAGE = 500;

function withTimeout(promise, ms, label) {
  return Promise.race([
    promise,
    new Promise((_, reject) => setTimeout(() => reject(new Error(label + " timed out")), ms)),
  ]);
}

// ---------------------------------------------------------------- cloud
async function cloudStore() {
  if (!window.claude || typeof window.claude.use !== "function") return null;
  const [db, user] = await Promise.all([window.claude.use("db"), window.claude.use("user")]);
  if (!db || !user) return null;
  const uid = await user.id();
  if (!uid) return null;

  const games = db.doc(`data/users/${uid}/coach`).collection("games");
  const statsDoc = db.doc(`data/users/${uid}/stats`);

  return {
    kind: "cloud",
    async load() {
      const all = [];
      let query = games.orderBy("key").limit(PAGE);
      for (;;) {
        const snap = await query.get();
        for (const doc of snap.docs) all.push(structuredClone(doc.data()));
        if (snap.size < PAGE) break;
        query = games.where("key", ">", all[all.length - 1].key).orderBy("key").limit(PAGE);
      }
      const stats = await statsDoc.get();
      return { games: all, stats: Object.assign({}, EMPTY_STATS, stats.exists ? stats.data() : {}) };
    },
    saveGame: (game) => games.doc(game.id).set(game),
    saveStats: (stats) => statsDoc.set(stats),
  };
}

// ---------------------------------------------------------------- local
function request(req) {
  return new Promise((resolve, reject) => {
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => reject(req.error);
  });
}

async function localStore() {
  const open = indexedDB.open("chess-coach", 1);
  open.onupgradeneeded = () => {
    open.result.createObjectStore("games", { keyPath: "id" });
    open.result.createObjectStore("meta");
  };
  const idb = await request(open);
  const tx = (name, mode) => idb.transaction(name, mode).objectStore(name);
  return {
    kind: "local",
    async load() {
      const all = await request(tx("games", "readonly").getAll());
      const stats = await request(tx("meta", "readonly").get("stats"));
      return { games: all, stats: Object.assign({}, EMPTY_STATS, stats || {}) };
    },
    saveGame: (game) => request(tx("games", "readwrite").put(game)),
    saveStats: (stats) => request(tx("meta", "readwrite").put(stats, "stats")),
    // What Stockfish saw in a game (core.packLooks), so that its review opens at once. It stays on this device.
    looks: (id) => request(tx("meta", "readonly").get(`looks.${id}`)),
    saveLooks: (id, text) => request(tx("meta", "readwrite").put(text, `looks.${id}`)),
    looksIds: async () => (await request(tx("meta", "readonly").getAllKeys(IDBKeyRange.bound("looks.", "looks.\uffff")))).map((key) => String(key).slice(6)),
    // Empties this browser's archive, for when a different account logs in here.
    clear: () => Promise.all([request(tx("games", "readwrite").clear()), request(tx("meta", "readwrite").clear())]),
  };
}

function memoryStore() {
  return {
    kind: "memory",
    async load() { return { games: [], stats: Object.assign({}, EMPTY_STATS) }; },
    async saveGame() {},
    async saveStats() {},
  };
}

/**
 * Open the best available store and read the archive.
 * Returns {store, games, stats}. Never rejects.
 */
export async function openArchive() {
  const attempts = [
    () => withTimeout(cloudStore(), 12000, "Account storage"),
    () => withTimeout(localStore(), 5000, "Browser storage"),
  ];
  for (const attempt of attempts) {
    try {
      const store = await attempt();
      if (!store) continue;
      const data = await withTimeout(store.load(), 20000, "Loading the archive");
      return { store, games: data.games, stats: data.stats };
    } catch (err) {
      console.warn("Chess Coach storage:", err && err.message ? err.message : err);
    }
  }
  const store = memoryStore();
  return { store, ...(await store.load()) };
}
