import { stellarService } from "../services/stellar.js";
import { logger } from "../utils/logger.js";
import { config } from "../config.js";

async function runSyncJob() {
  logger.info("Starting sync job", {
    interval: config.stellarSyncInterval,
  });

  const interval = setInterval(async () => {
    try {
      await stellarService.pollEvents();
    } catch (err) {
      logger.error("Sync job error", { error: (err as Error).message });
    }
  }, config.stellarSyncInterval);

  process.on("SIGTERM", () => {
    logger.info("Sync job shutting down");
    clearInterval(interval);
  });

  process.on("SIGINT", () => {
    logger.info("Sync job shutting down");
    clearInterval(interval);
  });
}

runSyncJob();
