const test = require("node:test");
const assert = require("node:assert/strict");
const { PHASES, TIMING } = require("../src/config/constants");
const { createRoomManager } = require("../src/game/roomManager");

test("creates 6-digit room codes and blocks joins once game starts", () => {
  const rm = createRoomManager();
  const { room } = rm.createRoom({ playerName: "Host", socketId: "s-1", language: "pl" });
  assert.match(room.code, /^\d{6}$/);

  const joinOk = rm.joinRoom({ code: room.code, playerName: "Guest", socketId: "s-2" });
  assert.ok(joinOk.player);

  const dup = rm.joinRoom({ code: room.code, playerName: "guest", socketId: "s-3" });
  assert.equal(dup.error, "name_taken");

  room.phase = PHASES.CIRCLE;
  const blocked = rm.joinRoom({ code: room.code, playerName: "Late", socketId: "s-4" });
  assert.equal(blocked.error, "game_already_started");
});

test("supports reconnect and migrates host after grace timeout", async () => {
  const rm = createRoomManager({ hostMigrationMs: 40 });
  const { room, player: host, playerToken: hostToken } = rm.createRoom({ playerName: "Host", socketId: "s-1" });
  const { player: guest } = rm.joinRoom({ code: room.code, playerName: "Guest", socketId: "s-2" });

  let migratedTo = null;
  rm.handleDisconnect("s-1", (r, nextHost) => {
    migratedTo = nextHost.id;
  });
  assert.equal(room.hostDisconnected, true);

  await new Promise((resolve) => setTimeout(resolve, 75));
  assert.equal(migratedTo, guest.id);
  assert.equal(room.hostId, guest.id);
  assert.equal(room.hostDisconnected, false);

  const reconnected = rm.reconnectPlayer({ code: room.code, playerToken: hostToken, socketId: "s-99" });
  assert.equal(reconnected.player.id, host.id);
  assert.equal(reconnected.player.connected, true);
  assert.equal(room.hostId, guest.id);
});

test("cleans up disconnected and hard-idle rooms and refreshes activity timestamps", () => {
  const rm = createRoomManager({ hostMigrationMs: 60000 });
  const { room: discRoom } = rm.createRoom({ playerName: "Host", socketId: "d-1" });
  const { room: openRoom } = rm.createRoom({ playerName: "Idle", socketId: "o-1" });

  discRoom.lastActivityAt = 1000;
  rm.handleDisconnect("d-1");
  assert.ok(discRoom.lastActivityAt > 1000);

  const afterDisc = discRoom.lastActivityAt;
  rm.cleanupIdleRooms(afterDisc + TIMING.ROOM_IDLE_CLEANUP_MS - 1000);
  assert.ok(rm.getRoom(discRoom.code));
  rm.cleanupIdleRooms(afterDisc + TIMING.ROOM_IDLE_CLEANUP_MS + 1000);
  assert.equal(rm.getRoom(discRoom.code), null);

  openRoom.lastActivityAt = 5000;
  rm.cleanupIdleRooms(5000 + TIMING.ROOM_IDLE_CLEANUP_MS + 1000);
  assert.ok(rm.getRoom(openRoom.code));

  rm.touchRoom(openRoom, 10000);
  rm.cleanupIdleRooms(10000 + TIMING.ROOM_MAX_IDLE_MS - 1000);
  assert.ok(rm.getRoom(openRoom.code));
  rm.cleanupIdleRooms(10000 + TIMING.ROOM_MAX_IDLE_MS + 1000);
  assert.equal(rm.getRoom(openRoom.code), null);
});

test("allows current host to transfer crown to another player in lobby", () => {
  const rm = createRoomManager();
  const { room, player: host } = rm.createRoom({ playerName: "Host", socketId: "t-1" });
  const { player: guest } = rm.joinRoom({ code: room.code, playerName: "Guest", socketId: "t-2" });

  assert.equal(rm.transferHost(room.code, guest.id, host.id).error, "not_allowed");
  const ok = rm.transferHost(room.code, host.id, guest.id);
  assert.equal(ok.ok, true);
  assert.equal(room.hostId, guest.id);
  assert.equal(ok.nextHost.id, guest.id);
});
