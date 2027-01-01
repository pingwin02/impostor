const http = require("node:http");
const path = require("node:path");
const express = require("express");
const { Server } = require("socket.io");
const { TIMING } = require("./src/config/constants");
const { createDatabase } = require("./src/db/database");
const { createRoomManager } = require("./src/game/roomManager");
const { createApiRouter } = require("./src/routes/api");
const { attachSocketHandlers } = require("./src/socket/socketHandler");

const PORT = Number(process.env.PORT) || 3000;
const DB_PATH = process.env.DB_PATH || path.join(__dirname, "data", "impostor.db");

function createApp(options = {}) {
  const db = createDatabase(options.dbPath || DB_PATH);
  const roomManager = createRoomManager(options.roomOptions);
  const app = express();
  const server = http.createServer(app);
  const io = new Server(server, {
    path: "/socket.io",
    cors: { origin: false }
  });

  app.set("trust proxy", 1);
  app.use(express.json({ limit: "64kb" }));

  const publicDir = path.join(__dirname, "public");
  app.use(express.static(publicDir));
  app.use("/api", createApiRouter(db, roomManager));

  app.get("/", (req, res) => {
    res.sendFile(path.join(publicDir, "index.html"));
  });

  attachSocketHandlers(io, roomManager, db);

  const cleanupInterval = setInterval(() => {
    roomManager.cleanupIdleRooms();
  }, TIMING.ROOM_CLEANUP_INTERVAL_MS);
  cleanupInterval.unref();

  return { app, server, io, db, roomManager, cleanupInterval };
}

async function startServer() {
  const instance = createApp();
  const plCount = instance.db.getPacks("pl").reduce((sum, pack) => sum + pack.count, 0);
  const enCount = instance.db.getPacks("en").reduce((sum, pack) => sum + pack.count, 0);
  console.info(`[words] Loaded ${plCount} PL and ${enCount} EN words.`);

  instance.server.listen(PORT, "0.0.0.0", () => {
    console.info(`Impostor server listening on port ${PORT}`);
  });
}

if (require.main === module) {
  startServer().catch((err) => {
    console.error("Failed to start Impostor server:", err);
    process.exit(1);
  });
}

module.exports = { createApp, startServer };
