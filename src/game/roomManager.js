const crypto = require("node:crypto");
const {
  PHASES,
  DEFAULT_SETTINGS,
  TIMING,
  BASIC_SPECIAL_CIVILIAN_ROLES,
  SPECIAL_IMPOSTOR_ROLES
} = require("../config/constants");
const { allCustomWordsHaveDecoys } = require("../db/database");
const { getMaxImpostors } = require("./roles");

function cloneDefaultSettings(overrides = {}) {
  return {
    ...DEFAULT_SETTINGS,
    ...overrides,
    enabledRoles: {
      ...DEFAULT_SETTINGS.enabledRoles,
      ...(overrides.enabledRoles || {})
    }
  };
}

function sanitizeName(raw) {
  const cleaned = String(raw || "")
    .trim()
    .replace(/\s+/g, " ")
    .slice(0, 24);
  if (!cleaned) {
    return "";
  }
  return cleaned.charAt(0).toLocaleUpperCase() + cleaned.slice(1);
}

function sanitizeCustomWords(raw) {
  const items = Array.isArray(raw) ? raw : String(raw || "").split(/[\n,]+/);
  return items
    .map((entry) =>
      String(entry || "")
        .trim()
        .slice(0, 80)
    )
    .filter(Boolean)
    .slice(0, 200);
}

function sanitizeCategories(raw) {
  if (!Array.isArray(raw)) {
    return [];
  }
  return Array.from(
    new Set(
      raw
        .map((entry) =>
          String(entry || "")
            .trim()
            .slice(0, 32)
        )
        .filter(Boolean)
    )
  ).slice(0, 20);
}

function sanitizeSettings(current, patch, playerCount) {
  const next = {
    ...current,
    categories: [...(current.categories || [])],
    customWords: [...(current.customWords || [])],
    enabledRoles: { ...current.enabledRoles }
  };

  if (patch.language === "pl" || patch.language === "en") {
    next.language = patch.language;
  }
  if (patch.categories !== undefined) {
    next.categories = sanitizeCategories(patch.categories);
  }
  if (patch.customWords !== undefined) {
    next.customWords = sanitizeCustomWords(patch.customWords);
  }
  if (patch.impostorCount !== undefined) {
    const parsed = Math.floor(Number(patch.impostorCount));
    const maxImpostors = getMaxImpostors(playerCount);
    if (Number.isFinite(parsed)) {
      next.impostorCount = Math.max(1, Math.min(maxImpostors, parsed));
    }
  }
  if (patch.discussionLimitSeconds !== undefined) {
    const parsed = Math.floor(Number(patch.discussionLimitSeconds));
    if (Number.isFinite(parsed)) {
      next.discussionLimitSeconds = Math.max(0, Math.min(1800, parsed));
    }
  }
  if (patch.votingLimitSeconds !== undefined) {
    const parsed = Math.floor(Number(patch.votingLimitSeconds));
    if (Number.isFinite(parsed)) {
      next.votingLimitSeconds = Math.max(5, Math.min(120, parsed));
    }
  }
  if (patch.timeMasterTargetRound !== undefined) {
    const parsed = Math.floor(Number(patch.timeMasterTargetRound));
    if (Number.isFinite(parsed)) {
      next.timeMasterTargetRound = Math.max(2, Math.min(10, parsed));
    }
  }
  if (patch.showVoteDetails !== undefined) {
    next.showVoteDetails = Boolean(patch.showVoteDetails);
  }
  if (patch.enabledRoles && typeof patch.enabledRoles === "object") {
    for (const key of Object.keys(DEFAULT_SETTINGS.enabledRoles)) {
      if (Object.prototype.hasOwnProperty.call(patch.enabledRoles, key)) {
        next.enabledRoles[key] = Boolean(patch.enabledRoles[key]);
      }
    }
  }
  if (next.categories.includes("custom") && !allCustomWordsHaveDecoys(next.customWords)) {
    next.enabledRoles.paranoid = false;
  }
  if (!BASIC_SPECIAL_CIVILIAN_ROLES.some((role) => next.enabledRoles[role])) {
    next.enabledRoles.civilian = true;
  }
  if (!SPECIAL_IMPOSTOR_ROLES.some((role) => next.enabledRoles[role])) {
    next.enabledRoles.impostor = true;
  }
  return next;
}

function createRoomManager(options = {}) {
  const hostMigrationMs = options.hostMigrationMs ?? TIMING.HOST_MIGRATION_MS;
  const rooms = new Map();
  const socketIndex = new Map();

  function generateCode() {
    for (let i = 0; i < 100; i += 1) {
      const code = String(crypto.randomInt(100000, 1000000));
      if (!rooms.has(code)) {
        return code;
      }
    }
    return String(Date.now()).slice(-6);
  }

  function createRoom({ playerName, socketId, language }) {
    const name = sanitizeName(playerName);
    if (!name) {
      return { error: "invalid_name" };
    }
    const code = generateCode();
    const playerId = crypto.randomUUID();
    const playerToken = crypto.randomUUID();
    const player = {
      id: playerId,
      token: playerToken,
      name,
      socketId,
      connected: true,
      alive: true,
      role: null,
      apparentRole: null,
      faction: null,
      abilityUsed: false,
      immunityUsed: false,
      roleData: {},
      notes: []
    };
    const room = {
      code,
      phase: PHASES.LOBBY,
      hostId: playerId,
      hostDisconnected: false,
      settings: cloneDefaultSettings({ language: language === "en" ? "en" : "pl" }),
      players: [player],
      usedWords: [],
      game: null,
      timers: {
        vote: null,
        revenge: null,
        hostMigration: null
      },
      lastActivityAt: Date.now()
    };
    rooms.set(code, room);
    if (socketId) {
      socketIndex.set(socketId, { code, playerId });
    }
    return { room, player, playerToken };
  }

  function touchRoom(room, now = Date.now()) {
    if (room) {
      room.lastActivityAt = now;
    }
  }

  function joinRoom({ code, playerName, socketId }) {
    const cleanCode = String(code || "").trim();
    const room = rooms.get(cleanCode);
    if (!room) {
      return { error: "room_not_found" };
    }
    if (room.phase !== PHASES.LOBBY) {
      return { error: "game_already_started" };
    }
    if (room.players.length >= TIMING.MAX_PLAYERS) {
      return { error: "room_full" };
    }
    const name = sanitizeName(playerName);
    if (!name) {
      return { error: "invalid_name" };
    }
    const duplicate = room.players.some((p) => p.name.toLowerCase() === name.toLowerCase());
    if (duplicate) {
      return { error: "name_taken" };
    }

    const playerId = crypto.randomUUID();
    const playerToken = crypto.randomUUID();
    const player = {
      id: playerId,
      token: playerToken,
      name,
      socketId,
      connected: true,
      alive: true,
      role: null,
      apparentRole: null,
      faction: null,
      abilityUsed: false,
      immunityUsed: false,
      roleData: {},
      notes: []
    };
    room.players.push(player);
    touchRoom(room);
    if (socketId) {
      socketIndex.set(socketId, { code: cleanCode, playerId });
    }
    return { room, player, playerToken };
  }

  function reconnectPlayer({ code, playerToken, socketId }) {
    const cleanCode = String(code || "").trim();
    const room = rooms.get(cleanCode);
    if (!room) {
      return { error: "room_not_found" };
    }
    const player = room.players.find((p) => p.token === playerToken);
    if (!player) {
      return { error: "session_not_found" };
    }
    if (player.socketId && player.socketId !== socketId) {
      socketIndex.delete(player.socketId);
    }
    player.socketId = socketId;
    player.connected = true;
    if (socketId) {
      socketIndex.set(socketId, { code: cleanCode, playerId: player.id });
    }
    if (room.hostId === player.id) {
      room.hostDisconnected = false;
      if (room.timers.hostMigration) {
        clearTimeout(room.timers.hostMigration);
        room.timers.hostMigration = null;
      }
    }
    touchRoom(room);
    return { room, player };
  }

  function handleDisconnect(socketId, onHostMigrated) {
    const mapping = socketIndex.get(socketId);
    if (!mapping) {
      return null;
    }
    socketIndex.delete(socketId);
    const room = rooms.get(mapping.code);
    if (!room) {
      return null;
    }
    const player = room.players.find((p) => p.id === mapping.playerId);
    if (!player) {
      return null;
    }
    if (player.socketId !== socketId) {
      return null;
    }
    player.connected = false;
    player.socketId = null;
    touchRoom(room);

    if (room.hostId === player.id) {
      room.hostDisconnected = true;
      if (room.timers.hostMigration) {
        clearTimeout(room.timers.hostMigration);
      }
      room.timers.hostMigration = setTimeout(() => {
        room.timers.hostMigration = null;
        if (!room.hostDisconnected) {
          return;
        }
        const candidate = room.players.find((p) => p.connected && p.id !== room.hostId);
        if (candidate) {
          room.hostId = candidate.id;
          room.hostDisconnected = false;
          if (typeof onHostMigrated === "function") {
            onHostMigrated(room, candidate);
          }
        }
      }, hostMigrationMs);
    }
    return { room, player };
  }

  function leaveRoom(socketId, onHostMigrated) {
    const mapping = socketIndex.get(socketId);
    if (!mapping) {
      return null;
    }
    socketIndex.delete(socketId);
    const room = rooms.get(mapping.code);
    if (!room) {
      return null;
    }
    const idx = room.players.findIndex((p) => p.id === mapping.playerId);
    if (idx === -1) {
      return null;
    }
    const [removed] = room.players.splice(idx, 1);

    if (room.players.length === 0) {
      destroyRoom(room.code);
      return { room: null, removed };
    }

    touchRoom(room);
    if (room.hostId === removed.id) {
      if (room.timers.hostMigration) {
        clearTimeout(room.timers.hostMigration);
        room.timers.hostMigration = null;
      }
      const nextHost = room.players.find((p) => p.connected) || room.players[0];
      room.hostId = nextHost.id;
      room.hostDisconnected = !nextHost.connected;
      if (typeof onHostMigrated === "function") {
        onHostMigrated(room, nextHost);
      }
    }
    return { room, removed };
  }

  function kickPlayer(code, hostId, targetId) {
    const room = rooms.get(code);
    if (!room || room.hostId !== hostId) {
      return { error: "not_allowed" };
    }
    if (room.phase !== PHASES.LOBBY) {
      return { error: "invalid_phase" };
    }
    if (targetId === hostId) {
      return { error: "cannot_kick_host" };
    }
    const idx = room.players.findIndex((p) => p.id === targetId);
    if (idx === -1) {
      return { error: "not_found" };
    }
    const [kicked] = room.players.splice(idx, 1);
    if (kicked.socketId) {
      socketIndex.delete(kicked.socketId);
    }
    touchRoom(room);
    return { ok: true, room, kicked };
  }

  function transferHost(code, hostId, targetId) {
    const room = rooms.get(code);
    if (!room || room.hostId !== hostId) {
      return { error: "not_allowed" };
    }
    if (room.phase !== PHASES.LOBBY) {
      return { error: "invalid_phase" };
    }
    if (targetId === hostId) {
      return { error: "not_allowed" };
    }
    const nextHost = room.players.find((p) => p.id === targetId);
    if (!nextHost) {
      return { error: "not_found" };
    }
    if (room.timers.hostMigration) {
      clearTimeout(room.timers.hostMigration);
      room.timers.hostMigration = null;
    }
    room.hostId = nextHost.id;
    room.hostDisconnected = !nextHost.connected;
    touchRoom(room);
    return { ok: true, room, nextHost };
  }

  function updateSettings(code, hostId, patch) {
    const room = rooms.get(code);
    if (!room || room.hostId !== hostId) {
      return { error: "not_allowed" };
    }
    if (room.phase !== PHASES.LOBBY) {
      return { error: "invalid_phase" };
    }
    room.settings = sanitizeSettings(room.settings, patch, Math.max(TIMING.MIN_PLAYERS, room.players.length));
    touchRoom(room);
    return { ok: true, room };
  }

  function getBySocket(socketId) {
    const mapping = socketIndex.get(socketId);
    if (!mapping) {
      return null;
    }
    const room = rooms.get(mapping.code);
    if (!room) {
      return null;
    }
    const player = room.players.find((p) => p.id === mapping.playerId);
    if (!player) {
      return null;
    }
    return { room, player };
  }

  function getRoom(code) {
    return rooms.get(String(code || "").trim()) || null;
  }

  function destroyRoom(code) {
    const room = rooms.get(code);
    if (!room) {
      return;
    }
    if (room.timers.vote) {
      clearTimeout(room.timers.vote);
    }
    if (room.timers.revenge) {
      clearTimeout(room.timers.revenge);
    }
    if (room.timers.hostMigration) {
      clearTimeout(room.timers.hostMigration);
    }
    for (const p of room.players) {
      if (p.socketId) {
        socketIndex.delete(p.socketId);
      }
    }
    rooms.delete(code);
  }

  function cleanupIdleRooms(now = Date.now()) {
    for (const [code, room] of rooms.entries()) {
      const idleMs = now - room.lastActivityAt;
      const anyConnected = room.players.some((p) => p.connected);
      if (idleMs > TIMING.ROOM_MAX_IDLE_MS || (!anyConnected && idleMs > TIMING.ROOM_IDLE_CLEANUP_MS)) {
        destroyRoom(code);
      }
    }
  }

  return {
    createRoom,
    joinRoom,
    reconnectPlayer,
    handleDisconnect,
    leaveRoom,
    kickPlayer,
    transferHost,
    updateSettings,
    touchRoom,
    getBySocket,
    getRoom,
    destroyRoom,
    cleanupIdleRooms,
    getRoomCount: () => rooms.size
  };
}

module.exports = {
  createRoomManager,
  sanitizeName,
  sanitizeSettings
};
