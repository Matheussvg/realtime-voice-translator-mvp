import { randomUUID } from "node:crypto";
import { createServer } from "node:http";
import { existsSync } from "node:fs";
import { fileURLToPath } from "node:url";
import path from "node:path";
import cors from "cors";
import express from "express";
import { Server } from "socket.io";
import { MockSttProvider } from "./adapters/stt/MockSttProvider.js";
import { MockTranslationProvider } from "./adapters/translation/MockTranslationProvider.js";
import { MockTtsProvider } from "./adapters/tts/MockTtsProvider.js";
import { env } from "./config/env.js";
import { RoomStore } from "./services/room/RoomStore.js";
import { SignalingGateway } from "./services/signaling/SignalingGateway.js";
import { TranslationPipelineService } from "./services/translation/TranslationPipelineService.js";
import { logger } from "./utils/logger.js";

const currentFilePath = fileURLToPath(import.meta.url);
const currentDirPath = path.dirname(currentFilePath);
const clientDistPath = path.resolve(currentDirPath, "../../../client/dist");

const isAllowedOrigin = (origin: string | undefined): boolean => {
  if (!origin) {
    return true;
  }

  if (env.clientUrls.length === 0) {
    return true;
  }

  return env.clientUrls.includes(origin);
};

const app = express();
app.use(
  cors({
    origin: (origin, callback) => {
      if (isAllowedOrigin(origin)) {
        callback(null, true);
        return;
      }

      callback(new Error("Origin not allowed by CORS"));
    }
  })
);
app.use(express.json());

const roomStore = new RoomStore();
const pipeline = new TranslationPipelineService(
  new MockSttProvider(),
  new MockTranslationProvider(),
  new MockTtsProvider()
);

app.get("/api/health", (_req, res) => {
  res.json({ ok: true, uptime: process.uptime() });
});

app.post("/api/rooms", (_req, res) => {
  const roomId = randomUUID().split("-")[0];
  const room = roomStore.createRoom(roomId);
  res.status(201).json({
    roomId: room.id,
    createdAt: room.createdAt
  });
});

if (existsSync(clientDistPath)) {
  app.use(express.static(clientDistPath));

  app.get("*", (req, res, next) => {
    if (req.path.startsWith("/api") || req.path.startsWith("/socket.io")) {
      next();
      return;
    }

    res.sendFile(path.join(clientDistPath, "index.html"));
  });
}

const httpServer = createServer(app);
const io = new Server(httpServer, {
  cors: {
    origin: (origin, callback) => {
      if (isAllowedOrigin(origin)) {
        callback(null, true);
        return;
      }

      callback(new Error("Origin not allowed by Socket.IO"));
    }
  }
});

const gateway = new SignalingGateway(io, roomStore, pipeline);
io.on("connection", (socket) => {
  gateway.attach(socket);
});

httpServer.listen(env.port, "0.0.0.0", () => {
  logger.info("Server started", {
    port: env.port,
    clientUrls: env.clientUrls,
    nodeEnv: env.nodeEnv,
    servingClient: existsSync(clientDistPath)
  });
});
