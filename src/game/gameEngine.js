const crypto = require("node:crypto");
const { PHASES, FACTIONS, ROLES, TIMING } = require("../config/constants");
const { assignRoles, detectRolePreset, getRoleMeta, pickOne } = require("./roles");
const { evaluateAfterVote, evaluateOnNewRound, resolveWinners } = require("./winConditions");
const { buildClientState } = require("./stateView");
const { normalizeNoteText, addPlayerNote, updatePlayerNote, deletePlayerNote } = require("./notes");
const { allCustomWordsHaveDecoys } = require("../db/database");

function findNextStarter(players, startAfterId, includeStart = false) {
  if (!players.length) {
    return null;
  }
  const idx = players.findIndex((p) => p.id === startAfterId);
  if (idx === -1) {
    return players.find((p) => p.alive) || null;
  }
  const startOffset = includeStart ? 0 : 1;
  for (let offset = startOffset; offset < players.length; offset += 1) {
    const candidate = players[(idx + offset) % players.length];
    if (candidate.alive) {
      return candidate;
    }
  }
  return null;
}

function pauseGameTimer(game, now = Date.now()) {
  if (game.timerRunningSince !== null) {
    game.activeElapsedMs += Math.max(0, now - game.timerRunningSince);
    game.timerRunningSince = null;
  }
}

function resumeGameTimer(game, now = Date.now()) {
  if (game.timerRunningSince === null) {
    game.timerRunningSince = now;
  }
}

function clearPhaseTimers(room) {
  if (room.timers.vote) {
    clearTimeout(room.timers.vote);
    room.timers.vote = null;
  }
  if (room.timers.revenge) {
    clearTimeout(room.timers.revenge);
    room.timers.revenge = null;
  }
}

function startGame(room, db, now = Date.now(), rng = Math.random) {
  if (room.phase !== PHASES.LOBBY) {
    return { error: "game_already_started" };
  }
  if (room.players.length < TIMING.MIN_PLAYERS) {
    return { error: "not_enough_players" };
  }

  clearPhaseTimers(room);
  const wordEntry = db.pickWordFromSelection({
    categories: room.settings.categories,
    customWords: room.settings.customWords,
    language: room.settings.language,
    excludeWords: room.usedWords
  });
  if (!wordEntry) {
    return { error: "custom_words_empty" };
  }
  room.usedWords.push(wordEntry.word);
  if (room.usedWords.length > 60) {
    room.usedWords.shift();
  }

  const cats = Array.isArray(room.settings.categories) ? room.settings.categories : [];
  if (cats.includes("custom") && !allCustomWordsHaveDecoys(room.settings.customWords)) {
    room.settings.enabledRoles.paranoid = false;
  }
  const assignments = assignRoles(room.players, room.settings, wordEntry, rng);
  for (const player of room.players) {
    const info = assignments.get(player.id);
    player.alive = true;
    player.eliminatedAtRound = null;
    player.role = info.role;
    player.apparentRole = info.apparentRole;
    player.faction = info.faction;
    player.abilityUsed = false;
    player.immunityUsed = false;
    player.roleData = info.roleData;
    player.notes = [];
  }

  const starter = pickOne(room.players, rng);
  room.phase = PHASES.CIRCLE;
  room.game = {
    round: 1,
    wordEntry,
    starterPlayerId: starter.id,
    roundStarters: { 1: starter.id },
    activeElapsedMs: 0,
    timerRunningSince: now,
    discussionStartedAt: null,
    votingStartedAt: null,
    votingEndsAt: null,
    revengeEndsAt: null,
    votes: {},
    lastVoteResult: null,
    activeAlert: null,
    abilitiesLog: [],
    totalVotesCast: 0,
    gameover: null
  };
  room.lastActivityAt = now;
  return { ok: true };
}

function startDiscussion(room, now = Date.now()) {
  if (room.phase !== PHASES.CIRCLE) {
    return { error: "invalid_phase" };
  }
  resumeGameTimer(room.game, now);
  room.phase = PHASES.DISCUSSION;
  room.game.discussionStartedAt = now;
  room.game.activeAlert = null;
  room.lastActivityAt = now;
  return { ok: true };
}

function startVoting(room, onTimeout, now = Date.now()) {
  if (room.phase !== PHASES.DISCUSSION && room.phase !== PHASES.DEFENSE) {
    return { error: "invalid_phase" };
  }
  clearPhaseTimers(room);
  resumeGameTimer(room.game, now);
  const limitMs = Math.max(5, Number(room.settings.votingLimitSeconds) || 15) * 1000;
  room.phase = PHASES.VOTING;
  room.game.votes = {};
  room.game.votingStartedAt = now;
  room.game.votingEndsAt = now + limitMs;
  room.game.activeAlert = null;
  room.lastActivityAt = now;

  if (typeof onTimeout === "function") {
    room.timers.vote = setTimeout(() => {
      onTimeout(room.code);
    }, limitMs);
  }
  return { ok: true };
}

function castVote(room, voterId, targetId, now = Date.now()) {
  if (room.phase !== PHASES.VOTING) {
    return { error: "invalid_phase" };
  }
  const voter = room.players.find((p) => p.id === voterId && p.alive);
  if (!voter) {
    return { error: "not_allowed" };
  }
  if (targetId !== "abstain") {
    const target = room.players.find((p) => p.id === targetId && p.alive);
    if (!target) {
      return { error: "invalid_target" };
    }
  }
  room.game.votes[voterId] = targetId;
  room.lastActivityAt = now;
  const alivePlayers = room.players.filter((p) => p.alive);
  const allVoted = alivePlayers.every((p) => Object.prototype.hasOwnProperty.call(room.game.votes, p.id));
  return { ok: true, allVoted };
}

function finalizeVoting(room, db, onRevengeTimeout, now = Date.now()) {
  if (room.phase !== PHASES.VOTING) {
    return { error: "invalid_phase" };
  }
  clearPhaseTimers(room);
  pauseGameTimer(room.game, now);

  const alivePlayers = room.players.filter((p) => p.alive);
  const tally = { abstain: 0 };
  const voteDetails = [];

  for (const player of alivePlayers) {
    const choice = room.game.votes[player.id] || "abstain";
    tally[choice] = (tally[choice] || 0) + 1;
    if (choice !== "abstain") {
      room.game.totalVotesCast += 1;
    }
    const targetPlayer = choice === "abstain" ? null : room.players.find((p) => p.id === choice);
    voteDetails.push({
      voterId: player.id,
      voterName: player.name,
      targetId: choice,
      targetName: targetPlayer ? targetPlayer.name : null
    });
  }

  let topTargetId = null;
  let topCount = 0;
  let isTie = false;
  for (const [candidateId, count] of Object.entries(tally)) {
    if (candidateId === "abstain") {
      continue;
    }
    if (count > topCount) {
      topCount = count;
      topTargetId = candidateId;
      isTie = false;
    } else if (count === topCount && count > 0) {
      isTie = true;
    }
  }

  let eliminatedPlayer = null;
  let immunityTriggered = false;
  let noEliminationReason = null;

  if (!topTargetId || topCount === 0) {
    noEliminationReason = "no_votes";
  } else if (isTie) {
    noEliminationReason = "tie";
  } else if (tally.abstain >= topCount) {
    noEliminationReason = "abstain_majority";
  } else {
    const candidate = room.players.find((p) => p.id === topTargetId);
    if (candidate && candidate.role === ROLES.PHANTOM && !candidate.immunityUsed) {
      candidate.immunityUsed = true;
      immunityTriggered = true;
      noEliminationReason = "phantom_immunity";
      room.game.abilitiesLog.push({
        type: "phantom_immunity",
        actorName: candidate.name,
        round: room.game.round
      });
    } else if (candidate) {
      candidate.alive = false;
      candidate.eliminatedAtRound = room.game.round;
      eliminatedPlayer = candidate;
    }
  }

  room.game.lastVoteResult = {
    round: room.game.round,
    tally,
    voteDetails,
    eliminated: eliminatedPlayer
      ? {
          id: eliminatedPlayer.id,
          name: eliminatedPlayer.name,
          role: eliminatedPlayer.role,
          faction: eliminatedPlayer.faction
        }
      : null,
    immunityTriggered,
    immunityTargetName: immunityTriggered ? room.players.find((p) => p.id === topTargetId)?.name || null : null,
    noEliminationReason
  };

  const outcome = evaluateAfterVote(room.players, eliminatedPlayer);
  if (outcome && outcome.type === "revenge") {
    const revengeMs = TIMING.REVENGE_SECONDS * 1000;
    room.phase = PHASES.REVENGE;
    room.game.revengeEndsAt = now + revengeMs;
    if (typeof onRevengeTimeout === "function") {
      room.timers.revenge = setTimeout(() => {
        onRevengeTimeout(room.code);
      }, revengeMs);
    }
    return { ok: true, phase: PHASES.REVENGE };
  }

  if (outcome && outcome.type === "gameover") {
    finishGame(room, outcome, db, now);
    return { ok: true, phase: PHASES.GAMEOVER };
  }

  room.phase = PHASES.VOTE_RESULT;
  room.lastActivityAt = now;
  return { ok: true, phase: PHASES.VOTE_RESULT };
}

function submitRevengeGuess(room, actorId, targetId, db, now = Date.now()) {
  if (room.phase !== PHASES.REVENGE) {
    return { error: "invalid_phase" };
  }
  const actor = room.players.find((p) => p.id === actorId);
  if (!actor || (actor.faction !== FACTIONS.IMPOSTOR && actor.id !== room.hostId)) {
    return { error: "not_allowed" };
  }
  clearPhaseTimers(room);

  const target = room.players.find((p) => p.id === targetId);
  if (target && target.role === ROLES.CROWN_WITNESS) {
    finishGame(
      room,
      {
        winnerFaction: FACTIONS.IMPOSTOR,
        winReason: "revenge_success",
        revengeGuessName: target.name
      },
      db,
      now
    );
  } else {
    finishGame(
      room,
      {
        winnerFaction: FACTIONS.CIVILIAN,
        winReason: "revenge_failed",
        revengeGuessName: target ? target.name : null
      },
      db,
      now
    );
  }
  return { ok: true };
}

function timeoutRevenge(room, db, now = Date.now()) {
  if (room.phase !== PHASES.REVENGE) {
    return { error: "invalid_phase" };
  }
  clearPhaseTimers(room);
  finishGame(
    room,
    {
      winnerFaction: FACTIONS.CIVILIAN,
      winReason: "revenge_timeout"
    },
    db,
    now
  );
  return { ok: true };
}

function startNextRound(room, db, now = Date.now()) {
  if (room.phase !== PHASES.VOTE_RESULT) {
    return { error: "invalid_phase" };
  }
  const nextRound = room.game.round + 1;
  const timeOutcome = evaluateOnNewRound(room.players, nextRound);
  if (timeOutcome && timeOutcome.type === "gameover") {
    room.game.round = nextRound;
    finishGame(room, timeOutcome, db, now);
    return { ok: true, phase: PHASES.GAMEOVER };
  }

  const starter = findNextStarter(room.players, room.game.starterPlayerId, true);
  room.game.round = nextRound;
  room.game.starterPlayerId = starter ? starter.id : null;
  if (!room.game.roundStarters) {
    room.game.roundStarters = {};
  }
  room.game.roundStarters[nextRound] = room.game.starterPlayerId;
  room.game.discussionStartedAt = null;
  room.game.votingStartedAt = null;
  room.game.votingEndsAt = null;
  room.game.votes = {};
  room.game.activeAlert = null;
  resumeGameTimer(room.game, now);
  room.phase = PHASES.CIRCLE;
  room.lastActivityAt = now;
  return { ok: true, phase: PHASES.CIRCLE };
}

function impostorGuessedWord(room, impostorId, db, now = Date.now(), winReason = "word_guessed") {
  if (room.phase !== PHASES.CIRCLE && room.phase !== PHASES.DISCUSSION && room.phase !== PHASES.DEFENSE) {
    return { error: "invalid_phase" };
  }
  clearPhaseTimers(room);
  pauseGameTimer(room.game, now);
  const guesser = room.players.find((p) => p.id === impostorId);
  finishGame(
    room,
    {
      winnerFaction: FACTIONS.IMPOSTOR,
      winReason,
      guesserName: guesser ? guesser.name : null
    },
    db,
    now
  );
  return { ok: true };
}

function checkImpostorClueGuess(room, playerId, text, db, now = Date.now()) {
  if (!room.game || !room.game.wordEntry || !text) {
    return false;
  }
  const player = room.players.find((p) => p.id === playerId && p.alive);
  if (!player) {
    return false;
  }
  if (normalizeNoteText(text) !== normalizeNoteText(room.game.wordEntry.word)) {
    return false;
  }
  const reason = player.faction === FACTIONS.IMPOSTOR ? "word_guessed" : "word_revealed";
  const res = impostorGuessedWord(room, player.id, db, now, reason);
  return Boolean(res.ok);
}

function triggerInquisition(room, actorId, targetId, now = Date.now()) {
  if (room.phase !== PHASES.CIRCLE) {
    return { error: "invalid_phase" };
  }
  const actor = room.players.find((p) => p.id === actorId && p.alive);
  const target = room.players.find((p) => p.id === targetId && p.alive && p.id !== actorId);
  if (!actor || !target) {
    return { error: "invalid_target" };
  }
  const meta = getRoleMeta(actor.role);
  if (meta.activeAbility !== "inquisition" || actor.abilityUsed) {
    return { error: "ability_unavailable" };
  }
  actor.abilityUsed = true;
  room.game.activeAlert = {
    id: crypto.randomUUID(),
    type: "inquisition",
    actorName: actor.name,
    targetName: target.name,
    createdAt: now
  };
  room.game.abilitiesLog.push({
    type: "inquisition",
    actorName: actor.name,
    targetName: target.name,
    round: room.game.round
  });
  room.lastActivityAt = now;
  return { ok: true };
}

function triggerObjection(room, actorId, now = Date.now()) {
  if (room.phase !== PHASES.VOTING) {
    return { error: "invalid_phase" };
  }
  const actor = room.players.find((p) => p.id === actorId && p.alive);
  if (!actor) {
    return { error: "not_allowed" };
  }
  const meta = getRoleMeta(actor.role);
  if (meta.activeAbility !== "objection" || actor.abilityUsed) {
    return { error: "ability_unavailable" };
  }
  clearPhaseTimers(room);
  actor.abilityUsed = true;
  room.game.votes = {};
  room.game.votingStartedAt = null;
  room.game.votingEndsAt = null;
  room.phase = PHASES.DEFENSE;
  room.game.activeAlert = {
    id: crypto.randomUUID(),
    type: "objection",
    actorName: actor.name,
    createdAt: now
  };
  room.game.abilitiesLog.push({
    type: "objection",
    actorName: actor.name,
    round: room.game.round
  });
  room.lastActivityAt = now;
  return { ok: true };
}

function finishGame(room, outcome, db, now = Date.now()) {
  clearPhaseTimers(room);
  pauseGameTimer(room.game, now);
  const winnerIds = resolveWinners(room.players, outcome);
  const durationSeconds = Math.round(room.game.activeElapsedMs / 1000);
  const hasParanoid = room.players.some((p) => p.role === ROLES.PARANOID);

  room.phase = PHASES.GAMEOVER;
  room.game.gameover = {
    winnerFaction: outcome.winnerFaction,
    winReason: outcome.winReason,
    winnerIds,
    guesserName: outcome.guesserName || null,
    winnerName: outcome.winnerName || null,
    targetRound: outcome.targetRound || null,
    revengeGuessName: outcome.revengeGuessName || null,
    secretWord: room.game.wordEntry.word,
    decoyWord: hasParanoid ? room.game.wordEntry.decoy : null,
    categorySlug: room.game.wordEntry.categorySlug,
    categoryNamePl: room.game.wordEntry.categoryNamePl,
    categoryNameEn: room.game.wordEntry.categoryNameEn,
    stats: {
      durationSeconds,
      roundsPlayed: room.game.round,
      totalVotesCast: room.game.totalVotesCast,
      abilitiesTriggered: room.game.abilitiesLog.length,
      abilitiesLog: room.game.abilitiesLog
    },
    players: room.players.map((p) => ({
      id: p.id,
      name: p.name,
      role: p.role,
      faction: p.faction,
      alive: p.alive,
      isWinner: winnerIds.includes(p.id),
      roleData: p.roleData
    }))
  };

  if (db) {
    db.recordMatch({
      roomCode: room.code,
      mode: "online",
      language: room.settings.language,
      category: room.game.wordEntry.categorySlug,
      secretWord: room.game.wordEntry.word,
      winnerFaction: outcome.winnerFaction,
      winReason: outcome.winReason,
      durationSeconds,
      roundsPlayed: room.game.round,
      playerCount: room.players.length,
      rolePreset: detectRolePreset(room.settings.enabledRoles)
    });
  }
}

function handlePlayerLeft(room, removedId, db, now = Date.now()) {
  if (!room.game || room.phase === PHASES.LOBBY || room.phase === PHASES.GAMEOVER) {
    return { ok: false };
  }
  if (removedId && room.game.votes) {
    delete room.game.votes[removedId];
  }
  const aliveCount = room.players.filter((p) => p.alive).length;
  if (room.players.length < TIMING.MIN_PLAYERS || aliveCount < TIMING.MIN_PLAYERS) {
    clearPhaseTimers(room);
    pauseGameTimer(room.game, now);
    finishGame(room, { winnerFaction: "aborted", winReason: "not_enough_players" }, db, now);
    return { ok: true, phase: PHASES.GAMEOVER };
  }
  const outcome = evaluateAfterVote(room.players, null);
  if (outcome && outcome.type === "gameover") {
    clearPhaseTimers(room);
    pauseGameTimer(room.game, now);
    finishGame(room, outcome, db, now);
    return { ok: true, phase: PHASES.GAMEOVER };
  }
  return { ok: true, phase: room.phase };
}

function returnToLobby(room, now = Date.now()) {
  clearPhaseTimers(room);
  room.phase = PHASES.LOBBY;
  room.game = null;
  for (const player of room.players) {
    player.alive = true;
    player.eliminatedAtRound = null;
    player.role = null;
    player.apparentRole = null;
    player.faction = null;
    player.abilityUsed = false;
    player.immunityUsed = false;
    player.roleData = {};
    player.notes = [];
  }
  room.lastActivityAt = now;
  return { ok: true };
}

module.exports = {
  startGame,
  startDiscussion,
  startVoting,
  castVote,
  finalizeVoting,
  submitRevengeGuess,
  timeoutRevenge,
  startNextRound,
  impostorGuessedWord,
  checkImpostorClueGuess,
  triggerInquisition,
  triggerObjection,
  addPlayerNote,
  updatePlayerNote,
  deletePlayerNote,
  handlePlayerLeft,
  returnToLobby,
  buildClientState
};
