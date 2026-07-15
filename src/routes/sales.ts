import { Router, Request, Response } from "express";
import { prisma } from "../prisma.js";
import { cache } from "../services/cache.js";
import { queryStr, queryNum } from "../utils/query.js";

const router = Router();

router.get("/", async (req: Request, res: Response) => {
  const queryParams = {
    page: queryStr(req, "page", "1"),
    limit: queryStr(req, "limit", "20"),
    asset_id: queryStr(req, "asset_id", ""),
    buyer: queryStr(req, "buyer", ""),
  };

  const cached = await cache.get("sales", queryParams);
  if (cached) {
    res.json(cached);
    return;
  }

  const page = Math.max(1, queryNum(req, "page", 1));
  const limit = Math.min(100, Math.max(1, queryNum(req, "limit", 20)));
  const skip = (page - 1) * limit;
  const assetId = queryStr(req, "asset_id");
  const buyer = queryStr(req, "buyer");

  const where: Record<string, unknown> = {};
  if (assetId) where.assetId = assetId;
  if (buyer) where.buyer = buyer;

  const [sales, total] = await Promise.all([
    prisma.sale.findMany({
      where,
      skip,
      take: limit,
      orderBy: { soldAt: "desc" },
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
    }),
    prisma.sale.count({ where }),
  ]);

  const result = {
    data: sales,
    pagination: {
      page,
      limit,
      total,
      totalPages: Math.ceil(total / limit),
    },
  };

  await cache.set("sales", queryParams, result, 30);
  res.json(result);
});

export default router;
