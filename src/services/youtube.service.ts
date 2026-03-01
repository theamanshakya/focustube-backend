const YOUTUBE_API_BASE = "https://www.googleapis.com/youtube/v3";

export type VideoResult = {
  videoId: string;
  title: string;
  channel: string;
  thumbnail: string;
  duration: number; // seconds
};

export type SearchFilters = {
  maxDuration?: number; // seconds
  minDuration?: number; // seconds
  blockShorts?: boolean;
  maxResults?: number;
  allowedChannels?: string[]; // if non-empty, only include these channels
  blockedKeywords?: string[]; // exclude if title/channel contains any
};

export function parseIso8601Duration(duration: string): number {
  const match = duration.match(/PT(?:(\d+)H)?(?:(\d+)M)?(?:(\d+)S)?/);
  if (!match) return 0;
  const hours = Number.parseInt(match[1] ?? "0", 10);
  const minutes = Number.parseInt(match[2] ?? "0", 10);
  const seconds = Number.parseInt(match[3] ?? "0", 10);
  return hours * 3600 + minutes * 60 + seconds;
}

export async function searchVideos(
  topic: string,
  filters: SearchFilters = {}
): Promise<VideoResult[]> {
  const apiKey = process.env.YOUTUBE_API_KEY;
  if (!apiKey) {
    throw new Error("YOUTUBE_API_KEY is not configured");
  }

  const maxResults = Math.min(filters.maxResults ?? 15, 50);

  const searchUrl = new URL(`${YOUTUBE_API_BASE}/search`);
  searchUrl.searchParams.set("part", "snippet");
  searchUrl.searchParams.set("type", "video");
  searchUrl.searchParams.set("q", topic);
  searchUrl.searchParams.set("maxResults", String(maxResults));
  searchUrl.searchParams.set("key", apiKey);

  const searchRes = await fetch(searchUrl.toString());
  if (!searchRes.ok) {
    const err = await searchRes.text();
    throw new Error(`YouTube search failed: ${err}`);
  }

  const searchData = (await searchRes.json()) as {
    items?: Array<{
      id?: { videoId?: string };
      snippet?: {
        title?: string;
        channelTitle?: string;
        thumbnails?: { default?: { url?: string }; medium?: { url?: string }; high?: { url?: string } };
      };
    }>;
  };

  const items = searchData.items ?? [];
  const videoIds = items
    .map((i) => i.id?.videoId)
    .filter((id): id is string => Boolean(id));

  if (videoIds.length === 0) {
    return [];
  }

  const videosUrl = new URL(`${YOUTUBE_API_BASE}/videos`);
  videosUrl.searchParams.set("part", "contentDetails,snippet");
  videosUrl.searchParams.set("id", videoIds.join(","));
  videosUrl.searchParams.set("key", apiKey);

  const videosRes = await fetch(videosUrl.toString());
  if (!videosRes.ok) {
    const err = await videosRes.text();
    throw new Error(`YouTube videos fetch failed: ${err}`);
  }

  const videosData = (await videosRes.json()) as {
    items?: Array<{
      id?: string;
      contentDetails?: { duration?: string };
      snippet?: {
        title?: string;
        channelTitle?: string;
        thumbnails?: { default?: { url?: string }; medium?: { url?: string }; high?: { url?: string } };
      };
    }>;
  };

  const videoMap = new Map(
    (videosData.items ?? []).map((v) => [
      v.id,
      {
        duration: parseIso8601Duration(v.contentDetails?.duration ?? "PT0S"),
        title: v.snippet?.title ?? "",
        channel: v.snippet?.channelTitle ?? "",
        thumbnail:
          v.snippet?.thumbnails?.medium?.url ??
          v.snippet?.thumbnails?.default?.url ??
          "",
      },
    ])
  );

  let results: VideoResult[] = videoIds
    .map((id) => {
      const meta = videoMap.get(id);
      if (!meta) return null;
      return {
        videoId: id,
        title: meta.title,
        channel: meta.channel,
        thumbnail: meta.thumbnail,
        duration: meta.duration,
      };
    })
    .filter((r): r is VideoResult => r !== null);

  if (filters.blockShorts) {
    results = results.filter((v) => v.duration >= 60);
  }
  if (filters.minDuration != null) {
    results = results.filter((v) => v.duration >= filters.minDuration!);
  }
  if (filters.maxDuration != null) {
    results = results.filter((v) => v.duration <= filters.maxDuration!);
  }
  if (filters.allowedChannels != null && filters.allowedChannels.length > 0) {
    const allowed = new Set(
      filters.allowedChannels.map((c) => c.toLowerCase().trim())
    );
    results = results.filter((v) =>
      allowed.has(v.channel.toLowerCase().trim())
    );
  }
  if (filters.blockedKeywords != null && filters.blockedKeywords.length > 0) {
    const blocked = filters.blockedKeywords.map((k) =>
      k.toLowerCase().trim()
    );
    results = results.filter((v) => {
      const titleLower = v.title.toLowerCase();
      const channelLower = v.channel.toLowerCase();
      return !blocked.some(
        (k) => titleLower.includes(k) || channelLower.includes(k)
      );
    });
  }

  return results;
}
