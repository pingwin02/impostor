const fs = require("node:fs");
const path = require("node:path");
const { DatabaseSync } = require("node:sqlite");

const PACK_DEFINITIONS = [
  { slug: "holidays", emoji: "🎄", namePl: "Świąteczne", nameEn: "Holidays" },
  { slug: "wildlife", emoji: "🦁", namePl: "Dzikie życie", nameEn: "Wildlife" },
  { slug: "food", emoji: "🍕", namePl: "Jedzenie", nameEn: "Food" },
  { slug: "daily", emoji: "🏠", namePl: "Życie codzienne", nameEn: "Daily Life" },
  { slug: "health", emoji: "🫀", namePl: "Ciało i zdrowie", nameEn: "Body & Health" },
  { slug: "fashion", emoji: "👕", namePl: "Moda i ubrania", nameEn: "Fashion & Clothes" },
  { slug: "sport", emoji: "⚽", namePl: "Sport", nameEn: "Sports" },
  { slug: "tech", emoji: "💻", namePl: "Technologia", nameEn: "Technology" },
  { slug: "transport", emoji: "🚗", namePl: "Transport", nameEn: "Transport" }
];

function ensureEmojiColumn(db) {
  const columns = db.prepare("PRAGMA table_info(word_packs)").all();
  if (!columns.some((col) => col.name === "emoji")) {
    db.exec("ALTER TABLE word_packs ADD COLUMN emoji TEXT NOT NULL DEFAULT ''");
  }
}

function ensureRolePresetColumn(db) {
  const columns = db.prepare("PRAGMA table_info(match_history)").all();
  if (!columns.some((col) => col.name === "role_preset")) {
    db.exec("ALTER TABLE match_history ADD COLUMN role_preset TEXT NOT NULL DEFAULT 'classic'");
  }
}

function upsertPackDefinitions(db) {
  const activeSlugs = PACK_DEFINITIONS.map((pack) => pack.slug);
  const placeholders = activeSlugs.map(() => "?").join(", ");
  db.prepare(`DELETE FROM words WHERE pack_slug NOT IN (${placeholders})`).run(...activeSlugs);
  db.prepare(`DELETE FROM word_packs WHERE slug NOT IN (${placeholders})`).run(...activeSlugs);

  const stmt = db.prepare(
    "INSERT INTO word_packs (slug, emoji, name_pl, name_en) VALUES (?, ?, ?, ?) " +
      "ON CONFLICT(slug) DO UPDATE SET emoji = excluded.emoji, name_pl = excluded.name_pl, name_en = excluded.name_en"
  );
  for (const pack of PACK_DEFINITIONS) {
    stmt.run(pack.slug, pack.emoji, pack.namePl, pack.nameEn);
  }
}

function parseCustomEntries(customWords) {
  const list = Array.isArray(customWords) ? customWords : [];
  const entries = [];
  for (const raw of list) {
    const clean = String(raw || "").trim();
    if (!clean) {
      continue;
    }
    const parts = clean.split("|").map((p) => p.trim());
    const word = parts[0].slice(0, 60);
    const decoy = parts[1] ? parts[1].slice(0, 60) : null;
    if (word) {
      entries.push({ word, decoy });
    }
  }
  return entries;
}

function normalizeCategories(categories) {
  if (!Array.isArray(categories)) {
    return [];
  }
  return Array.from(new Set(categories.map((c) => String(c || "").trim()).filter(Boolean)));
}

function allCustomWordsHaveDecoys(customWords) {
  const entries = parseCustomEntries(customWords);
  return entries.length > 0 && entries.every((entry) => Boolean(entry.word && entry.decoy));
}

function createDatabase(dbPath) {
  if (dbPath !== ":memory:") {
    fs.mkdirSync(path.dirname(dbPath), { recursive: true });
  }
  const db = new DatabaseSync(dbPath);
  db.exec(`
    PRAGMA journal_mode = WAL;
    CREATE TABLE IF NOT EXISTS word_packs (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      slug TEXT UNIQUE NOT NULL,
      emoji TEXT NOT NULL DEFAULT '',
      name_pl TEXT NOT NULL,
      name_en TEXT NOT NULL
    );
    CREATE TABLE IF NOT EXISTS words (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      pack_slug TEXT NOT NULL,
      lang TEXT NOT NULL,
      word TEXT NOT NULL,
      decoy TEXT NOT NULL,
      UNIQUE(pack_slug, lang, word)
    );
    CREATE TABLE IF NOT EXISTS match_history (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      room_code TEXT NOT NULL,
      mode TEXT NOT NULL,
      language TEXT NOT NULL,
      category TEXT NOT NULL,
      secret_word TEXT NOT NULL,
      winner_faction TEXT NOT NULL,
      win_reason TEXT NOT NULL,
      duration_seconds INTEGER NOT NULL,
      rounds_played INTEGER NOT NULL,
      player_count INTEGER NOT NULL,
      role_preset TEXT NOT NULL DEFAULT 'classic',
      created_at TEXT NOT NULL
    );
  `);

  ensureEmojiColumn(db);
  ensureRolePresetColumn(db);
  upsertPackDefinitions(db);

  function getDbCandidates(packSlugs, safeLang) {
    if (packSlugs.length === 0) {
      return db
        .prepare(
          `SELECT w.word, w.decoy, w.pack_slug, wp.name_pl, wp.name_en
           FROM words w
           JOIN word_packs wp ON wp.slug = w.pack_slug
           WHERE w.lang = ?`
        )
        .all(safeLang)
        .map((row) => ({
          word: row.word,
          decoy: row.decoy,
          categorySlug: row.pack_slug,
          categoryNamePl: row.name_pl,
          categoryNameEn: row.name_en
        }));
    }
    const placeholders = packSlugs.map(() => "?").join(", ");
    return db
      .prepare(
        `SELECT w.word, w.decoy, w.pack_slug, wp.name_pl, wp.name_en
         FROM words w
         JOIN word_packs wp ON wp.slug = w.pack_slug
         WHERE w.pack_slug IN (${placeholders}) AND w.lang = ?`
      )
      .all(...packSlugs, safeLang)
      .map((row) => ({
        word: row.word,
        decoy: row.decoy,
        categorySlug: row.pack_slug,
        categoryNamePl: row.name_pl,
        categoryNameEn: row.name_en
      }));
  }

  function getCustomCandidates(customWords) {
    const entries = parseCustomEntries(customWords);
    return entries.map((entry) => {
      let decoy = entry.decoy;
      if (!decoy) {
        const others = entries.filter((other) => other.word.toLowerCase() !== entry.word.toLowerCase());
        decoy = others.length > 0 ? others[Math.floor(Math.random() * others.length)].word : "???";
      }
      return {
        word: entry.word,
        decoy,
        categorySlug: "custom",
        categoryNamePl: "Własne hasła",
        categoryNameEn: "Custom Words"
      };
    });
  }

  return {
    db,
    getWordCount(lang = null) {
      const row = lang
        ? db.prepare("SELECT COUNT(*) AS count FROM words WHERE lang = ?").get(lang)
        : db.prepare("SELECT COUNT(*) AS count FROM words").get();
      return Number(row ? row.count : 0);
    },
    getPacks(lang = "pl") {
      const safeLang = lang === "en" ? "en" : "pl";
      const rows = db
        .prepare(
          `SELECT wp.slug, wp.emoji, wp.name_pl, wp.name_en, COUNT(w.id) AS count
           FROM word_packs wp
           LEFT JOIN words w ON w.pack_slug = wp.slug AND w.lang = ?
           GROUP BY wp.slug
           ORDER BY wp.id ASC`
        )
        .all(safeLang);
      return rows.map((row) => ({
        slug: row.slug,
        emoji: row.emoji || "",
        name: safeLang === "en" ? row.name_en : row.name_pl,
        namePl: row.name_pl,
        nameEn: row.name_en,
        count: Number(row.count)
      }));
    },
    pickWordFromSelection({ categories, customWords, language = "pl", excludeWords = [] }) {
      const safeLang = language === "en" ? "en" : "pl";
      const normalized = normalizeCategories(categories);
      const includeCustom = normalized.includes("custom");
      const includeAllDb = normalized.length === 0 || normalized.includes("all");
      const dbSlugs = normalized.filter((slug) => slug !== "custom" && slug !== "all");

      const candidates = [];
      if (includeAllDb) {
        candidates.push(...getDbCandidates([], safeLang));
      } else if (dbSlugs.length > 0) {
        candidates.push(...getDbCandidates(dbSlugs, safeLang));
      }
      if (includeCustom) {
        candidates.push(...getCustomCandidates(customWords));
      }

      if (candidates.length === 0) {
        return null;
      }

      const excluded = new Set(excludeWords);
      const fresh = candidates.filter((entry) => !excluded.has(entry.word));
      const pool = fresh.length > 0 ? fresh : candidates;
      return pool[Math.floor(Math.random() * pool.length)];
    },
    insertWordsBatch(packSlug, lang, pairs) {
      const stmt = db.prepare("INSERT OR IGNORE INTO words (pack_slug, lang, word, decoy) VALUES (?, ?, ?, ?)");
      let inserted = 0;
      for (const [word, decoy] of pairs) {
        const res = stmt.run(packSlug, lang, word, decoy);
        inserted += Number(res.changes || 0);
      }
      return inserted;
    },
    recordMatch(summary) {
      const stmt = db.prepare(
        `INSERT INTO match_history (
          room_code, mode, language, category, secret_word,
          winner_faction, win_reason, duration_seconds,
          rounds_played, player_count, role_preset, created_at
        ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`
      );
      stmt.run(
        summary.roomCode || "LOCAL",
        summary.mode || "online",
        summary.language || "pl",
        summary.category || "all",
        summary.secretWord || "",
        summary.winnerFaction || "unknown",
        summary.winReason || "",
        Math.max(0, Math.round(summary.durationSeconds || 0)),
        summary.roundsPlayed || 1,
        summary.playerCount || 0,
        summary.rolePreset || "classic",
        new Date().toISOString()
      );
    },
    getStats() {
      const totals = db
        .prepare(
          `SELECT
            COUNT(*) AS total_matches,
            COALESCE(SUM(duration_seconds), 0) AS total_seconds,
            COALESCE(AVG(player_count), 0) AS avg_players,
            COALESCE(AVG(rounds_played), 0) AS avg_rounds
          FROM match_history`
        )
        .get();

      const modeRows = db.prepare("SELECT mode, COUNT(*) AS count FROM match_history GROUP BY mode").all();
      const modes = { online: 0, local: 0 };
      for (const row of modeRows) {
        if (row.mode === "online" || row.mode === "local") {
          modes[row.mode] = Number(row.count || 0);
        }
      }

      const factionRows = db
        .prepare("SELECT winner_faction, COUNT(*) AS count FROM match_history GROUP BY winner_faction")
        .all();
      const winsByFaction = { civilian: 0, impostor: 0, assassin: 0, timeMaster: 0 };
      for (const row of factionRows) {
        if (Object.prototype.hasOwnProperty.call(winsByFaction, row.winner_faction)) {
          winsByFaction[row.winner_faction] = Number(row.count || 0);
        }
      }

      const catRows = db
        .prepare(
          `SELECT
            m.category AS slug,
            COUNT(*) AS count,
            p.emoji AS emoji,
            p.name_pl AS name_pl,
            p.name_en AS name_en
          FROM match_history m
          LEFT JOIN word_packs p ON p.slug = m.category
          GROUP BY m.category
          ORDER BY count DESC
          LIMIT 5`
        )
        .all();

      const topCategories = catRows.map((row) => ({
        slug: row.slug,
        emoji: row.emoji || "🎲",
        namePl: row.name_pl || row.slug,
        nameEn: row.name_en || row.slug,
        count: Number(row.count || 0)
      }));

      const presetRows = db
        .prepare(
          `SELECT role_preset AS id, COUNT(*) AS count
           FROM match_history
           GROUP BY role_preset
           ORDER BY count DESC
           LIMIT 5`
        )
        .all();

      const topPresets = presetRows.map((row) => ({
        id: row.id || "classic",
        count: Number(row.count || 0)
      }));

      return {
        totalMatches: Number(totals ? totals.total_matches : 0),
        totalPlaySeconds: Number(totals ? totals.total_seconds : 0),
        averagePlayers: Math.round(Number(totals ? totals.avg_players : 0) * 10) / 10,
        averageRounds: Math.round(Number(totals ? totals.avg_rounds : 0) * 10) / 10,
        modes,
        winsByFaction,
        topCategories,
        topPresets
      };
    },
    close() {
      db.close();
    }
  };
}

module.exports = { createDatabase, PACK_DEFINITIONS, allCustomWordsHaveDecoys };
