import { beforeEach, describe, expect, it, vi } from 'vitest';
import { fetchDramaCatalogServer, fetchDramaDetailServer, fetchDramaEpisodesServer, searchDramasServer } from '@/lib/dramabox.server';
const id = '11111111-1111-4111-8111-111111111111';
const rows = vi.hoisted(() => ({ series: [
  { id: '11111111-1111-4111-8111-111111111111', title: 'Une famille retrouvée', category: 'Search Romance', synopsis: 'Une réconciliation', poster_url: '', episode_count: 1, has_seasons: false, source: 'apishort', is_published: true },
  { id: '22222222-2222-4222-8222-222222222222', title: 'Secret caché', category: 'Search Romance', synopsis: '', poster_url: '', episode_count: 1, has_seasons: false, source: 'apishort', is_published: false },
], episodes: [{ id: 'ep-1', series_id: '11111111-1111-4111-8111-111111111111', number: 1, title: 'Épisode 1', is_free: true, video_url: 'https://example.test/video.mp4' }] }));
vi.mock('@/lib/cloud-public.server', () => ({ cloudPublicClient: () => ({ from: (table: 'series' | 'episodes') => {
  let data: Record<string, unknown>[] = [...rows[table]];
  const query = {
    select: () => query,
    eq: (field: string, value: unknown) => { data = data.filter(row => row[field] === value); return query; },
    order: () => query,
    range: async (a: number, b: number) => ({ data: data.slice(a, b + 1), error: null }),
    maybeSingle: async () => ({ data: data[0] ?? null, error: null }),
    then: (resolve: (v: unknown) => unknown) => Promise.resolve({ data, error: null }).then(resolve),
  };
  return query;
} }) }));
beforeEach(() => { vi.stubGlobal('fetch', vi.fn(() => { throw new Error('Unexpected external API call'); })); });
describe('Catalogue public Cloud sans crédits APIShort', () => {
  it('loads only published Cloud series without any provider call', async () => {
    const catalog = await fetchDramaCatalogServer();
    expect(catalog.recommend.map(d => d.bookName)).toEqual(['Une famille retrouvée']);
    expect(catalog.source).toBe('cloud');
    expect(fetch).not.toHaveBeenCalled();
  });
  it('searches stored titles, categories and synopsis without provider calls', async () => {
    expect((await searchDramasServer('retrouvee')).items.map(d => d.seriesId)).toEqual([id]);
    expect((await searchDramasServer('search')).items).toHaveLength(1);
    expect((await searchDramasServer('reconciliation')).items).toHaveLength(1);
    expect((await searchDramasServer('Secret caché')).items).toHaveLength(0);
    expect(fetch).not.toHaveBeenCalled();
  });
  it('reads details and saved episodes without provider calls', async () => {
    expect((await fetchDramaDetailServer(`db-${id}`)).drama.seriesId).toBe(id);
    expect((await fetchDramaEpisodesServer(`db-${id}`)).episodes[0]?.videoUrl).toBe('https://example.test/video.mp4');
    expect((await fetchDramaEpisodesServer('old-provider-id')).episodes).toEqual([]);
    expect(fetch).not.toHaveBeenCalled();
  });
  it('refuses details for unpublished series', async () => {
    await expect(fetchDramaDetailServer('db-22222222-2222-4222-8222-222222222222')).rejects.toThrow('Série introuvable');
  });
});
