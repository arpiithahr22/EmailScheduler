import "dotenv/config";
import express from "express";
import cors from "cors";

import prisma from "./prisma";
import redis from "./redis";
import emailQueue from "./queue";
import { config } from "./config";
import emailRoutes from "./routes/emailRoutes";

const app = express();

app.use(cors({ origin: config.corsOrigin }));
app.use(express.json({ limit: "2mb" }));

app.get("/", (_req, res) => {
  res.json({ message: "ReachInbox Backend is running!" });
});

app.get("/health", async (_req, res) => {
  try {
    await prisma.$queryRaw`SELECT 1`;
    await redis.ping();
    res.json({ status: "ok" });
  } catch {
    res.status(503).json({ status: "error" });
  }
});

app.use("/api/emails", emailRoutes);

const server = app.listen(config.port, () => {
  console.log(`Server running on port ${config.port}`);
});

const shutdown = async () => {
  console.log("Shutting down server...");
  server.close();
  await emailQueue.close();
  await prisma.$disconnect();
  process.exit(0);
};

process.on("SIGINT", shutdown);
process.on("SIGTERM", shutdown);
