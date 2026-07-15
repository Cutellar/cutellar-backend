import { PrismaClient } from "@prisma/client";
import { PrismaPg } from "@prisma/adapter-pg";
import { config } from "./config.js";

const adapter = new PrismaPg(config.databaseUrl);

export const prisma = new PrismaClient({
  adapter,
  log: config.nodeEnv === "development" ? ["query", "error", "warn"] : ["error"],
});
