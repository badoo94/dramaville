import { createServerFn } from '@tanstack/react-start';
import { z } from 'zod';
import { requireSupabaseAuth } from '@/integrations/supabase/auth-middleware';
import { episodesEndpointKey, findItemArray, getProvider, normalizeEpisodes, normalizeSeries, trendingEndpointKey, type ApiSeriesCard } from './apishort';
import { apishortRequest, resolveApishortKey } from './apishort.server';

async function assertAdmin(supabase: { rpc: (fn: 'has_role', args: { _user_id: string; _role: 'admin' }) => PromiseLike<{ data: boolean | null }> }, userId: string) {
  const { data } = await supabase.rpc('has_role', { _user_id: userId, _role: 'admin' });
  if (!data) throw new Error('Accès réservé aux administrateurs');
}
const inputSchema = z.object({ provider: z.string().max(40), query: z.string().max(120).optional(), lang: z.string().max(10).default('fr'), apiKey: z.string().max(256).optional() });
const healthScope = (key: string | undefined, userId: string) => key?.trim() ? `local:${userId}` : 'server';

export const apishortKeyStatus = createServerFn({ method: 'GET' })
  .middleware([requireSupabaseAuth])
  .inputValidator((d: unknown) => z.object({ apiKey: z.string().max(256).optional() }).parse(d ?? {}))
  .handler(async ({ data, context }) => {
    await assertAdmin(context.supabase, context.userId);
    const { data: health, error } = await context.supabase.from('apishort_health').select('*').eq('scope_id', healthScope(data.apiKey, context.userId)).maybeSingle();
    if (error) throw new Error('Statut APIShort indisponible');
    return { serverKey: !!resolveApishortKey(), health };
  });

export const apishortCheckHealth = createServerFn({ method: 'POST' })
  .middleware([requireSupabaseAuth]).inputValidator((d: unknown) => inputSchema.parse(d))
  .handler(async ({ data, context }) => {
    await assertAdmin(context.supabase, context.userId);
    const provider = getProvider(data.provider);
    const endpoint = provider && trendingEndpointKey(provider);
    if (!provider || !endpoint) throw new Error('Aucun endpoint disponible');
    try {
      await apishortRequest(provider.id, endpoint, { lang: data.lang, locale: data.lang, page: '1', id: '1', limit: '1', size: '1', count: '1', tab: '1' }, resolveApishortKey(data.apiKey), healthScope(data.apiKey, context.userId));
      return { ok: true };
    } catch (e) {
      return { ok: false, error: e instanceof Error ? e.message : 'Vérification impossible' };
    }
  });

export const apishortBrowse = createServerFn({ method: 'POST' })
  .middleware([requireSupabaseAuth]).inputValidator((d: unknown) => inputSchema.parse(d))
  .handler(async ({ data, context }): Promise<{ items: ApiSeriesCard[]; endpoint: string; error?: string }> => {
    await assertAdmin(context.supabase, context.userId);
    const provider = getProvider(data.provider);
    const key = provider && (data.query ? 'search' : trendingEndpointKey(provider));
    const ep = provider && key ? provider.endpoints[key] : undefined;
    if (!provider || !key || !ep) return { items: [], endpoint: '', error: 'Aucun endpoint disponible' };
    const q = data.query ?? '';
    const values: Record<string, string> = { lang: data.lang, locale: data.lang, page: '1', q, query: q, keyword: q, limit: '30', size: '30', count: '30', pageSize: '30', page_size: '30', tab: '1', id: '1' };
    try {
      const raw = await apishortRequest(provider.id, key, values, resolveApishortKey(data.apiKey), healthScope(data.apiKey, context.userId));
      return { items: findItemArray(raw).map(normalizeSeries).filter((x): x is ApiSeriesCard => !!x).slice(0, 40), endpoint: `${provider.base}${ep.path}` };
    } catch (e) {
      return { items: [], endpoint: `${provider.base}${ep.path}`, error: e instanceof Error ? e.message : 'Erreur' };
    }
  });

export const apishortImport = createServerFn({ method: 'POST' })
  .middleware([requireSupabaseAuth])
  .inputValidator((d: unknown) => inputSchema.omit({ query: true }).extend({
    category: z.string().max(60).default('Général'),
    series: z.object({ externalId: z.string().min(1).max(120), title: z.string().min(1).max(300), poster: z.string().max(2000), synopsis: z.string().max(5000), episodeCount: z.number().int().min(0).max(5000) }),
  }).parse(d))
  .handler(async ({ data, context }) => {
    await assertAdmin(context.supabase, context.userId);
    const provider = getProvider(data.provider);
    const epKey = provider && episodesEndpointKey(provider);
    if (!provider || !epKey) throw new Error('Ce fournisseur ne propose pas d’épisodes importables');
    const values: Record<string, string> = { lang: data.lang, locale: data.lang, id: data.series.externalId };
    for (const p of ['bookId', 'id', 'series_id', 'vid', 'seriesId']) values[p] = data.series.externalId;
    const raw = await apishortRequest(provider.id, epKey, values, resolveApishortKey(data.apiKey), healthScope(data.apiKey, context.userId));
    const episodes = normalizeEpisodes(raw);
    if (!episodes.length || episodes.some(e => !/^https?:\/\//i.test(e.videoUrl))) throw new Error('Import annulé : aucun épisode complet avec vidéo disponible');
    if (data.series.episodeCount > episodes.length) throw new Error(`Import annulé : seulement ${episodes.length} épisodes sur ${data.series.episodeCount} retournés par APIShort`);
    const { data: id, error } = await context.supabase.rpc('import_apishort_series', { _series: { ...data.series, provider: provider.id, category: data.category }, _episodes: episodes.map(e => ({ title: e.title, videoUrl: e.videoUrl })) });
    if (error || !id) throw new Error('Import Cloud impossible ; aucune modification enregistrée');
    return { id, episodes: episodes.length };
  });
