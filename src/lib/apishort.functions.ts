import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";
import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";
import {
  episodesEndpointKey,
  findItemArray,
  getProvider,
  normalizeEpisodes,
  normalizeSeries,
  trendingEndpointKey,
  type ApiSeriesCard,
} from "./apishort";
import { apishortRequest, resolveApishortKey } from "./apishort.server";

async function assertAdmin(supabase: { rpc: (fn: "has_role", args: { _user_id: string; _role: "admin" }) => PromiseLike<{ data: boolean | null }> }, userId: string) {
  const { data } = await supabase.rpc("has_role", { _user_id: userId, _role: "admin" });
  if (!data) throw new Error("Accès réservé aux administrateurs");
}

const ID_PARAMS = ["bookId", "id", "series_id", "vid", "seriesId"];

export const apishortKeyStatus = createServerFn({ method: "GET" })
  .middleware([requireSupabaseAuth])
  .handler(async ({ context }) => {
    await assertAdmin(context.supabase, context.userId);
    return { serverKey: !!resolveApishortKey() };
  });

export const apishortBrowse = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d: unknown) =>
    z.object({
      provider: z.string().max(40),
      query: z.string().max(120).optional(),
      lang: z.string().max(10).default("fr"),
      apiKey: z.string().max(256).optional(),
    }).parse(d),
  )
  .handler(async ({ data, context }): Promise<{ items: ApiSeriesCard[]; endpoint: string; error?: string }> => {
    await assertAdmin(context.supabase, context.userId);
    const provider = getProvider(data.provider);
    if (!provider) return { items: [], endpoint: "", error: "Fournisseur inconnu" };
    const key = data.query ? "search" : trendingEndpointKey(provider);
    if (!key || !provider.endpoints[key]) return { items: [], endpoint: "", error: "Aucun endpoint disponible" };
    const q = data.query ?? "";
    const values: Record<string, string> = { lang: data.lang, locale: data.lang, page: "1", q, query: q, keyword: q, limit: "30", size: "30", count: "30", pageSize: "30", page_size: "30", tab: "1", id: "1" };
    try {
      const raw = await apishortRequest(provider.id, key, values, resolveApishortKey(data.apiKey));
      const items = findItemArray(raw).map(normalizeSeries).filter((x): x is ApiSeriesCard => !!x);
      return { items: items.slice(0, 40), endpoint: `${provider.base}${provider.endpoints[key]!.path}` };
    } catch (e) {
      return { items: [], endpoint: `${provider.base}${provider.endpoints[key]!.path}`, error: e instanceof Error ? e.message : "Erreur" };
    }
  });

export const apishortImport = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d: unknown) =>
    z.object({
      provider: z.string().max(40),
      lang: z.string().max(10).default("fr"),
      apiKey: z.string().max(256).optional(),
      category: z.string().max(60).default("Général"),
      series: z.object({
        externalId: z.string().min(1).max(120),
        title: z.string().min(1).max(300),
        poster: z.string().max(2000),
        synopsis: z.string().max(5000),
        episodeCount: z.number().int().min(0).max(5000),
      }),
    }).parse(d),
  )
  .handler(async ({ data, context }) => {
    await assertAdmin(context.supabase, context.userId);
    const provider = getProvider(data.provider);
    if (!provider) throw new Error("Fournisseur inconnu");
    let episodes: { number: number; title: string; videoUrl: string }[] = [];
    const epKey = episodesEndpointKey(provider);
    if (epKey) {
      const values: Record<string, string> = { lang: data.lang, locale: data.lang, id: data.series.externalId };
      for (const p of ID_PARAMS) values[p] = data.series.externalId;
      try {
        episodes = normalizeEpisodes(await apishortRequest(provider.id, epKey, values, resolveApishortKey(data.apiKey)));
      } catch {
        episodes = [];
      }
    }
    const count = episodes.length || data.series.episodeCount;
    const { data: row, error } = await context.supabase
      .from("series")
      .upsert(
        {
          source: "apishort",
          provider: provider.id,
          external_id: data.series.externalId,
          title: data.series.title,
          category: data.category,
          synopsis: data.series.synopsis,
          poster_url: data.series.poster,
          has_seasons: false,
          episode_count: count,
        },
        { onConflict: "provider,external_id" },
      )
      .select("id")
      .single();
    if (error || !row) throw new Error(error?.message ?? "Import impossible");
    await context.supabase.from("episodes").delete().eq("series_id", row.id);
    if (episodes.length) {
      const { error: e2 } = await context.supabase.from("episodes").insert(
        episodes.slice(0, 2000).map((ep, i) => ({
          series_id: row.id,
          number: i + 1,
          title: ep.title,
          video_url: ep.videoUrl,
          is_free: i < 5,
        })),
      );
      if (e2) throw new Error(e2.message);
    }
    return { id: row.id, episodes: episodes.length };
  });
