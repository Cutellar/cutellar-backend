import { Router, Request, Response } from "express";
import { prisma } from "../prisma.js";
import { getRedis } from "../services/cache.js";
import { sseManager } from "../services/sse.js";

const router = Router();
const startTime = Date.now();

router.get("/health", async (_req: Request, res: Response) => {
  const checks: Record<string, string> = {};

  try {
    await prisma.$queryRaw`SELECT 1`;
    checks.database = "ok";
  } catch {
    checks.database = "error";
  }

  try {
    const redis = getRedis();
    await redis.ping();
    checks.redis = "ok";
  } catch {
    checks.redis = "error";
  }

  const status = checks.database === "ok" && checks.redis === "ok" ? "healthy" : "degraded";

  res.status(status === "healthy" ? 200 : 503).json({
    status,
    uptime: Math.floor((Date.now() - startTime) / 1000),
    checks,
    timestamp: new Date().toISOString(),
  });
});

router.get("/metrics", async (_req: Request, res: Response) => {
  const [assetCount, saleCount, licenseCount, offerCount] = await Promise.all([
    prisma.asset.count(),
    prisma.sale.count(),
    prisma.license.count(),
    prisma.offer.count(),
  ]);

  const sseClients = sseManager.getClientCount();

  let redisMemory = "unknown";
  try {
    const redis = getRedis();
    const info = await redis.info("memory");
    const match = info.match(/used_memory_human:(.+)/);
    if (match) redisMemory = match[1].trim();
  } catch {
    // ignore
  }

  res.json({
    uptime: Math.floor((Date.now() - startTime) / 1000),
    metrics: {
      assets: assetCount,
      sales: saleCount,
      licenses: licenseCount,
      offers: offerCount,
      sseClients,
      redisMemory,
    },
    timestamp: new Date().toISOString(),
  });
});

export default router;
