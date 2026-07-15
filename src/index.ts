import { createApp } from "./app.js";
import { config } from "./config.js";
import { prisma } from "./prisma.js";
import { cache, getRedis } from "./services/cache.js";
import { stellarService } from "./services/stellar.js";
import { logger } from "./utils/logger.js";

async function main() {
  logger.info("Starting Cutellar backend", {
    env: config.nodeEnv,
    port: config.port,
  });

  try {
    await prisma.$connect();
    logger.info("Database connected");
  } catch (err) {
    logger.error("Database connection failed", {
      error: (err as Error).message,
    });
    process.exit(1);
  }

  try {
    getRedis();
    logger.info("Redis connected");
  } catch (err) {
    logger.warn("Redis connection failed, continuing without cache", {
      error: (err as Error).message,
    });
  }

  const app = createApp();

  const syncInterval = setInterval(() => {
    stellarService.pollEvents();
  }, config.stellarSyncInterval);

  stellarService.pollEvents();

  const server = app.listen(config.port, () => {
    logger.info("Server listening", { port: config.port });
  });

  const shutdown = async (signal: string) => {
    logger.info("Shutting down", { signal });
    clearInterval(syncInterval);
    server.close();
    await prisma.$disconnect();
    await cache.disconnect();
    process.exit(0);
  };

  process.on("SIGTERM", () => shutdown("SIGTERM"));
  process.on("SIGINT", () => shutdown("SIGINT"));
}

main().catch((err) => {
  logger.error("Fatal error", { error: (err as Error).message });
  process.exit(1);
});
