import {
  parseIso8601Duration,
  searchVideos,
} from "../src/services/youtube.service";

describe("parseIso8601Duration", () => {
  it("parses PT1M30S to 90 seconds", () => {
    expect(parseIso8601Duration("PT1M30S")).toBe(90);
  });

  it("parses PT1H2M10S to 3730 seconds", () => {
    expect(parseIso8601Duration("PT1H2M10S")).toBe(3730);
  });

  it("parses PT45S to 45 seconds", () => {
    expect(parseIso8601Duration("PT45S")).toBe(45);
  });

  it("parses PT0S to 0", () => {
    expect(parseIso8601Duration("PT0S")).toBe(0);
  });

  it("parses empty/invalid to 0", () => {
    expect(parseIso8601Duration("")).toBe(0);
    expect(parseIso8601Duration("invalid")).toBe(0);
  });
});

describe("searchVideos filter logic", () => {
  const originalFetch = globalThis.fetch;
  const originalEnv = process.env.YOUTUBE_API_KEY;

  beforeEach(() => {
    process.env.YOUTUBE_API_KEY = "test-key";
    globalThis.fetch = jest.fn();
  });

  afterEach(() => {
    process.env.YOUTUBE_API_KEY = originalEnv;
    globalThis.fetch = originalFetch;
  });

  const mockSearchResponse = (videoIds: string[]) => ({
    items: videoIds.map((id) => ({
      id: { videoId: id },
      snippet: {
        title: "Video " + id,
        channelTitle: "Channel " + id,
        thumbnails: { default: { url: "https://example.com/thumb.jpg" } },
      },
    })),
  });

  const mockVideosResponse = (
    videos: Array<{ id: string; duration: string; channel: string }>
  ) => ({
    items: videos.map((v) => ({
      id: v.id,
      contentDetails: { duration: v.duration },
      snippet: {
        title: "Video " + v.id,
        channelTitle: v.channel,
        thumbnails: { default: { url: "https://example.com/thumb.jpg" } },
      },
    })),
  });

  it("returns empty array when search has no items", async () => {
    (globalThis.fetch as jest.Mock)
      .mockResolvedValueOnce({
        ok: true,
        json: async () => ({ items: [] }),
      });

    const result = await searchVideos("test");
    expect(result).toEqual([]);
  });

  it("filters out shorts when blockShorts is true", async () => {
    (globalThis.fetch as jest.Mock)
      .mockResolvedValueOnce({
        ok: true,
        json: async () => mockSearchResponse(["v1", "v2"]),
      })
      .mockResolvedValueOnce({
        ok: true,
        json: async () =>
          mockVideosResponse([
            { id: "v1", duration: "PT30S", channel: "A" },
            { id: "v2", duration: "PT5M", channel: "B" },
          ]),
      });

    const result = await searchVideos("test", { blockShorts: true });
    expect(result).toHaveLength(1);
    expect(result[0]!.videoId).toBe("v2");
    expect(result[0]!.duration).toBe(300);
  });

  it("applies minDuration filter", async () => {
    (globalThis.fetch as jest.Mock)
      .mockResolvedValueOnce({
        ok: true,
        json: async () => mockSearchResponse(["v1", "v2"]),
      })
      .mockResolvedValueOnce({
        ok: true,
        json: async () =>
          mockVideosResponse([
            { id: "v1", duration: "PT2M", channel: "A" },
            { id: "v2", duration: "PT10M", channel: "B" },
          ]),
      });

    const result = await searchVideos("test", { minDuration: 300 });
    expect(result).toHaveLength(1);
    expect(result[0]!.duration).toBe(600);
  });

  it("applies maxDuration filter", async () => {
    (globalThis.fetch as jest.Mock)
      .mockResolvedValueOnce({
        ok: true,
        json: async () => mockSearchResponse(["v1", "v2"]),
      })
      .mockResolvedValueOnce({
        ok: true,
        json: async () =>
          mockVideosResponse([
            { id: "v1", duration: "PT2M", channel: "A" },
            { id: "v2", duration: "PT15M", channel: "B" },
          ]),
      });

    const result = await searchVideos("test", { maxDuration: 300 });
    expect(result).toHaveLength(1);
    expect(result[0]!.duration).toBe(120);
  });

  it("applies blockedKeywords filter", async () => {
    (globalThis.fetch as jest.Mock)
      .mockResolvedValueOnce({
        ok: true,
        json: async () => mockSearchResponse(["v1", "v2"]),
      })
      .mockResolvedValueOnce({
        ok: true,
        json: async () =>
          mockVideosResponse([
            { id: "v1", duration: "PT5M", channel: "Spam Channel" },
            { id: "v2", duration: "PT5M", channel: "Good Channel" },
          ]),
      });

    const result = await searchVideos("test", {
      blockedKeywords: ["spam"],
    });
    expect(result).toHaveLength(1);
    expect(result[0]!.channel).toBe("Good Channel");
  });

  it("throws when YOUTUBE_API_KEY is not set", async () => {
    delete process.env.YOUTUBE_API_KEY;
    await expect(searchVideos("test")).rejects.toThrow("YOUTUBE_API_KEY is not configured");
  });

  it("throws when YouTube API returns error", async () => {
    (globalThis.fetch as jest.Mock).mockResolvedValueOnce({
      ok: false,
      text: async () => "quotaExceeded",
    });

    await expect(searchVideos("test")).rejects.toThrow("YouTube search failed");
  });
});
