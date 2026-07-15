import { Request } from "express";

export function queryStr(req: Request, key: string, fallback: string): string;
export function queryStr(req: Request, key: string): string | undefined;
export function queryStr(req: Request, key: string, fallback?: string): string | undefined {
  const val = req.query[key];
  if (typeof val === "string") return val;
  if (Array.isArray(val) && typeof val[0] === "string") return val[0];
  return fallback;
}

export function queryNum(req: Request, key: string, fallback: number): number {
  const str = queryStr(req, key);
  if (!str) return fallback;
  const num = parseInt(str, 10);
  return isNaN(num) ? fallback : num;
}

export function paramStr(req: Request, key: string, fallback?: string): string {
  const val = req.params[key];
  if (typeof val === "string") return val;
  if (Array.isArray(val) && typeof val[0] === "string") return val[0];
  return fallback || "";
}
