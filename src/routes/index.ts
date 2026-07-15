import { Router } from "express";
import healthRoutes from "./health.js";
import assetRoutes from "./assets.js";
import saleRoutes from "./sales.js";
import licenseRoutes from "./licenses.js";
import offerRoutes from "./offers.js";
import authorRoutes from "./authors.js";
import uploadRoutes from "./upload.js";
import dmcaRoutes from "./dmca.js";

export function createRouter(): Router {
  const router = Router();

  router.use("/", healthRoutes);
  router.use("/assets", assetRoutes);
  router.use("/sales", saleRoutes);
  router.use("/licenses", licenseRoutes);
  router.use("/offers", offerRoutes);
  router.use("/authors", authorRoutes);
  router.use("/upload", uploadRoutes);
  router.use("/dmca", dmcaRoutes);

  return router;
}
