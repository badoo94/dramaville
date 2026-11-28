import { queryOptions } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import type { DramaEpisode, DramaItem } from "./dramabox.types";

export interface SeasonBlock {
  id: string | null;
  number: number;
  title: string;
  episodes: DramaEpisode[];
}

/** Afro Drama category belongs to the Afro plan; everything else to the General plan. */
export function scopeForCategory(category: string): "afro" | "general" {
  return /afro/i.test(category) ? "afro" : "general";
}

export const dbSeriesQuery = queryOptions({
  queryKey: ["db-series"],
  staleTime: 60_000,
  queryFn: async (): Promise<DramaItem[]> => {
    const { data, error } = await supabase
      .from("series")
      .select("id, title, category, synopsis, poster_url, episode_count, has_seasons, source")
      .eq("is_published", true)
      .order("created_at", { ascending: false })
      .limit(200);
    if (error) throw error;
    return (data ?? []).map((s) => ({
      bookId: `db-${s.id}`,
      seriesId: s.id,
      bookName: s.title,
      coverUrl: s.poster_url,
      chapterCount: s.episode_count,
      introduction: s.synopsis || "Nouvelle série disponible.",
      tags: [s.category],
      playCountLabel: s.source === "manual" ? "Exclusivité" : "Importé",
      badge: s.category,
      hasSeasons: s.has_seasons,
      scope: scopeForCategory(s.category),
    }));
  },
});

export function seriesStructureQuery(seriesId: string) {
  return queryOptions({
    queryKey: ["series-structure", seriesId],
    staleTime: 60_000,
    queryFn: async (): Promise<SeasonBlock[]> => {
      const [{ data: seasons }, { data: eps, error }] = await Promise.all([
        supabase.from("seasons").select("id, number, title").eq("series_id", seriesId).order("number"),
        supabase.from("episodes").select("id, season_id, number, title, is_free, video_url").eq("series_id", seriesId).order("number"),
      ]);
      if (error) throw error;
      const toEp = (e: NonNullable<typeof eps>[number]): DramaEpisode => ({
        chapterId: e.id, chapterIndex: 0, chapterName: e.title || `Épisode ${e.number}`, isFree: e.is_free, videoUrl: e.video_url,
      });
      const blocks: SeasonBlock[] = (seasons ?? []).length
        ? (seasons ?? []).map((s) => ({ id: s.id, number: s.number, title: s.title || `Saison ${s.number}`, episodes: (eps ?? []).filter((e) => e.season_id === s.id).map(toEp) }))
        : [{ id: null, number: 1, title: "Épisodes", episodes: (eps ?? []).map(toEp) }];
      // Flattened index across seasons, used by the player.
      let i = 0;
      for (const b of blocks) for (const ep of b.episodes) ep.chapterIndex = i++;
      return blocks;
    },
  });
}

export function flattenSeasons(blocks: SeasonBlock[]): DramaEpisode[] {
  return blocks.flatMap((b) => b.episodes);
}
