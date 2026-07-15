import { Router, Request, Response } from "express";
import { storage } from "../services/storage.js";
import { ValidationError } from "../utils/errors.js";
import { sseManager } from "../services/sse.js";

const router = Router();

const MAX_FILE_SIZE = 500 * 1024 * 1024;

router.post("/", async (req: Request, res: Response) => {
  const contentType = req.headers["content-type"] || "";

  if (contentType.includes("multipart/form-data")) {
    throw new ValidationError({
      file: "Use raw body with Content-Type header for file uploads",
    });
  }

  const contentLength = parseInt(req.headers["content-length"] || "0", 10);
  if (contentLength > MAX_FILE_SIZE) {
    throw new ValidationError({
      file: `File too large. Maximum size is ${MAX_FILE_SIZE / (1024 * 1024)}MB`,
    });
  }

  if (contentLength === 0) {
    throw new ValidationError({ file: "Empty file" });
  }

  const chunks: Buffer[] = [];
  for await (const chunk of req) {
    chunks.push(chunk);
  }
  const buffer = Buffer.concat(chunks);

  const filename = (req.headers["x-filename"] as string) || `upload-${Date.now()}`;

  const result = await storage.upload(buffer, filename, contentType);

  sseManager.broadcast("upload_completed", {
    url: result.url,
    storageType: result.storageType,
  });

  res.status(201).json({
    url: result.url,
    cid: result.cid || null,
    storageType: result.storageType,
    filename,
    size: buffer.length,
  });
});

export default router;
