import * as StellarSdk from "@stellar/stellar-sdk";
import { config } from "../config.js";
import { prisma } from "../prisma.js";
import { logger } from "../utils/logger.js";

const server = new StellarSdk.rpc.Server(config.stellarRpcUrl);

async function getSyncState(): Promise<{
  lastLedger: number;
  lastLedgerHash: string | null;
}> {
  const state = await prisma.syncState.findUnique({
    where: { id: "main" },
  });
  return {
    lastLedger: state?.lastLedger ?? 0,
    lastLedgerHash: state?.lastLedgerHash ?? null,
  };
}

async function updateSyncState(ledger: number, ledgerHash: string): Promise<void> {
  await prisma.syncState.upsert({
    where: { id: "main" },
    create: { id: "main", lastLedger: ledger, lastLedgerHash: ledgerHash },
    update: { lastLedger: ledger, lastLedgerHash: ledgerHash },
  });
}

function extractScValString(val: StellarSdk.xdr.ScVal | undefined): string {
  if (!val) return "";
  try {
    if (val.switch().name === "scvBytes") {
      const bytes = val.bytes();
      return Buffer.from(bytes).toString("utf-8");
    }
    if (val.switch().name === "scvString") {
      return val.str().toString();
    }
    if (val.switch().name === "scvAddress") {
      const addr = val.address();
      return addr.toString();
    }
  } catch {
    // fallback
  }
  return val.toXDR("base64");
}

async function processEvent(event: StellarSdk.rpc.Api.EventResponse) {
  try {
    const txHash = event.txHash;
    const ledger = event.ledger;
    const topics = event.topic;

    if (!topics || topics.length === 0) return;

    const eventName = extractScValString(topics[0]);

    switch (eventName) {
      case "asset_registered": {
        const assetId = extractScValString(topics[1]);
        const authorAddress = extractScValString(topics[2]);
        const title = extractScValString(topics[3]);
        const metadataUrl = event.value ? extractScValString(event.value) : "";

        await prisma.asset.upsert({
          where: { contractAssetId: assetId },
          create: {
            contractAssetId: assetId,
            authorAddress,
            title,
            metadataUrl,
            registeredAt: new Date(),
          },
          update: {
            title,
            metadataUrl,
          },
        });

        await prisma.author.upsert({
          where: { address: authorAddress },
          create: { address: authorAddress },
          update: {},
        });

        break;
      }

      case "asset_sold": {
        const assetId = extractScValString(topics[1]);
        const buyer = extractScValString(topics[2]);
        const price = extractScValString(event.value);

        const asset = await prisma.asset.findUnique({
          where: { contractAssetId: assetId },
        });

        if (asset) {
          await prisma.sale.create({
            data: {
              assetId: asset.id,
              buyer,
              priceStroops: BigInt(price || "0"),
              txHash,
              ledger,
              soldAt: new Date(),
            },
          });
        }

        break;
      }

      case "license_issued": {
        const assetId = extractScValString(topics[1]);
        const buyer = extractScValString(topics[2]);
        const licenseType = extractScValString(topics[3]);

        const asset = await prisma.asset.findUnique({
          where: { contractAssetId: assetId },
        });

        if (asset) {
          await prisma.license.upsert({
            where: {
              assetId_buyer: { assetId: asset.id, buyer },
            },
            create: {
              assetId: asset.id,
              buyer,
              licenseType,
              issuedAt: new Date(),
            },
            update: {
              licenseType,
            },
          });
        }

        break;
      }

      case "royalty_paid": {
        const assetId = extractScValString(topics[1]);
        const amount = extractScValString(event.value);

        const asset = await prisma.asset.findUnique({
          where: { contractAssetId: assetId },
        });

        if (asset) {
          await prisma.royaltyPayout.create({
            data: {
              assetId: asset.id,
              amountStroops: BigInt(amount || "0"),
              txHash,
              ledger,
              paidAt: new Date(),
            },
          });
        }

        break;
      }

      default:
        logger.debug("Unknown event topic", { eventName });
    }
  } catch (err) {
    logger.error("Error processing event", {
      txHash: event.txHash,
      error: (err as Error).message,
    });
  }
}

export const stellarService = {
  async pollEvents() {
    try {
      const { lastLedger, lastLedgerHash } = await getSyncState();

      const latestLedgerInfo = await server.getLatestLedger();
      const currentLedger = latestLedgerInfo.sequence;

      if (currentLedger <= lastLedger) {
        return;
      }

      if (lastLedgerHash && lastLedger > 0) {
        try {
          const ledgerResponse = await server.getLedgers({
            startLedger: lastLedger,
            pagination: { limit: 1 },
          });
          const ledgerData = ledgerResponse.ledgers[0];
          if (ledgerData && ledgerData.hash !== lastLedgerHash) {
            logger.warn("Possible ledger reorg detected", {
              expected: lastLedgerHash,
              actual: ledgerData.hash,
            });
            await prisma.syncState.update({
              where: { id: "main" },
              data: { lastLedger: Math.max(0, lastLedger - 100) },
            });
            return;
          }
        } catch {
          // ledger may not be available yet
        }
      }

      const endLedger = Math.min(currentLedger, lastLedger + 100);
      const events = await server.getEvents({
        startLedger: lastLedger + 1,
        endLedger,
        filters: [
          {
            type: "contract",
            contractIds: [config.stellarContractId],
          },
        ],
      });

      for (const event of events.events) {
        await processEvent(event as StellarSdk.rpc.Api.EventResponse);
      }

      const latestProcessedLedger = events.latestLedger || endLedger;

      let latestHash = "";
      try {
        const ledgerResponse = await server.getLedgers({
          startLedger: latestProcessedLedger,
          pagination: { limit: 1 },
        });
        if (ledgerResponse.ledgers.length > 0) {
          latestHash = ledgerResponse.ledgers[0].hash;
        }
      } catch {
        latestHash = `simulated-${latestProcessedLedger}`;
      }

      await updateSyncState(latestProcessedLedger, latestHash);

      if (events.events.length > 0) {
        logger.info("Synced events", {
          from: lastLedger + 1,
          to: latestProcessedLedger,
          count: events.events.length,
        });
      }
    } catch (err) {
      logger.error("Stellar sync error", { error: (err as Error).message });
    }
  },
};
