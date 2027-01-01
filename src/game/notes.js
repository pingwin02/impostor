const crypto = require("node:crypto");
const { PHASES } = require("../config/constants");

function normalizeNoteText(text) {
  return String(text || "")
    .trim()
    .replace(/\s+/g, " ")
    .toLocaleLowerCase();
}

function hasDuplicateNote(room, text, ignoreNoteId = null) {
  const normalized = normalizeNoteText(text);
  if (!normalized) {
    return false;
  }
  return room.players.some((player) =>
    (player.notes || []).some((note) => note.id !== ignoreNoteId && normalizeNoteText(note.text) === normalized)
  );
}

function addPlayerNote(room, playerId, targetName, text, now = Date.now()) {
  if (room.phase !== PHASES.CIRCLE && room.phase !== PHASES.DISCUSSION && room.phase !== PHASES.DEFENSE) {
    return { error: "invalid_phase" };
  }
  const player = room.players.find((p) => p.id === playerId);
  if (!player) {
    return { error: "not_found" };
  }
  const cleanText = String(text || "")
    .trim()
    .slice(0, 140);
  const cleanTarget = String(targetName || "")
    .trim()
    .slice(0, 40);
  if (!cleanText) {
    return { error: "empty_note" };
  }
  if (hasDuplicateNote(room, cleanText)) {
    return { error: "duplicate_note" };
  }
  if (player.notes.length >= 60) {
    player.notes.shift();
  }
  player.notes.push({
    id: crypto.randomUUID(),
    round: room.game.round,
    targetName: cleanTarget,
    text: cleanText,
    createdAt: now
  });
  room.lastActivityAt = now;
  return { ok: true };
}

function deletePlayerNote(room, actorId, noteId, targetPlayerId = null, now = Date.now()) {
  const effectiveTargetId = targetPlayerId || actorId;
  if (effectiveTargetId !== actorId && room.hostId !== actorId) {
    return { error: "not_allowed" };
  }
  const player = room.players.find((p) => p.id === effectiveTargetId);
  if (!player) {
    return { error: "not_found" };
  }
  const targetNote = player.notes.find((note) => note.id === noteId);
  if (!targetNote) {
    return { error: "not_found" };
  }
  const isHost = room.hostId === actorId;
  const noteRound = Number(targetNote.round) || 1;
  const activeRound = room.game ? room.game.round : 1;
  if (!isHost && noteRound < activeRound) {
    return { error: "not_allowed" };
  }
  player.notes = player.notes.filter((note) => note.id !== noteId);
  room.lastActivityAt = now;
  return { ok: true };
}

function updatePlayerNote(room, actorId, targetPlayerId, round, noteId, text, now = Date.now()) {
  if (room.phase !== PHASES.CIRCLE && room.phase !== PHASES.DISCUSSION && room.phase !== PHASES.DEFENSE) {
    return { error: "invalid_phase" };
  }
  const isHost = room.hostId === actorId;
  if (!isHost && targetPlayerId !== actorId) {
    return { error: "not_allowed" };
  }
  const target = room.players.find((p) => p.id === targetPlayerId);
  if (!target) {
    return { error: "not_found" };
  }
  const activeRound = room.game ? room.game.round : 1;
  const cleanText = String(text || "")
    .trim()
    .slice(0, 140);
  if (!cleanText) {
    if (!noteId) {
      return { error: "empty_note" };
    }
    const existing = target.notes.find((note) => note.id === noteId);
    if (!existing) {
      return { error: "not_found" };
    }
    if (!isHost && (Number(existing.round) || 1) !== activeRound) {
      return { error: "not_allowed" };
    }
    target.notes = target.notes.filter((note) => note.id !== noteId);
    room.lastActivityAt = now;
    return { ok: true };
  }
  if (noteId) {
    const existing = target.notes.find((note) => note.id === noteId);
    if (!existing) {
      return { error: "not_found" };
    }
    if (!isHost && (Number(existing.round) || 1) !== activeRound) {
      return { error: "not_allowed" };
    }
    if (hasDuplicateNote(room, cleanText, existing.id)) {
      return { error: "duplicate_note" };
    }
    existing.text = cleanText;
  } else {
    const safeRound = Math.max(1, Math.min(activeRound, Number(round) || activeRound));
    if (!isHost && safeRound !== activeRound) {
      return { error: "not_allowed" };
    }
    if (!isHost && target.notes.some((note) => (Number(note.round) || 1) === safeRound)) {
      return { error: "not_allowed" };
    }
    if (hasDuplicateNote(room, cleanText)) {
      return { error: "duplicate_note" };
    }
    if (target.notes.length >= 60) {
      target.notes.shift();
    }
    target.notes.push({
      id: crypto.randomUUID(),
      round: safeRound,
      targetName: "",
      text: cleanText,
      createdAt: now
    });
  }
  room.lastActivityAt = now;
  return { ok: true };
}

module.exports = {
  normalizeNoteText,
  addPlayerNote,
  updatePlayerNote,
  deletePlayerNote
};
