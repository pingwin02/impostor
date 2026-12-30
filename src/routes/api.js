const fs = require("node:fs");
const path = require("node:path");
const crypto = require("node:crypto");
const express = require("express");
const { APP_VERSION, TIMING, ROLES } = require("../config/constants");
const { assignRoles, detectRolePreset, getSecretCardView, pickOne } = require("../game/roles");
const { sanitizeName } = require("../game/roomManager");
const { allCustomWordsHaveDecoys } = require("../db/database");

const CHANGELOG_EN_PATH = path.join(__dirname, "..", "..", "CHANGELOG.md");
const CHANGELOG_PL_PATH = path.join(__dirname, "..", "..", "CHANGELOG.pl.md");

function createApiRouter(db, roomManager) {
  const router = express.Router();

  router.get("/health", (req, res) => {
    res.json({
      ok: true,
      version: APP_VERSION,
      activeRooms: roomManager.getRoomCount()
    });
  });

  router.get("/packs", (req, res) => {
    const lang = req.query.lang === "en" ? "en" : "pl";
    res.json({
      version: APP_VERSION,
      packs: db.getPacks(lang),
      stats: db.getStats()
    });
  });

  router.get("/stats", (req, res) => {
    res.json({
      ok: true,
      stats: db.getStats()
    });
  });

  router.get("/changelog", (req, res) => {
    const lang = req.query.lang === "pl" ? "pl" : "en";
    const filePath = lang === "pl" && fs.existsSync(CHANGELOG_PL_PATH) ? CHANGELOG_PL_PATH : CHANGELOG_EN_PATH;
    try {
      const markdown = fs.readFileSync(filePath, "utf8");
      res.json({ ok: true, markdown });
    } catch {
      res.status(404).json({ ok: false, error: "changelog_not_found" });
    }
  });

  router.post("/local/deal", (req, res) => {
    const body = req.body || {};
    const rawPlayers = Array.isArray(body.players) ? body.players : [];
    const players = rawPlayers
      .map((name) => sanitizeName(name))
      .filter(Boolean)
      .slice(0, TIMING.MAX_PLAYERS)
      .map((name) => ({ id: crypto.randomUUID(), name }));

    if (players.length < TIMING.MIN_PLAYERS) {
      return res.status(400).json({ error: "not_enough_players" });
    }

    const settings = body.settings || {};
    const safeSettings = {
      ...settings,
      enabledRoles: { ...(settings.enabledRoles || {}) }
    };
    const cats = Array.isArray(safeSettings.categories) ? safeSettings.categories : [];
    if (cats.includes("custom") && !allCustomWordsHaveDecoys(safeSettings.customWords)) {
      safeSettings.enabledRoles.paranoid = false;
    }
    const excludeWords = Array.isArray(body.usedWords) ? body.usedWords.slice(-60) : [];
    const wordEntry = db.pickWordFromSelection({
      categories: safeSettings.categories,
      customWords: safeSettings.customWords,
      language: safeSettings.language,
      excludeWords
    });
    if (!wordEntry) {
      return res.status(400).json({ error: "custom_words_empty" });
    }
    const assignments = assignRoles(players, safeSettings, wordEntry);
    const starter = pickOne(players);
    const hasParanoid = Array.from(assignments.values()).some((a) => a.role === ROLES.PARANOID);

    const dealtPlayers = players.map((player) => {
      const info = assignments.get(player.id);
      return {
        id: player.id,
        name: player.name,
        secretCard: getSecretCardView(info, wordEntry),
        reveal: {
          role: info.role,
          faction: info.faction,
          roleData: info.roleData
        }
      };
    });

    return res.json({
      wordEntry: {
        word: wordEntry.word,
        decoy: hasParanoid ? wordEntry.decoy : null,
        categorySlug: wordEntry.categorySlug,
        categoryNamePl: wordEntry.categoryNamePl,
        categoryNameEn: wordEntry.categoryNameEn
      },
      starterPlayerId: starter.id,
      players: dealtPlayers
    });
  });

  router.post("/local/finish", (req, res) => {
    const body = req.body || {};
    db.recordMatch({
      roomCode: "LOCAL",
      mode: "local",
      language: body.language === "en" ? "en" : "pl",
      category: String(body.category || "all"),
      secretWord: String(body.secretWord || ""),
      winnerFaction: String(body.winnerFaction || "unknown"),
      winReason: String(body.winReason || "local_ended"),
      durationSeconds: Number(body.durationSeconds) || 0,
      roundsPlayed: Number(body.roundsPlayed) || 1,
      playerCount: Number(body.playerCount) || 0,
      rolePreset: detectRolePreset(body.enabledRoles)
    });
    res.json({ ok: true });
  });

  return router;
}

module.exports = { createApiRouter };
