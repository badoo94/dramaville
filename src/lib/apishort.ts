// Client-safe APIShort registry helpers (no secrets here).
import registry from "./apishort-registry.json";

export interface ApiEndpoint {
  method: string;
  path: string;
  params?: string[];
}
export interface ApiProvider {
  id: string;
  name: string;
  base: string;
  endpoints: Record<string, ApiEndpoint>;
}

export const APISHORT_BASE_URL = "https://apishort.com";

// Display order matches the admin grid.
const ORDER = [
  "shortmax", "reelshort", "dramabox", "goodshort", "flextv", "netshort", "vigloo", "blinkdrama",
  "vibeshort", "storyreel", "dramarush", "dramawave", "flickreels", "stardusttv", "dramabite",
  "starshort", "microdrama", "melolo", "shortwave", "cubetv", "pinedrama", "raptdrama", "joyreels",
];

const platforms = (registry as { platforms: Record<string, Omit<ApiProvider, "id">> }).platforms;

export const PROVIDERS: ApiProvider[] = ORDER.filter((id) => platforms[id]).map((id) => ({
  id,
  ...platforms[id]!,
}));

export function getProvider(id: string): ApiProvider | undefined {
  return PROVIDERS.find((p) => p.id === id);
}

const TRENDING_KEYS = ["trending", "popular", "hot", "foryou", "latest", "home", "browse", "rank", "list", "all", "programs", "new", "newest"];
const EPISODE_KEYS = ["episodes", "alleps", "chapters", "episode", "dramas"];

export function trendingEndpointKey(p: ApiProvider): string | undefined {
  return TRENDING_KEYS.find((k) => p.endpoints[k]);
}
export function episodesEndpointKey(p: ApiProvider): string | undefined {
  return EPISODE_KEYS.find((k) => p.endpoints[k]) ?? (p.endpoints["detail"] ? "detail" : undefined);
}

export interface ApiSeriesCard {
  externalId: string;
  title: string;
  poster: string;
  synopsis: string;
  episodeCount: number;
  tags: string[];
}

export interface ApiEpisodeRow {
  number: number;
  title: string;
  videoUrl: string;
}

type Obj = Record<string, unknown>;
const isObj = (x: unknown): x is Obj => !!x && typeof x === "object" && !Array.isArray(x);

function pick(o: Obj, keys: string[]): unknown {
  for (const k of keys) {
    const v = o[k];
    if (v !== undefined && v !== null && v !== "") return v;
  }
  return undefined;
}

/** Find the largest array of objects anywhere in the payload (depth-limited). */
export function findItemArray(payload: unknown, depth = 0): Obj[] {
  if (Array.isArray(payload)) {
    const objs = payload.filter(isObj);
    // Nested modules (e.g. home sections): flatten their inner lists.
    const nested = objs.flatMap((o) => findItemArray(pick(o, ["list", "items", "books", "dramas", "videos", "data"]), depth + 1));
    return objs.some((o) => pick(o, ID_KEYS) && pick(o, TITLE_KEYS)) ? objs : nested.length ? nested : objs;
  }
  if (!isObj(payload) || depth > 4) return [];
  let best: Obj[] = [];
  for (const v of Object.values(payload)) {
    const found = findItemArray(v, depth + 1);
    if (found.length > best.length) best = found;
  }
  return best;
}

const ID_KEYS = ["bookId", "book_id", "id", "series_id", "seriesId", "vid", "drama_id", "dramaId", "shortPlayId", "playlet_id", "key"];
const TITLE_KEYS = ["bookName", "title", "name", "book_title", "series_name", "seriesName", "shortPlayName", "drama_name"];
const POSTER_KEYS = ["coverWap", "cover", "coverUrl", "cover_url", "poster", "bookCover", "book_pic", "image", "img", "thumbnail", "vertical_cover", "pic"];

export function normalizeSeries(o: Obj): ApiSeriesCard | null {
  const id = pick(o, ID_KEYS);
  const title = pick(o, TITLE_KEYS);
  if (id === undefined || title === undefined) return null;
  const tagsRaw = pick(o, ["tags", "tagNames", "tag_list", "genres", "categories"]);
  const tags = Array.isArray(tagsRaw)
    ? tagsRaw.map((t) => (isObj(t) ? String(pick(t, ["name", "title"]) ?? "") : String(t))).filter(Boolean).slice(0, 4)
    : [];
  return {
    externalId: String(id),
    title: String(title).trim(),
    poster: String(pick(o, POSTER_KEYS) ?? ""),
    synopsis: String(pick(o, ["introduction", "intro", "description", "desc", "synopsis", "summary"]) ?? ""),
    episodeCount: Number(pick(o, ["chapterCount", "totalEpisodes", "episode_count", "episodeCount", "total", "chapter_count", "episodes_count"])) || 0,
    tags,
  };
}

export function normalizeEpisodes(payload: unknown): ApiEpisodeRow[] {
  const list = findItemArray(payload);
  return list
    .map((o, idx) => {
      let url = pick(o, ["videoUrl720", "videoUrl", "video_url", "play_url", "playUrl", "m3u8", "url", "mp4", "hls", "videoUrl1080", "videoUrl540"]);
      if (isObj(url)) url = pick(url, ["720p", "1080p", "540p", "url"]);
      const num = Number(pick(o, ["chapterIndex", "episode", "episode_no", "ep", "index", "number", "serial_number"]));
      return {
        number: Number.isFinite(num) && num > 0 ? num : idx + 1,
        title: String(pick(o, ["chapterName", "title", "name"]) ?? `Épisode ${idx + 1}`),
        videoUrl: typeof url === "string" ? url : "",
      };
    })
    .filter((e) => e.videoUrl || list.length > 0);
}
