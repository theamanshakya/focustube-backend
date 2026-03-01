import request from "supertest";
import { app } from "../src/app";

describe("API", () => {
  describe("GET /health", () => {
    it("returns 200 and status ok", async () => {
      const res = await request(app).get("/health");
      expect(res.status).toBe(200);
      expect(res.body).toEqual({ status: "ok", message: "FocusTube API" });
    });
  });

  describe("GET /me", () => {
    it("returns 401 when no authorization header", async () => {
      const res = await request(app).get("/me");
      expect(res.status).toBe(401);
      expect(res.body.error).toBeDefined();
    });

    it("returns 401 when invalid token", async () => {
      const res = await request(app)
        .get("/me")
        .set("Authorization", "Bearer invalid-token");
      expect(res.status).toBe(401);
    });
  });

  describe("GET /videos", () => {
    it("returns 401 when no authorization header", async () => {
      const res = await request(app).get("/videos?topic=test");
      expect(res.status).toBe(401);
    });

    it("returns 401 when invalid token", async () => {
      const res = await request(app)
        .get("/videos?topic=test")
        .set("Authorization", "Bearer invalid-token");
      expect(res.status).toBe(401);
    });
  });

  describe("GET /intents/recent", () => {
    it("returns 401 when no authorization header", async () => {
      const res = await request(app).get("/intents/recent");
      expect(res.status).toBe(401);
    });
  });
});
