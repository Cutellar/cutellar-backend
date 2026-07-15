import { Router, Request, Response } from "express";
import { prisma } from "../prisma.js";
import { cache } from "../services/cache.js";
import { NotFoundError } from "../utils/errors.js";
import { paramStr } from "../utils/query.js";

const router = Router();

router.get("/:address", async (req: Request, res: Response) => {
  const address = paramStr(req, "address");

  const cached = await cache.get("author", { address });
  if (cached) {
    res.json(cached);
    return;
  }

  const author = await prisma.author.findUnique({
    where: { address },
    include: {
      assets: {
        orderBy: { registeredAt: "desc" },
        include: {
          _count: { select: { sales: true, licenses: true } },
        },
      },
      _count: {
        select: {
          assets: true,
        },
      },
    },
  });

  if (!author) {
    throw new NotFoundError("Author");
  }

  const authorWithRelations = author as typeof author & {
    assets: Array<{ _count: { sales: number; licenses: number } }>;
    _count: { assets: number };
  };

  const totalSales = authorWithRelations.assets.reduce((sum, asset) => sum + asset._count.sales, 0);

  const totalLicenses = authorWithRelations.assets.reduce(
    (sum, asset) => sum + asset._count.licenses,
    0
  );

  const result = {
    ...authorWithRelations,
    stats: {
      totalAssets: authorWithRelations._count.assets,
      totalSales,
      totalLicenses,
    },
  };

  await cache.set("author", { address }, result, 120);
  res.json(result);
});

export default router;
