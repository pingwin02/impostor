const gameEngine = require("../game/gameEngine");

function attachSocketHandlers(io, roomManager, db) {
  function broadcastRoom(room) {
    if (!room) {
      return;
    }
    const now = Date.now();
    for (const player of room.players) {
      if (player.socketId) {
        io.to(player.socketId).emit("room:state", gameEngine.buildClientState(room, player.id, now));
      }
    }
  }

  function broadcastActivity(room) {
    roomManager.touchRoom(room);
    broadcastRoom(room);
  }

  function handleVoteTimeout(code) {
    const room = roomManager.getRoom(code);
    if (!room) {
      return;
    }
    const res = gameEngine.finalizeVoting(room, db, handleRevengeTimeout);
    if (res.ok) {
      broadcastRoom(room);
    }
  }

  function handleRevengeTimeout(code) {
    const room = roomManager.getRoom(code);
    if (!room) {
      return;
    }
    const res = gameEngine.timeoutRevenge(room, db);
    if (res.ok) {
      broadcastRoom(room);
    }
  }

  function emitHostMigrated(room, nextHost) {
    for (const player of room.players) {
      if (player.socketId) {
        io.to(player.socketId).emit("room:notice", {
          type: "host_migrated",
          hostId: nextHost.id,
          hostName: nextHost.name
        });
      }
    }
    broadcastRoom(room);
  }

  io.on("connection", (socket) => {
    socket.on("room:create", (payload, ack) => {
      const reply = typeof ack === "function" ? ack : () => {};
      const data = payload || {};
      const result = roomManager.createRoom({
        playerName: data.playerName,
        socketId: socket.id,
        language: data.language
      });
      if (result.error) {
        return reply({ error: result.error });
      }
      broadcastRoom(result.room);
      return reply({
        ok: true,
        code: result.room.code,
        playerToken: result.playerToken,
        playerId: result.player.id
      });
    });

    socket.on("room:join", (payload, ack) => {
      const reply = typeof ack === "function" ? ack : () => {};
      const data = payload || {};
      const result = roomManager.joinRoom({
        code: data.code,
        playerName: data.playerName,
        socketId: socket.id
      });
      if (result.error) {
        return reply({ error: result.error });
      }
      for (const player of result.room.players) {
        if (player.socketId && player.id !== result.player.id) {
          io.to(player.socketId).emit("room:notice", {
            type: "player_joined",
            playerName: result.player.name
          });
        }
      }
      broadcastRoom(result.room);
      return reply({
        ok: true,
        code: result.room.code,
        playerToken: result.playerToken,
        playerId: result.player.id
      });
    });

    socket.on("room:reconnect", (payload, ack) => {
      const reply = typeof ack === "function" ? ack : () => {};
      const data = payload || {};
      const result = roomManager.reconnectPlayer({
        code: data.code,
        playerToken: data.playerToken,
        socketId: socket.id
      });
      if (result.error) {
        return reply({ error: result.error });
      }
      broadcastRoom(result.room);
      return reply({
        ok: true,
        code: result.room.code,
        playerId: result.player.id
      });
    });

    socket.on("room:leave", (ack) => {
      const reply = typeof ack === "function" ? ack : () => {};
      const result = roomManager.leaveRoom(socket.id, emitHostMigrated);
      if (result && result.room) {
        if (result.removed) {
          gameEngine.handlePlayerLeft(result.room, result.removed.id, db);
          for (const player of result.room.players) {
            if (player.socketId) {
              io.to(player.socketId).emit("room:notice", {
                type: "player_left",
                playerName: result.removed.name
              });
            }
          }
        }
        broadcastRoom(result.room);
      }
      reply({ ok: true });
    });

    socket.on("room:kick", (payload, ack) => {
      const reply = typeof ack === "function" ? ack : () => {};
      const ctx = roomManager.getBySocket(socket.id);
      if (!ctx) {
        return reply({ error: "not_in_room" });
      }
      const res = roomManager.kickPlayer(ctx.room.code, ctx.player.id, payload?.targetId);
      if (res.error) {
        return reply({ error: res.error });
      }
      if (res.kicked.socketId) {
        io.to(res.kicked.socketId).emit("room:kicked");
      }
      for (const player of res.room.players) {
        if (player.socketId) {
          io.to(player.socketId).emit("room:notice", {
            type: "player_left",
            playerName: res.kicked.name
          });
        }
      }
      broadcastRoom(res.room);
      return reply({ ok: true });
    });

    socket.on("room:transferHost", (payload, ack) => {
      const reply = typeof ack === "function" ? ack : () => {};
      const ctx = roomManager.getBySocket(socket.id);
      if (!ctx) {
        return reply({ error: "not_in_room" });
      }
      const res = roomManager.transferHost(ctx.room.code, ctx.player.id, payload?.targetId);
      if (res.error) {
        return reply({ error: res.error });
      }
      emitHostMigrated(res.room, res.nextHost);
      return reply({ ok: true });
    });

    socket.on("room:settings", (patch, ack) => {
      const reply = typeof ack === "function" ? ack : () => {};
      const ctx = roomManager.getBySocket(socket.id);
      if (!ctx) {
        return reply({ error: "not_in_room" });
      }
      const res = roomManager.updateSettings(ctx.room.code, ctx.player.id, patch || {});
      if (res.error) {
        return reply({ error: res.error });
      }
      broadcastRoom(res.room);
      return reply({ ok: true });
    });

    socket.on("game:start", (ack) => {
      const reply = typeof ack === "function" ? ack : () => {};
      const ctx = roomManager.getBySocket(socket.id);
      if (!ctx || ctx.room.hostId !== ctx.player.id) {
        return reply({ error: "not_allowed" });
      }
      const res = gameEngine.startGame(ctx.room, db);
      if (res.error) {
        return reply({ error: res.error });
      }
      broadcastActivity(ctx.room);
      return reply({ ok: true });
    });

    socket.on("game:startDiscussion", (ack) => {
      const reply = typeof ack === "function" ? ack : () => {};
      const ctx = roomManager.getBySocket(socket.id);
      if (!ctx || ctx.room.hostId !== ctx.player.id) {
        return reply({ error: "not_allowed" });
      }
      const res = gameEngine.startDiscussion(ctx.room);
      if (res.error) {
        return reply({ error: res.error });
      }
      broadcastActivity(ctx.room);
      return reply({ ok: true });
    });

    socket.on("game:startVoting", (ack) => {
      const reply = typeof ack === "function" ? ack : () => {};
      const ctx = roomManager.getBySocket(socket.id);
      if (!ctx || ctx.room.hostId !== ctx.player.id) {
        return reply({ error: "not_allowed" });
      }
      const res = gameEngine.startVoting(ctx.room, handleVoteTimeout);
      if (res.error) {
        return reply({ error: res.error });
      }
      broadcastActivity(ctx.room);
      return reply({ ok: true });
    });

    socket.on("game:vote", (payload, ack) => {
      const reply = typeof ack === "function" ? ack : () => {};
      const ctx = roomManager.getBySocket(socket.id);
      if (!ctx) {
        return reply({ error: "not_in_room" });
      }
      const res = gameEngine.castVote(ctx.room, ctx.player.id, payload?.targetId);
      if (res.error) {
        return reply({ error: res.error });
      }
      if (res.allVoted) {
        gameEngine.finalizeVoting(ctx.room, db, handleRevengeTimeout);
      }
      broadcastActivity(ctx.room);
      return reply({ ok: true });
    });

    socket.on("game:nextRound", (ack) => {
      const reply = typeof ack === "function" ? ack : () => {};
      const ctx = roomManager.getBySocket(socket.id);
      if (!ctx || ctx.room.hostId !== ctx.player.id) {
        return reply({ error: "not_allowed" });
      }
      const res = gameEngine.startNextRound(ctx.room, db);
      if (res.error) {
        return reply({ error: res.error });
      }
      broadcastActivity(ctx.room);
      return reply({ ok: true });
    });

    socket.on("game:impostorGuessed", (payload, ack) => {
      const reply = typeof ack === "function" ? ack : () => {};
      const ctx = roomManager.getBySocket(socket.id);
      if (!ctx || ctx.room.hostId !== ctx.player.id) {
        return reply({ error: "not_allowed" });
      }
      const res = gameEngine.impostorGuessedWord(ctx.room, payload?.impostorId, db);
      if (res.error) {
        return reply({ error: res.error });
      }
      broadcastActivity(ctx.room);
      return reply({ ok: true });
    });

    socket.on("game:revengeGuess", (payload, ack) => {
      const reply = typeof ack === "function" ? ack : () => {};
      const ctx = roomManager.getBySocket(socket.id);
      if (!ctx) {
        return reply({ error: "not_in_room" });
      }
      const res = gameEngine.submitRevengeGuess(ctx.room, ctx.player.id, payload?.targetId, db);
      if (res.error) {
        return reply({ error: res.error });
      }
      broadcastActivity(ctx.room);
      return reply({ ok: true });
    });

    socket.on("game:inquisition", (payload, ack) => {
      const reply = typeof ack === "function" ? ack : () => {};
      const ctx = roomManager.getBySocket(socket.id);
      if (!ctx) {
        return reply({ error: "not_in_room" });
      }
      const res = gameEngine.triggerInquisition(ctx.room, ctx.player.id, payload?.targetId);
      if (res.error) {
        return reply({ error: res.error });
      }
      broadcastActivity(ctx.room);
      return reply({ ok: true });
    });

    socket.on("game:objection", (ack) => {
      const reply = typeof ack === "function" ? ack : () => {};
      const ctx = roomManager.getBySocket(socket.id);
      if (!ctx) {
        return reply({ error: "not_in_room" });
      }
      const res = gameEngine.triggerObjection(ctx.room, ctx.player.id);
      if (res.error) {
        return reply({ error: res.error });
      }
      broadcastActivity(ctx.room);
      return reply({ ok: true });
    });

    socket.on("game:addNote", (payload, ack) => {
      const reply = typeof ack === "function" ? ack : () => {};
      const ctx = roomManager.getBySocket(socket.id);
      if (!ctx) {
        return reply({ error: "not_in_room" });
      }
      const res = gameEngine.addPlayerNote(ctx.room, ctx.player.id, payload?.targetName, payload?.text);
      if (res.error) {
        return reply({ error: res.error });
      }
      gameEngine.checkImpostorClueGuess(ctx.room, ctx.player.id, payload?.text, db);
      broadcastActivity(ctx.room);
      return reply({ ok: true });
    });

    socket.on("game:deleteNote", (payload, ack) => {
      const reply = typeof ack === "function" ? ack : () => {};
      const ctx = roomManager.getBySocket(socket.id);
      if (!ctx) {
        return reply({ error: "not_in_room" });
      }
      const res = gameEngine.deletePlayerNote(ctx.room, ctx.player.id, payload?.noteId, payload?.targetPlayerId);
      if (res.error) {
        return reply({ error: res.error });
      }
      broadcastActivity(ctx.room);
      return reply({ ok: true });
    });

    socket.on("game:editNote", (payload, ack) => {
      const reply = typeof ack === "function" ? ack : () => {};
      const ctx = roomManager.getBySocket(socket.id);
      if (!ctx) {
        return reply({ error: "not_in_room" });
      }
      const res = gameEngine.updatePlayerNote(
        ctx.room,
        ctx.player.id,
        payload?.targetPlayerId,
        payload?.round,
        payload?.noteId,
        payload?.text
      );
      if (res.error) {
        return reply({ error: res.error });
      }
      gameEngine.checkImpostorClueGuess(ctx.room, payload?.targetPlayerId, payload?.text, db);
      broadcastActivity(ctx.room);
      return reply({ ok: true });
    });

    socket.on("game:backToLobby", (ack) => {
      const reply = typeof ack === "function" ? ack : () => {};
      const ctx = roomManager.getBySocket(socket.id);
      if (!ctx || ctx.room.hostId !== ctx.player.id) {
        return reply({ error: "not_allowed" });
      }
      const res = gameEngine.returnToLobby(ctx.room);
      if (res.error) {
        return reply({ error: res.error });
      }
      broadcastActivity(ctx.room);
      return reply({ ok: true });
    });

    socket.on("disconnect", () => {
      const result = roomManager.handleDisconnect(socket.id, emitHostMigrated);
      if (result && result.room) {
        broadcastRoom(result.room);
      }
    });
  });
}

module.exports = { attachSocketHandlers };
