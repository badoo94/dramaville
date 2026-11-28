import { cloudPublicClient } from './cloud-public.server';
import { catalogItem, filterCatalog } from './catalog';
import type { DramaCatalogResponse, DramaDetailResponse, DramaEpisodesResponse, DramaItem, DramaSearchResponse } from './dramabox.types';

async function publishedItems(): Promise<DramaItem[]> {
  const client = cloudPublicClient();
  const items: DramaItem[] = [];
  for (let offset = 0; ; offset += 500) {
    const { data, error } = await client.from('series')
      .select('id, title, category, synopsis, poster_url, episode_count, has_seasons, source')
      .eq('is_published', true).order('created_at', { ascending: false }).order('id').range(offset, offset + 499);
    if (error) throw new Error('Catalogue Cloud indisponible');
    items.push(...(data ?? []).map(catalogItem));
    if (!data || data.length < 500) return items;
  }
}
export async function fetchDramaCatalogServer(): Promise<DramaCatalogResponse> {
  const items = await publishedItems();
  return { trending: items, recommend: items, newest: items, popular: items,
    dubbing: items.filter(d => d.isDubbedFr), source: 'cloud',
    ...(!items.length ? { notice: 'Aucune série publiée pour le moment.' } : {}),
  };
}
export async function searchDramasServer(query: string): Promise<DramaSearchResponse> {
  return { items: query.trim() ? filterCatalog(await publishedItems(), query) : [], source: 'cloud' };
}
function seriesId(bookId: string): string | null {
  const id = bookId.replace(/^db-/, '');
  return /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(id) ? id : null;
}
export async function fetchDramaDetailServer(bookId: string): Promise<DramaDetailResponse> {
  const id = seriesId(bookId);
  if (!id) throw new Error('Série introuvable dans le catalogue Cloud');
  const { data, error } = await cloudPublicClient().from('series')
    .select('id, title, category, synopsis, poster_url, episode_count, has_seasons, source')
    .eq('id', id).eq('is_published', true).maybeSingle();
  if (error || !data) throw new Error('Série introuvable dans le catalogue Cloud');
  return { drama: catalogItem(data), source: 'cloud' };
}
export async function fetchDramaEpisodesServer(bookId: string): Promise<DramaEpisodesResponse> {
  const id = seriesId(bookId);
  if (!id) return { bookId, episodes: [], source: 'cloud' };
  await fetchDramaDetailServer(bookId);
  const { data, error } = await cloudPublicClient().from('episodes')
    .select('id, number, title, is_free, video_url').eq('series_id', id).order('number');
  if (error) throw new Error('Épisodes Cloud indisponibles');
  return { bookId, source: 'cloud', episodes: (data ?? []).map((ep, i) => ({
    chapterId: ep.id, chapterIndex: i, chapterName: ep.title || `Épisode ${ep.number}`,
    isFree: ep.is_free, videoUrl: ep.video_url,
  })) };
}
