import { Redis } from "ioredis";
import { config } from "../config.js";
import { logger } from "../utils/logger.js";

let client: Redis | null = null;

export function getRedis(): Redis {
  if (!client) {
    client = new Redis(config.redisUrl, {
      maxRetriesPerRequest: 3,
      retryStrategy(times) {
        const delay = Math.min(times * 200, 2000);
        return delay;
      },
    });

    client.on("error", (err) => {
      logger.error("Redis connection error", { message: err.message });
    });

    client.on("connect", () => {
      logger.info("Redis connected");
    });
  }
  return client;
}

const PREFIX = "cutellar";

function buildKey(endpoint: string, params: Record<string, string>): string {
  const paramStr = Object.entries(params)
    .sort(([a], [b]) => a.localeCompare(b))
    .map(([k, v]) => `${k}:${v}`)
    .join("|");
  return `${PREFIX}:${endpoint}:${paramStr}`;
}

export const cache = {
  async get<T>(endpoint: string, params: Record<string, string>): Promise<T | null> {
    try {
      const redis = getRedis();
      const key = buildKey(endpoint, params);
      const data = await redis.get(key);
      if (!data) return null;
      return JSON.parse(data) as T;
    } catch (err) {
      logger.warn("Cache get error", { endpoint, error: (err as Error).message });
      return null;
    }
  },

  async set(
    endpoint: string,
    params: Record<string, string>,
    data: unknown,
    ttlSeconds: number
  ): Promise<void> {
    try {
      const redis = getRedis();
      const key = buildKey(endpoint, params);
      await redis.setex(key, ttlSeconds, JSON.stringify(data));
    } catch (err) {
      logger.warn("Cache set error", { endpoint, error: (err as Error).message });
    }
  },

  async invalidatePattern(pattern: string): Promise<void> {
    try {
      const redis = getRedis();
      const keys = await redis.keys(`${PREFIX}:${pattern}:*`);
      if (keys.length > 0) {
        await redis.del(...keys);
      }
    } catch (err) {
      logger.warn("Cache invalidation error", { pattern, error: (err as Error).message });
    }
  },

  async invalidateAll(): Promise<void> {
    try {
      const redis = getRedis();
      const keys = await redis.keys(`${PREFIX}:*`);
      if (keys.length > 0) {
        await redis.del(...keys);
      }
    } catch (err) {
      logger.warn("Cache invalidateAll error", { error: (err as Error).message });
    }
  },

  async disconnect(): Promise<void> {
    if (client) {
      await client.quit();
      client = null;
    }
  },
};
