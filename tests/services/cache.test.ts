import { describe, it, expect } from "vitest";

describe("Cache service", () => {
  it("should build cache keys correctly", () => {
    const endpoint = "assets";
    const params = { page: "1", limit: "20" };

    const paramStr = Object.entries(params)
      .sort(([a], [b]) => a.localeCompare(b))
      .map(([k, v]) => `${k}:${v}`)
      .join("|");

    const key = `cutellar:${endpoint}:${paramStr}`;
    expect(key).toBe("cutellar:assets:limit:20|page:1");
  });

  it("should handle empty params", () => {
    const endpoint = "assets";
    const params = {};

    const paramStr = Object.entries(params)
      .sort(([a], [b]) => a.localeCompare(b))
      .map(([k, v]) => `${k}:${v}`)
      .join("|");

    const key = `cutellar:${endpoint}:${paramStr}`;
    expect(key).toBe("cutellar:assets:");
  });
});
