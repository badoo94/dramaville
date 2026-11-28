import { beforeEach, describe, expect, it, vi } from 'vitest';
const mocks = vi.hoisted(() => ({ request: vi.fn() }));
vi.mock('@tanstack/react-start', () => ({ createServerFn: () => {
  const builder = { middleware: () => builder, inputValidator: () => builder, handler: (fn: unknown) => fn };
  return builder;
} }));
vi.mock('@/integrations/supabase/auth-middleware', () => ({ requireSupabaseAuth: {} }));
vi.mock('@/lib/apishort.server', () => ({ apishortRequest: mocks.request, resolveApishortKey: () => 'dummy-test-value' }));
import { apishortImport, apishortBrowse, apishortKeyStatus, apishortCheckHealth } from '@/lib/apishort.functions';
type TestInput = { data: Record<string, unknown>; context: { userId: string; supabase: { rpc: ReturnType<typeof vi.fn>; from?: ReturnType<typeof vi.fn> } } };
const invoke = (fn: unknown, input: TestInput) => (fn as (input: TestInput) => Promise<unknown>)(input);
const metadata = { externalId: 'series-test', title: 'Test import', poster: '', synopsis: '', episodeCount: 80 };
beforeEach(() => vi.clearAllMocks());
describe('Actions APIShort réservées à la console admin', () => {
  it.each([1, 80])('imports %i episodes into Cloud with one provider request', async count => {
    mocks.request.mockResolvedValue(Array.from({ length: count }, (_, i) => ({ chapterName: `Épisode ${i + 1}`, videoUrl: `https://example.test/${i}.mp4` })));
    const rpc = vi.fn().mockImplementation((name: string) => Promise.resolve({ data: name === 'has_role' ? true : 'cloud-series-id', error: null }));
    const result = await invoke(apishortImport, { data: { provider: 'dramabox', lang: 'fr', category: 'Romance', series: { ...metadata, episodeCount: count } }, context: { userId: 'test-admin', supabase: { rpc } } });
    expect(mocks.request).toHaveBeenCalledTimes(1);
    expect(rpc).toHaveBeenCalledWith('import_apishort_series', expect.objectContaining({ _episodes: expect.any(Array) }));
    expect(result).toEqual({ id: 'cloud-series-id', episodes: count });
  });
  it('does not persist or overwrite a series when APIShort quota is exhausted', async () => {
    mocks.request.mockRejectedValue(new Error('Quota APIShort épuisé'));
    const rpc = vi.fn().mockResolvedValue({ data: true });
    await expect(invoke(apishortImport, { data: { provider: 'dramabox', series: metadata }, context: { userId: 'test-admin', supabase: { rpc } } })).rejects.toThrow('Quota APIShort');
    expect(rpc).toHaveBeenCalledTimes(1);
  });
  it('rejects incomplete episode responses before saving to Cloud', async () => {
    mocks.request.mockResolvedValue([{ chapterName: 'Épisode 1', videoUrl: 'https://example.test/1.mp4' }]);
    const rpc = vi.fn().mockResolvedValue({ data: true });
    await expect(invoke(apishortImport, { data: { provider: 'dramabox', series: metadata }, context: { userId: 'test-admin', supabase: { rpc } } })).rejects.toThrow('seulement 1 épisodes sur 80');
    expect(rpc).toHaveBeenCalledTimes(1);
  });
  it.each([apishortImport, apishortBrowse, apishortCheckHealth, apishortKeyStatus])('blocks non-admins before any provider request', async fn => {
    const rpc = vi.fn().mockResolvedValue({ data: false });
    await expect(invoke(fn, { data: { provider: 'dramabox', series: metadata }, context: { userId: 'ordinary-user', supabase: { rpc } } })).rejects.toThrow('administrateurs');
    expect(mocks.request).not.toHaveBeenCalled();
  });
  it('reads persisted health without spending provider calls', async () => {
    const rpc = vi.fn().mockResolvedValue({ data: true });
    const row = { status: 'quota_exhausted', remaining_count: 0 };
    const query = { select: () => query, eq: () => query, maybeSingle: async () => ({ data: row, error: null }) };
    const from = vi.fn(() => query);
    expect(await invoke(apishortKeyStatus, { data: {}, context: { userId: 'test-admin', supabase: { rpc, from } } })).toEqual({ serverKey: true, health: row });
    expect(mocks.request).not.toHaveBeenCalled();
  });
});
