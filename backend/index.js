import http from "http";
import { Server as SocketIOServer } from "socket.io";
import { config } from "./config.js";
import { connectDatabase } from "./lib/db.js";
import { createApp, initializeData } from "./app.js";
import { verifyToken } from "./lib/auth.js";
import { seedDatabase } from "./seed.js";

async function main() {
  await connectDatabase();
  await initializeData();
  if (process.env.SEED_DEMO !== "false") {
    await seedDatabase({ ifEmpty: true });
  }

  const app = createApp();
  const server = http.createServer(app);
  const io = new SocketIOServer(server, {
    cors: { origin: true, credentials: true },
  });
  app.set("io", io);

  io.use((socket, next) => {
    const token = socket.handshake.auth?.token || new URLSearchParams(socket.handshake.query || {}).get("token");
    if (!token) return next();
    try {
      const decoded = verifyToken(token);
      socket.data.userId = decoded.sub;
      socket.join(`user:${decoded.sub}`);
      next();
    } catch {
      next();
    }
  });

  io.on("connection", (socket) => {
    if (socket.data.userId) socket.join(`user:${socket.data.userId}`);
    socket.on("notification:permission", (status) => {
      socket.data.permissionStatus = status;
    });
  });

  server.listen(config.port, () => {
    console.log(`Twiller X backend listening on http://localhost:${config.port}`);
  });
}

main().catch((err) => {
  console.error("Failed to start backend:", err);
  process.exit(1);
});
