import dotenv from "dotenv";
import { z } from "zod";

dotenv.config();

const envSchema = z.object({
  NODE_ENV: z.enum(["development", "production", "test"]).default("development"),
  PORT: z.coerce.number().default(3000),

  DATABASE_URL: z.string(),
  REDIS_URL: z.string().default("redis://localhost:6379"),

  STELLAR_NETWORK: z.enum(["testnet", "mainnet"]).default("testnet"),
  STELLAR_RPC_URL: z.string().default("https://soroban-testnet.stellar.org"),
  STELLAR_CONTRACT_ID: z.string(),
  STELLAR_SYNC_INTERVAL: z.coerce.number().default(5000),

  PINATA_API_KEY: z.string().default(""),
  PINATA_API_SECRET: z.string().default(""),
  PINATA_JWT: z.string().default(""),
  PINATA_GATEWAY_URL: z.string().default("https://gateway.pinata.cloud/ipfs"),

  R2_ACCOUNT_ID: z.string().default(""),
  R2_ACCESS_KEY_ID: z.string().default(""),
  R2_SECRET_ACCESS_KEY: z.string().default(""),
  R2_BUCKET_NAME: z.string().default("cutellar-assets"),
  R2_PUBLIC_URL: z.string().default(""),

  STRIPE_SECRET_KEY: z.string().default(""),
  STRIPE_WEBHOOK_SECRET: z.string().default(""),
  STRIPE_CONNECT_ACCOUNT_ID: z.string().default(""),

  CORS_ORIGINS: z.string().default("http://localhost:5173"),
  RATE_LIMIT_WINDOW_MS: z.coerce.number().default(60000),
  RATE_LIMIT_MAX_REQUESTS: z.coerce.number().default(100),
  LOG_LEVEL: z.enum(["debug", "info", "warn", "error"]).default("info"),

  LARGE_FILE_THRESHOLD_BYTES: z.coerce.number().default(104857600),
});

const parsed = envSchema.safeParse(process.env);

if (!parsed.success) {
  console.error("Invalid environment variables:");
  for (const issue of parsed.error.issues) {
    console.error(`  ${issue.path.join(".")}: ${issue.message}`);
  }
  process.exit(1);
}

const env = parsed.data;

export const config = {
  nodeEnv: env.NODE_ENV,
  port: env.PORT,
  databaseUrl: env.DATABASE_URL,
  redisUrl: env.REDIS_URL,
  stellarNetwork: env.STELLAR_NETWORK,
  stellarRpcUrl: env.STELLAR_RPC_URL,
  stellarContractId: env.STELLAR_CONTRACT_ID,
  stellarSyncInterval: env.STELLAR_SYNC_INTERVAL,
  pinataApiKey: env.PINATA_API_KEY,
  pinataApiSecret: env.PINATA_API_SECRET,
  pinataJwt: env.PINATA_JWT,
  pinataGatewayUrl: env.PINATA_GATEWAY_URL,
  r2AccountId: env.R2_ACCOUNT_ID,
  r2AccessKeyId: env.R2_ACCESS_KEY_ID,
  r2SecretAccessKey: env.R2_SECRET_ACCESS_KEY,
  r2BucketName: env.R2_BUCKET_NAME,
  r2PublicUrl: env.R2_PUBLIC_URL,
  stripeSecretKey: env.STRIPE_SECRET_KEY,
  stripeWebhookSecret: env.STRIPE_WEBHOOK_SECRET,
  stripeConnectAccountId: env.STRIPE_CONNECT_ACCOUNT_ID,
  corsOrigins: env.CORS_ORIGINS,
  rateLimitWindowMs: env.RATE_LIMIT_WINDOW_MS,
  rateLimitMaxRequests: env.RATE_LIMIT_MAX_REQUESTS,
  logLevel: env.LOG_LEVEL,
  largeFileThresholdBytes: env.LARGE_FILE_THRESHOLD_BYTES,
} as const;

export type Config = typeof config;
