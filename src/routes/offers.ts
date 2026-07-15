import { Router, Request, Response } from "express";
import { prisma } from "../prisma.js";
import { NotFoundError, ValidationError, ForbiddenError } from "../utils/errors.js";
import { sseManager } from "../services/sse.js";
import { queryStr, queryNum, paramStr } from "../utils/query.js";

const router = Router();

router.get("/", async (req: Request, res: Response) => {
  const page = Math.max(1, queryNum(req, "page", 1));
  const limit = Math.min(100, Math.max(1, queryNum(req, "limit", 20)));
  const skip = (page - 1) * limit;
  const assetId = queryStr(req, "asset_id");
  const buyer = queryStr(req, "buyer");
  const status = queryStr(req, "status");

  const where: Record<string, unknown> = {};
  if (assetId) where.assetId = assetId;
  if (buyer) where.buyer = buyer;
  if (status) where.status = status;

  const [offers, total] = await Promise.all([
    prisma.offer.findMany({
      where,
      skip,
      take: limit,
      orderBy: { createdAt: "desc" },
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
    prisma.offer.count({ where }),
  ]);

  res.json({
    data: offers,
    pagination: {
      page,
      limit,
      total,
      totalPages: Math.ceil(total / limit),
    },
  });
});

router.post("/", async (req: Request, res: Response) => {
  const { assetId, buyer, amountStroops, message } = req.body;

  const errors: Record<string, string> = {};
  if (!assetId) errors.assetId = "Required";
  if (!buyer) errors.buyer = "Required";
  if (!amountStroops) errors.amountStroops = "Required";

  if (Object.keys(errors).length > 0) {
    throw new ValidationError(errors);
  }

  const asset = await prisma.asset.findUnique({
    where: { id: assetId },
  });

  if (!asset) {
    throw new NotFoundError("Asset");
  }

  const offer = await prisma.offer.create({
    data: {
      assetId,
      buyer,
      amountStroops: BigInt(amountStroops),
      message,
      status: "pending",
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

  sseManager.broadcast("offer_created", {
    assetId,
    offerId: offer.id,
    buyer,
    amountStroops,
  });

  res.status(201).json(offer);
});

router.post("/:id/accept", async (req: Request, res: Response) => {
  const id = paramStr(req, "id");

  const offer = await prisma.offer.findUnique({
    where: { id },
    include: { asset: true },
  });

  if (!offer) {
    throw new NotFoundError("Offer");
  }

  if (offer.status !== "pending") {
    throw new ForbiddenError(`Cannot accept offer in status: ${offer.status}`);
  }

  const updated = await prisma.offer.update({
    where: { id },
    data: { status: "accepted", respondedAt: new Date() },
  });

  sseManager.broadcast("offer_accepted", {
    assetId: offer.assetId,
    offerId: id,
    buyer: offer.buyer,
  });

  res.json(updated);
});

router.post("/:id/reject", async (req: Request, res: Response) => {
  const id = paramStr(req, "id");

  const offer = await prisma.offer.findUnique({
    where: { id },
  });

  if (!offer) {
    throw new NotFoundError("Offer");
  }

  if (offer.status !== "pending") {
    throw new ForbiddenError(`Cannot reject offer in status: ${offer.status}`);
  }

  const updated = await prisma.offer.update({
    where: { id },
    data: { status: "rejected", respondedAt: new Date() },
  });

  res.json(updated);
});

router.post("/:id/counter", async (req: Request, res: Response) => {
  const id = paramStr(req, "id");
  const { amountStroops } = req.body;

  if (!amountStroops) {
    throw new ValidationError({ amountStroops: "Required" });
  }

  const offer = await prisma.offer.findUnique({
    where: { id },
  });

  if (!offer) {
    throw new NotFoundError("Offer");
  }

  if (offer.status !== "pending" && offer.status !== "countered") {
    throw new ForbiddenError(`Cannot counter offer in status: ${offer.status}`);
  }

  const updated = await prisma.offer.update({
    where: { id },
    data: {
      status: "countered",
      counterAmountStroops: BigInt(amountStroops),
      respondedAt: new Date(),
    },
  });

  sseManager.broadcast("offer_countered", {
    assetId: offer.assetId,
    offerId: id,
    counterAmount: amountStroops,
  });

  res.json(updated);
});

export default router;
