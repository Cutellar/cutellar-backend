import { Router, Request, Response } from "express";
import { prisma } from "../prisma.js";
import { cache } from "../services/cache.js";
import { NotFoundError, ValidationError } from "../utils/errors.js";
import { queryStr, queryNum, paramStr } from "../utils/query.js";

const router = Router();

router.get("/", async (req: Request, res: Response) => {
  const queryParams = {
    page: queryStr(req, "page", "1"),
    limit: queryStr(req, "limit", "20"),
    category: queryStr(req, "category", ""),
    author: queryStr(req, "author", ""),
    search: queryStr(req, "search", ""),
  };

  const cached = await cache.get("assets", queryParams);
  if (cached) {
    res.json(cached);
    return;
  }

  const page = Math.max(1, queryNum(req, "page", 1));
  const limit = Math.min(100, Math.max(1, queryNum(req, "limit", 20)));
  const skip = (page - 1) * limit;
  const category = queryStr(req, "category");
  const author = queryStr(req, "author");
  const search = queryStr(req, "search");

  const where: Record<string, unknown> = {};
  if (category) where.category = category;
  if (author) where.authorAddress = author;
  if (search) {
    where.OR = [
      { title: { contains: search, mode: "insensitive" } },
      { description: { contains: search, mode: "insensitive" } },
    ];
  }

  const [assets, total] = await Promise.all([
    prisma.asset.findMany({
      where,
      skip,
      take: limit,
      orderBy: { registeredAt: "desc" },
      include: {
        author: {
          select: { address: true, displayName: true, avatarUrl: true },
        },
        _count: { select: { sales: true, licenses: true } },
      },
    }),
    prisma.asset.count({ where }),
  ]);

  const result = {
    data: assets,
    pagination: {
      page,
      limit,
      total,
      totalPages: Math.ceil(total / limit),
    },
  };

  await cache.set("assets", queryParams, result, 30);
  res.json(result);
});

router.get("/:id", async (req: Request, res: Response) => {
  const id = paramStr(req, "id");

  const cached = await cache.get("asset", { id });
  if (cached) {
    res.json(cached);
    return;
  }

  const asset = await prisma.asset.findUnique({
    where: { id },
    include: {
      author: true,
      sales: {
        orderBy: { soldAt: "desc" },
        take: 10,
      },
      licenses: {
        orderBy: { issuedAt: "desc" },
        take: 10,
      },
      royaltyPayouts: {
        orderBy: { paidAt: "desc" },
        take: 10,
      },
      offers: {
        orderBy: { createdAt: "desc" },
        take: 5,
      },
    },
  });

  if (!asset) {
    throw new NotFoundError("Asset");
  }

  await cache.set("asset", { id }, asset, 60);
  res.json(asset);
});

router.post("/", async (req: Request, res: Response) => {
  const {
    contractAssetId,
    authorAddress,
    title,
    description,
    category,
    priceStroops,
    metadataUrl,
    thumbnailUrl,
  } = req.body;

  const errors: Record<string, string> = {};
  if (!contractAssetId) errors.contractAssetId = "Required";
  if (!authorAddress) errors.authorAddress = "Required";
  if (!title) errors.title = "Required";

  if (Object.keys(errors).length > 0) {
    throw new ValidationError(errors);
  }

  const existing = await prisma.asset.findUnique({
    where: { contractAssetId },
  });
  if (existing) {
    res.status(409).json({ error: "Asset already exists" });
    return;
  }

  await prisma.author.upsert({
    where: { address: authorAddress },
    create: { address: authorAddress },
    update: {},
  });

  const asset = await prisma.asset.create({
    data: {
      contractAssetId,
      authorAddress,
      title,
      description,
      category,
      priceStroops: priceStroops ? BigInt(priceStroops) : null,
      metadataUrl,
      thumbnailUrl,
    },
    include: {
      author: {
        select: { address: true, displayName: true, avatarUrl: true },
      },
    },
  });

  await cache.invalidatePattern("assets");

  res.status(201).json(asset);
});

export default router;
