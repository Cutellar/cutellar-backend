import { Router, Request, Response } from "express";
import { prisma } from "../prisma.js";
import { ValidationError, NotFoundError } from "../utils/errors.js";
import { sseManager } from "../services/sse.js";
import { logger } from "../utils/logger.js";
import { queryStr, queryNum, paramStr } from "../utils/query.js";

const router = Router();

router.post("/takedown", async (req: Request, res: Response) => {
  const { assetId, reporterEmail, reporterName, reason, evidenceUrls, legalBasis } = req.body;

  const errors: Record<string, string> = {};
  if (!assetId) errors.assetId = "Required";
  if (!reporterEmail) errors.reporterEmail = "Required";
  if (!reason) errors.reason = "Required";
  if (!legalBasis) errors.legalBasis = "Required";

  if (Object.keys(errors).length > 0) {
    throw new ValidationError(errors);
  }

  const asset = await prisma.asset.findUnique({
    where: { id: assetId },
  });

  if (!asset) {
    throw new NotFoundError("Asset");
  }

  const takedown = await prisma.dmcaTakedown.create({
    data: {
      assetId,
      reporterEmail,
      reporterName,
      reason,
      evidenceUrls: evidenceUrls || [],
      legalBasis,
      status: "pending",
    },
  });

  logger.info("DMCA takedown request filed", {
    takedownId: takedown.id,
    assetId,
    reporterEmail,
  });

  sseManager.broadcast("dmca_takedown", {
    takedownId: takedown.id,
    assetId,
  });

  res.status(201).json({
    id: takedown.id,
    status: takedown.status,
    message: "DMCA takedown request received. Our team will review it within 48 hours.",
  });
});

router.get("/takedowns", async (req: Request, res: Response) => {
  const page = Math.max(1, queryNum(req, "page", 1));
  const limit = Math.min(50, Math.max(1, queryNum(req, "limit", 20)));
  const skip = (page - 1) * limit;
  const status = queryStr(req, "status");

  const where: Record<string, unknown> = {};
  if (status) where.status = status;

  const [takedowns, total] = await Promise.all([
    prisma.dmcaTakedown.findMany({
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
          },
        },
      },
    }),
    prisma.dmcaTakedown.count({ where }),
  ]);

  res.json({
    data: takedowns,
    pagination: {
      page,
      limit,
      total,
      totalPages: Math.ceil(total / limit),
    },
  });
});

router.post("/takedowns/:id/resolve", async (req: Request, res: Response) => {
  const id = paramStr(req, "id");
  const { resolution, adminNotes } = req.body;

  if (!resolution) {
    throw new ValidationError({ resolution: "Required" });
  }

  const takedown = await prisma.dmcaTakedown.findUnique({
    where: { id },
  });

  if (!takedown) {
    throw new NotFoundError("DMCA takedown");
  }

  const updated = await prisma.dmcaTakedown.update({
    where: { id },
    data: {
      status: resolution,
      adminNotes,
      resolvedAt: new Date(),
    },
  });

  res.json(updated);
});

export default router;
