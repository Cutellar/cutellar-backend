import { Router, Request, Response } from "express";
import { prisma } from "../prisma.js";
import { cache } from "../services/cache.js";
import { NotFoundError } from "../utils/errors.js";
import { queryStr, queryNum, paramStr } from "../utils/query.js";

const router = Router();

router.get("/verify/:asset_id/:buyer", async (req: Request, res: Response) => {
  const asset_id = paramStr(req, "asset_id");
  const buyer = paramStr(req, "buyer");

  const cached = await cache.get("license_verify", { asset_id, buyer });
  if (cached) {
    res.json(cached);
    return;
  }

  const asset = await prisma.asset.findFirst({
    where: {
      OR: [{ id: asset_id }, { contractAssetId: asset_id }],
    },
  });

  if (!asset) {
    throw new NotFoundError("Asset");
  }

  const license = await prisma.license.findUnique({
    where: {
      assetId_buyer: {
        assetId: asset.id,
        buyer,
      },
    },
    include: {
      asset: {
        select: {
          id: true,
          title: true,
          contractAssetId: true,
          authorAddress: true,
        },
      },
    },
  });

  const result = {
    valid: !!license,
    license: license || null,
    assetId: asset.contractAssetId,
    buyer,
  };

  await cache.set("license_verify", { asset_id, buyer }, result, 120);
  res.json(result);
});

router.get("/", async (req: Request, res: Response) => {
  const page = Math.max(1, queryNum(req, "page", 1));
  const limit = Math.min(100, Math.max(1, queryNum(req, "limit", 20)));
  const skip = (page - 1) * limit;
  const buyer = queryStr(req, "buyer");
  const assetId = queryStr(req, "asset_id");

  const where: Record<string, unknown> = {};
  if (buyer) where.buyer = buyer;
  if (assetId) where.assetId = assetId;

  const [licenses, total] = await Promise.all([
    prisma.license.findMany({
      where,
      skip,
      take: limit,
      orderBy: { issuedAt: "desc" },
      include: {
        asset: {
          select: {
            id: true,
            title: true,
            contractAssetId: true,
          },
        },
      },
    }),
    prisma.license.count({ where }),
  ]);

  res.json({
    data: licenses,
    pagination: {
      page,
      limit,
      total,
      totalPages: Math.ceil(total / limit),
    },
  });
});

export default router;
