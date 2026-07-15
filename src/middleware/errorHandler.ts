import { Request, Response, NextFunction } from "express";
import { AppError } from "../utils/errors.js";
import { logger } from "../utils/logger.js";

export function errorHandler(err: Error, _req: Request, res: Response, _next: NextFunction) {
  if (err instanceof AppError) {
    if (err.statusCode >= 500) {
      logger.error(err.message, { stack: err.stack, statusCode: err.statusCode });
    }

    const body: Record<string, unknown> = {
      error: err.message,
    };
    if ("errors" in err) {
      body.errors = (err as { errors: Record<string, string> }).errors;
    }
    if (err.statusCode === 429) {
      res.setHeader("Retry-After", "60");
    }
    res.status(err.statusCode).json(body);
    return;
  }

  logger.error("Unhandled error", { message: err.message, stack: err.stack });
  res.status(500).json({ error: "Internal server error" });
}
