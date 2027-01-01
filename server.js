const fs = require("node:fs");
const http = require("node:http");
const path = require("node:path");
const express = require("express");
const { Server } = require("socket.io");
const { TIMING } = require("./src/config/constants");
const { createDatabase } = require("./src/db/database");
const { createRoomManager } = require("./src/game/roomManager");
const { createApiRouter } = require("./src/routes/api");
const { attachSocketHandlers } = require("./src/socket/socketHandler");
const { renderIndexHtml } = require("./src/utils/inviteHtml");
const { VALID_CODE_RE, createOgImageGenerator } = require("./src/utils/ogImage");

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
  const indexHtmlTemplate = fs.readFileSync(path.join(publicDir, "index.html"), "utf8");
  const { renderInviteOgImage } = createOgImageGenerator(publicDir);

  app.use(express.static(publicDir, { index: false }));
  app.use("/api", createApiRouter(db, roomManager));

  app.get("/og-image/:code.png", (req, res) => {
    const code = req.params.code;
    if (!VALID_CODE_RE.test(code)) {
      return res.status(404).end();
    }
    const lang = req.query.lang === "en" ? "en" : "pl";
    const png = renderInviteOgImage(code, lang);
    res.set("Content-Type", "image/png");
    res.set("Cache-Control", "public, max-age=86400, immutable");
    return res.send(png);
  });

  app.get("/", (req, res) => {
    const code = typeof req.query.code === "string" ? req.query.code : "";
    const lang = req.query.lang === "en" ? "en" : "pl";
    const html = renderIndexHtml(indexHtmlTemplate, { code, lang });
    if (html !== indexHtmlTemplate) {
      res.set("Cache-Control", "no-cache");
    }
    res.type("html").send(html);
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
