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

const PACK_MAP = new Map(PACK_DEFINITIONS.map((pack) => [pack.slug, pack]));

const WORD_FILES = {
  pl: path.join(__dirname, "words.pl.json"),
  en: path.join(__dirname, "words.en.json")
};

function loadWordsCatalog() {
  const catalog = {};
  for (const [lang, filePath] of Object.entries(WORD_FILES)) {
    const raw = fs.readFileSync(filePath, "utf8");
    catalog[lang] = JSON.parse(raw);
  }
  return catalog;
}

function ensureRolePresetColumn(db) {
  const columns = db.prepare("PRAGMA table_info(match_history)").all();
  if (!columns.some((col) => col.name === "role_preset")) {
    db.exec("ALTER TABLE match_history ADD COLUMN role_preset TEXT NOT NULL DEFAULT 'classic'");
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
  const wordsCatalog = loadWordsCatalog();
  if (dbPath !== ":memory:") {
    fs.mkdirSync(path.dirname(dbPath), { recursive: true });
  }
  const db = new DatabaseSync(dbPath);
  db.exec(`
    PRAGMA journal_mode = WAL;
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

  ensureRolePresetColumn(db);

  function getCatalogCandidates(packSlugs, safeLang) {
    const langPacks = wordsCatalog[safeLang] || {};
    const targetSlugs = packSlugs.length > 0 ? packSlugs : PACK_DEFINITIONS.map((pack) => pack.slug);
    const candidates = [];
    for (const slug of targetSlugs) {
      const pack = PACK_MAP.get(slug);
      const pairs = Array.isArray(langPacks[slug]) ? langPacks[slug] : [];
      if (!pack) {
        continue;
      }
      for (const [word, decoy] of pairs) {
        candidates.push({
          word,
          decoy,
          categorySlug: pack.slug,
          categoryNamePl: pack.namePl,
          categoryNameEn: pack.nameEn
        });
      }
    }
    return candidates;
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
    getPacks(lang = "pl") {
      const safeLang = lang === "en" ? "en" : "pl";
      const langPacks = wordsCatalog[safeLang] || {};
      return PACK_DEFINITIONS.map((pack) => ({
        slug: pack.slug,
        emoji: pack.emoji || "",
        name: safeLang === "en" ? pack.nameEn : pack.namePl,
        namePl: pack.namePl,
        nameEn: pack.nameEn,
        count: Array.isArray(langPacks[pack.slug]) ? langPacks[pack.slug].length : 0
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
        candidates.push(...getCatalogCandidates([], safeLang));
      } else if (dbSlugs.length > 0) {
        candidates.push(...getCatalogCandidates(dbSlugs, safeLang));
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
          `SELECT category AS slug, COUNT(*) AS count
           FROM match_history
           GROUP BY category
           ORDER BY count DESC
           LIMIT 5`
        )
        .all();

      const topCategories = catRows.map((row) => {
        const pack = PACK_MAP.get(row.slug);
        return {
          slug: row.slug,
          emoji: pack ? pack.emoji : "🎲",
          namePl: pack ? pack.namePl : row.slug,
          nameEn: pack ? pack.nameEn : row.slug,
          count: Number(row.count || 0)
        };
      });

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
