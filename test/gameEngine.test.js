const test = require("node:test");
const assert = require("node:assert/strict");
const { PHASES, ROLES, FACTIONS } = require("../src/config/constants");
const { createDatabase } = require("../src/db/database");
const { createRoomManager } = require("../src/game/roomManager");
const gameEngine = require("../src/game/gameEngine");

function setupRoomWithPlayers(names, settingsPatch = {}) {
  const db = createDatabase(":memory:");
  db.insertWordsBatch("food", "pl", [
    ["Pizza", "Lazania"],
    ["Pierogi", "Uszka"]
  ]);
  db.insertWordsBatch("food", "en", [
    ["Pizza", "Lasagna"],
    ["Dumplings", "Ravioli"]
  ]);
  const rm = createRoomManager();
  const { room, player: host } = rm.createRoom({ playerName: names[0], socketId: "s-0", language: "pl" });
  for (let i = 1; i < names.length; i += 1) {
    rm.joinRoom({ code: room.code, playerName: names[i], socketId: `s-${i}` });
  }
  if (Object.keys(settingsPatch).length > 0) {
    rm.updateSettings(room.code, host.id, settingsPatch);
  }
  return { db, rm, room, host };
}

test("full game cycle pauses active timer between rounds and reveals duration at gameover", () => {
  const { db, room } = setupRoomWithPlayers(["Alice", "Bob", "Carol", "Dave"]);
  const t0 = 100000;
  assert.equal(gameEngine.startGame(room, db, t0).ok, true);
  assert.equal(room.phase, PHASES.CIRCLE);

  assert.equal(gameEngine.addPlayerNote(room, room.players[0].id, "Bob", "hot", t0 + 5000).ok, true);
  const circleView = gameEngine.buildClientState(room, room.players[1].id, t0 + 5000);
  assert.ok(Array.isArray(circleView.game.sharedNotes));
  assert.equal(circleView.game.sharedNotes[0].notes.length, 1);
  assert.equal(
    gameEngine.deletePlayerNote(room, room.players[1].id, room.players[0].notes[0].id, room.players[0].id).error,
    "not_allowed"
  );

  assert.equal(gameEngine.startDiscussion(room, t0 + 10000).ok, true);
  const discView = gameEngine.buildClientState(room, room.players[1].id, t0 + 12000);
  assert.ok(Array.isArray(discView.game.sharedNotes));
  assert.equal(discView.game.sharedNotes[0].notes.length, 1);

  assert.equal(gameEngine.startVoting(room, null, t0 + 20000).ok, true);
  for (const p of room.players) {
    gameEngine.castVote(room, p.id, "abstain", t0 + 25000);
  }
  const fin = gameEngine.finalizeVoting(room, db, null, t0 + 30000);
  assert.equal(fin.phase, PHASES.VOTE_RESULT);
  assert.equal(room.game.activeElapsedMs, 30000);
  assert.equal(room.game.timerRunningSince, null);

  assert.equal(gameEngine.startNextRound(room, db, t0 + 90000).phase, PHASES.CIRCLE);
  assert.equal(room.game.round, 2);
  assert.equal(room.game.activeElapsedMs, 30000);

  assert.equal(gameEngine.addPlayerNote(room, room.players[1].id, "", "bob-r1", t0 + 91000).ok, true);
  room.players[1].notes[0].round = 1;
  assert.equal(gameEngine.deletePlayerNote(room, room.players[1].id, room.players[1].notes[0].id).error, "not_allowed");
  assert.equal(
    gameEngine.updatePlayerNote(room, room.players[1].id, room.players[1].id, 1, room.players[1].notes[0].id, "hack")
      .error,
    "not_allowed"
  );
  assert.equal(
    gameEngine.updatePlayerNote(room, room.players[1].id, room.players[1].id, 1, null, "past").error,
    "not_allowed"
  );
  assert.equal(
    gameEngine.updatePlayerNote(room, room.players[1].id, room.players[0].id, 2, null, "other").error,
    "not_allowed"
  );
  assert.equal(gameEngine.updatePlayerNote(room, room.players[1].id, room.players[1].id, 2, null, "bob-r2").ok, true);
  assert.equal(
    gameEngine.updatePlayerNote(room, room.players[1].id, room.players[1].id, 2, null, "bob-dup").error,
    "not_allowed"
  );
  const bobR2Id = room.players[1].notes[1].id;
  assert.equal(
    gameEngine.updatePlayerNote(room, room.players[1].id, room.players[1].id, 2, bobR2Id, "bob-r2-edit").ok,
    true
  );
  assert.equal(room.players[1].notes[1].text, "bob-r2-edit");
  assert.equal(
    gameEngine.deletePlayerNote(room, room.hostId, room.players[1].notes[0].id, room.players[1].id).ok,
    true
  );

  const impostor = room.players.find((p) => p.faction === FACTIONS.IMPOSTOR);
  gameEngine.impostorGuessedWord(room, impostor.id, db, t0 + 100000);
  assert.equal(room.phase, PHASES.GAMEOVER);
  assert.equal(room.game.gameover.stats.durationSeconds, 40);
  assert.equal(room.game.gameover.winnerFaction, FACTIONS.IMPOSTOR);

  gameEngine.returnToLobby(room);
  assert.equal(room.phase, PHASES.LOBBY);
  assert.equal(room.players.length, 4);
  db.close();
});

test("Objection cancels voting, enters defense, and allows re-vote", () => {
  const { db, room } = setupRoomWithPlayers(["A", "B", "C", "D"]);
  gameEngine.startGame(room, db, 1000);
  room.players[0].role = ROLES.LAWYER;
  room.players[0].faction = FACTIONS.CIVILIAN;
  room.players[0].abilityUsed = false;

  gameEngine.startDiscussion(room, 2000);
  gameEngine.startVoting(room, null, 3000);
  gameEngine.castVote(room, room.players[1].id, room.players[2].id, 3500);

  const res = gameEngine.triggerObjection(room, room.players[0].id, 4000);
  assert.equal(res.ok, true);
  assert.equal(room.phase, PHASES.DEFENSE);
  assert.equal(Object.keys(room.game.votes).length, 0);
  assert.equal(room.players[0].abilityUsed, true);

  assert.equal(gameEngine.startVoting(room, null, 5000).ok, true);
  assert.equal(room.phase, PHASES.VOTING);
  assert.equal(gameEngine.triggerObjection(room, room.players[0].id, 5500).error, "ability_unavailable");
  db.close();
});

test("Phantom survives first vote-out and Crown Witness triggers revenge phase", () => {
  const { db, room } = setupRoomWithPlayers(["A", "B", "C", "D", "E"]);
  gameEngine.startGame(room, db, 1000);

  room.players[0].role = ROLES.PHANTOM;
  room.players[0].faction = FACTIONS.RARE;
  room.players[0].immunityUsed = false;
  room.players[1].role = ROLES.IMPOSTOR;
  room.players[1].faction = FACTIONS.IMPOSTOR;
  room.players[2].role = ROLES.CROWN_WITNESS;
  room.players[2].faction = FACTIONS.RARE;
  room.players[3].role = ROLES.CIVILIAN;
  room.players[3].faction = FACTIONS.CIVILIAN;
  room.players[4].role = ROLES.CIVILIAN;
  room.players[4].faction = FACTIONS.CIVILIAN;

  gameEngine.startDiscussion(room, 2000);
  gameEngine.startVoting(room, null, 3000);
  for (const p of room.players) {
    gameEngine.castVote(room, p.id, room.players[0].id, 3500);
  }
  const r1 = gameEngine.finalizeVoting(room, db, null, 4000);
  assert.equal(r1.phase, PHASES.VOTE_RESULT);
  assert.equal(room.players[0].alive, true);
  assert.equal(room.players[0].immunityUsed, true);
  assert.equal(room.game.lastVoteResult.immunityTriggered, true);

  gameEngine.startNextRound(room, db, 5000);
  gameEngine.startDiscussion(room, 6000);
  gameEngine.startVoting(room, null, 7000);
  for (const p of room.players) {
    gameEngine.castVote(room, p.id, room.players[1].id, 7500);
  }
  const r2 = gameEngine.finalizeVoting(room, db, null, 8000);
  assert.equal(r2.phase, PHASES.REVENGE);

  gameEngine.submitRevengeGuess(room, room.players[1].id, room.players[2].id, db, 9000);
  assert.equal(room.phase, PHASES.GAMEOVER);
  assert.equal(room.game.gameover.winnerFaction, FACTIONS.IMPOSTOR);
  assert.equal(room.game.gameover.winReason, "revenge_success");
  db.close();
});

test("Time Master wins upon reaching target round and Copycat shares Idol victory", () => {
  const { db, room } = setupRoomWithPlayers(["A", "B", "C", "D"]);
  gameEngine.startGame(room, db, 1000);

  room.players[0].role = ROLES.TIME_MASTER;
  room.players[0].faction = FACTIONS.RARE;
  room.players[0].roleData = { targetRound: 2 };
  room.players[1].role = ROLES.COPYCAT;
  room.players[1].faction = FACTIONS.RARE;
  room.players[1].roleData = { idol: { id: room.players[0].id, name: room.players[0].name } };
  room.players[2].role = ROLES.IMPOSTOR;
  room.players[2].faction = FACTIONS.IMPOSTOR;
  room.players[3].role = ROLES.CIVILIAN;
  room.players[3].faction = FACTIONS.CIVILIAN;

  gameEngine.startDiscussion(room, 2000);
  gameEngine.startVoting(room, null, 3000);
  gameEngine.finalizeVoting(room, db, null, 4000);

  const next = gameEngine.startNextRound(room, db, 5000);
  assert.equal(next.phase, PHASES.GAMEOVER);
  assert.equal(room.game.gameover.winnerFaction, ROLES.TIME_MASTER);
  assert.ok(room.game.gameover.winnerIds.includes(room.players[0].id));
  assert.ok(room.game.gameover.winnerIds.includes(room.players[1].id));
  db.close();
});

test("ends active game immediately when a player leaves and fewer than 3 remain", () => {
  const { db, rm, room } = setupRoomWithPlayers(["A", "B", "C"]);
  gameEngine.startGame(room, db, 1000);
  const removed = rm.leaveRoom("s-2");
  assert.ok(removed && removed.room);
  const res = gameEngine.handlePlayerLeft(removed.room, removed.removed.id, db, 5000);
  assert.equal(res.phase, PHASES.GAMEOVER);
  assert.equal(room.phase, PHASES.GAMEOVER);
  assert.equal(room.game.gameover.winReason, "not_enough_players");
  assert.equal(room.game.gameover.stats.durationSeconds, 4);
  db.close();
});

test("declares civilian win when the last impostor leaves a 4-player game", () => {
  const { db, rm, room } = setupRoomWithPlayers(["A", "B", "C", "D"]);
  gameEngine.startGame(room, db, 1000);
  const impostor = room.players.find((p) => p.faction === FACTIONS.IMPOSTOR);
  for (const p of room.players) {
    if (p.id !== impostor.id) {
      p.role = ROLES.CIVILIAN;
      p.faction = FACTIONS.CIVILIAN;
    }
  }
  const removed = rm.leaveRoom(impostor.socketId);
  const res = gameEngine.handlePlayerLeft(removed.room, removed.removed.id, db, 5000);
  assert.equal(res.phase, PHASES.GAMEOVER);
  assert.equal(room.game.gameover.winnerFaction, FACTIONS.CIVILIAN);
  assert.equal(room.game.gameover.winReason, "impostors_eliminated");
  db.close();
});

test("advances starter deterministically to next alive player when starter is eliminated", () => {
  const { db, room } = setupRoomWithPlayers(["A", "B", "C", "D"]);
  gameEngine.startGame(room, db, 1000, () => 0.4);
  const startIdx = room.players.findIndex((p) => p.id === room.game.starterPlayerId);
  const expectedNext = room.players[(startIdx + 1) % room.players.length];
  const victim = room.players[startIdx];
  for (const p of room.players) {
    p.role = ROLES.CIVILIAN;
    p.faction = FACTIONS.CIVILIAN;
  }
  room.players[(startIdx + 2) % room.players.length].role = ROLES.IMPOSTOR;
  room.players[(startIdx + 2) % room.players.length].faction = FACTIONS.IMPOSTOR;

  gameEngine.startDiscussion(room, 2000);
  gameEngine.startVoting(room, null, 3000);
  for (const p of room.players) {
    gameEngine.castVote(room, p.id, victim.id, 3500);
  }
  const voted = gameEngine.finalizeVoting(room, db, null, 4000);
  assert.equal(voted.phase, PHASES.VOTE_RESULT);
  assert.equal(victim.eliminatedAtRound, 1);

  const next = gameEngine.startNextRound(room, db, 5000);
  assert.equal(next.phase, PHASES.CIRCLE);
  assert.equal(room.game.starterPlayerId, expectedNext.id);
  db.close();
});

test("rejects duplicate clues across any player or round while allowing self-edit", () => {
  const { db, room } = setupRoomWithPlayers(["A", "B", "C", "D"]);
  gameEngine.startGame(room, db, 1000);
  const p0 = room.players[0];
  const p1 = room.players[1];

  assert.equal(gameEngine.updatePlayerNote(room, p0.id, p0.id, 1, null, "Pizza").ok, true);
  assert.equal(gameEngine.updatePlayerNote(room, p1.id, p1.id, 1, null, "  pizza  ").error, "duplicate_note");
  assert.equal(gameEngine.addPlayerNote(room, p1.id, "", "PIZZA", 1500).error, "duplicate_note");

  const p0NoteId = p0.notes[0].id;
  assert.equal(gameEngine.updatePlayerNote(room, p0.id, p0.id, 1, p0NoteId, "pizza").ok, true);

  gameEngine.startDiscussion(room, 2000);
  gameEngine.startVoting(room, null, 3000);
  gameEngine.finalizeVoting(room, db, null, 4000);
  gameEngine.startNextRound(room, db, 5000);
  assert.equal(gameEngine.updatePlayerNote(room, p0.id, p0.id, 2, null, "Pizza").error, "duplicate_note");
  assert.equal(gameEngine.updatePlayerNote(room, p0.id, p0.id, 2, null, "Ser").ok, true);
  db.close();
});

test("ends game with Impostor win when any alive player submits the exact secret word", () => {
  const { db, room } = setupRoomWithPlayers(["A", "B", "C", "D"]);
  gameEngine.startGame(room, db, 1000);
  const word = room.game.wordEntry.word;
  const civilian = room.players.find((p) => p.faction === FACTIONS.CIVILIAN);

  assert.equal(gameEngine.checkImpostorClueGuess(room, civilian.id, word, db, 1500), true);
  assert.equal(room.phase, PHASES.GAMEOVER);
  assert.equal(room.game.gameover.winnerFaction, FACTIONS.IMPOSTOR);
  assert.equal(room.game.gameover.winReason, "word_revealed");
  assert.equal(room.game.gameover.guesserName, civilian.name);
  db.close();

  const second = setupRoomWithPlayers(["A", "B", "C", "D"]);
  gameEngine.startGame(second.room, second.db, 1000);
  const secondWord = second.room.game.wordEntry.word;
  const impostor = second.room.players.find((p) => p.faction === FACTIONS.IMPOSTOR);

  assert.equal(
    gameEngine.checkImpostorClueGuess(second.room, impostor.id, `  ${secondWord.toLowerCase()} `, second.db, 2000),
    true
  );
  assert.equal(second.room.phase, PHASES.GAMEOVER);
  assert.equal(second.room.game.gameover.winnerFaction, FACTIONS.IMPOSTOR);
  assert.equal(second.room.game.gameover.winReason, "word_guessed");
  assert.equal(second.room.game.gameover.guesserName, impostor.name);
  second.db.close();
});
