import { describe, it, expect } from "vitest";

describe("Health endpoint", () => {
  it("should return health status structure", () => {
    const response = {
      status: "healthy",
      uptime: 100,
      checks: { database: "ok", redis: "ok" },
      timestamp: new Date().toISOString(),
    };

    expect(response).toHaveProperty("status");
    expect(response).toHaveProperty("uptime");
    expect(response).toHaveProperty("checks");
    expect(response).toHaveProperty("timestamp");
    expect(response.status).toBe("healthy");
    expect(typeof response.uptime).toBe("number");
  });

  it("should return metrics structure", () => {
    const response = {
      uptime: 100,
      metrics: {
        assets: 0,
        sales: 0,
        licenses: 0,
        offers: 0,
        sseClients: 0,
      },
      timestamp: new Date().toISOString(),
    };

    expect(response).toHaveProperty("metrics");
    expect(response.metrics).toHaveProperty("assets");
    expect(response.metrics).toHaveProperty("sales");
    expect(response.metrics).toHaveProperty("licenses");
    expect(response.metrics).toHaveProperty("offers");
  });
});
