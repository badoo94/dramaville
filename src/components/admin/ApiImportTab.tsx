import { useEffect, useState } from 'react';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { useServerFn } from '@tanstack/react-start';
import { Activity, Cloud, Flame, KeyRound, RefreshCw, Search } from 'lucide-react';
import { toast } from 'sonner';
import { Button } from '@/components/ui/button';
import { PROVIDERS, APISHORT_BASE_URL, trendingEndpointKey, type ApiSeriesCard } from '@/lib/apishort';
import { apishortBrowse, apishortImport, apishortKeyStatus, apishortCheckHealth } from '@/lib/apishort.functions';

export const ADMIN_KEY_STORAGE = 'afrodrama_admin_apishort_key';
export function ApiImportTab() {
  const [providerId, setProviderId] = useState('dramabox');
  const [keyInput, setKeyInput] = useState('');
  const [savedKey, setSavedKey] = useState('');
  const [ready, setReady] = useState(false);
  const [query, setQuery] = useState('');
  const [lang, setLang] = useState('fr');
  const [category, setCategory] = useState('Général');
  const [items, setItems] = useState<ApiSeriesCard[]>([]);
  const [endpoint, setEndpoint] = useState('');
  const [loading, setLoading] = useState(false);
  const [checking, setChecking] = useState(false);
  const [importing, setImporting] = useState<string | null>(null);
  const queryClient = useQueryClient();
  const browse = useServerFn(apishortBrowse);
  const doImport = useServerFn(apishortImport);
  const getStatus = useServerFn(apishortKeyStatus);
  const checkHealth = useServerFn(apishortCheckHealth);
  const keyData = savedKey ? { apiKey: savedKey } : {};
  const status = useQuery({ queryKey: ['apishort-key-status', savedKey ? 'local' : 'server'], enabled: ready,
    queryFn: () => getStatus({ data: keyData }), retry: false });
  useEffect(() => {
    const k = window.localStorage.getItem(ADMIN_KEY_STORAGE) ?? '';
    setKeyInput(k); setSavedKey(k); setReady(true);
  }, []);
  const provider = PROVIDERS.find(p => p.id === providerId);
  if (!provider) return null;
  const keyActive = !!savedKey || !!status.data?.serverKey;
  const busy = loading || checking || importing !== null;
  const health = status.data?.health;
  const labels: Record<string, string> = { ok: 'Connexion réussie', quota_exhausted: 'Quota épuisé', invalid_key: 'Clé refusée', error: 'Service indisponible' };
  const healthTone = health?.status === 'ok' ? 'text-neon' : health?.status === 'quota_exhausted' || health?.status === 'invalid_key' ? 'text-destructive' : 'text-vip';

  async function load(q?: string) {
    setLoading(true);
    try {
      const res = await browse({ data: { provider: providerId, lang, ...(q ? { query: q } : {}), ...keyData } });
      setItems(res.items); setEndpoint(res.endpoint);
      if (res.error) toast.error(res.error);
      else if (!res.items.length) toast('Aucune série retournée');
    } catch (e) { toast.error(e instanceof Error ? e.message : 'Erreur'); }
    finally { setLoading(false); await status.refetch(); }
  }
  async function importOne(s: ApiSeriesCard) {
    setImporting(s.externalId);
    try {
      const res = await doImport({ data: { provider: providerId, lang, category, ...keyData,
        series: { externalId: s.externalId, title: s.title, poster: s.poster, synopsis: s.synopsis, episodeCount: s.episodeCount } } });
      await Promise.all(['cloud-catalog', 'cloud-search', 'db-series', 'series-structure', 'dramabox-detail', 'dramabox-episodes'].map(key => queryClient.invalidateQueries({ queryKey: [key] })));
      toast.success(`« ${s.title} » publiée dans Lovable Cloud (${res.episodes} épisodes)`);
    } catch (e) { toast.error(e instanceof Error ? e.message : 'Import impossible'); }
    finally { setImporting(null); await status.refetch(); }
  }
  async function testHealth() {
    setChecking(true);
    try {
      const res = await checkHealth({ data: { provider: providerId, lang, ...keyData } });
      if (!res.ok) toast.error(res.error ?? 'Vérification impossible');
      else toast.success('Connexion APIShort réussie');
    } catch { toast.error('Vérification impossible'); }
    finally { setChecking(false); await status.refetch(); }
  }
  return (
    <div className="space-y-5">
      <section>
        <h2 className="mb-2 text-xs font-bold uppercase tracking-wide text-muted-foreground">Fournisseurs APIShort ({PROVIDERS.length})</h2>
        <div className="flex flex-wrap gap-2">
          {PROVIDERS.map(p => <Button key={p.id} size="sm" variant={p.id === providerId ? 'default' : 'outline'} disabled={busy}
            onClick={() => { setProviderId(p.id); setItems([]); setEndpoint(''); }} className={p.id === providerId ? 'bg-neon text-neon-foreground hover:bg-neon/90' : ''}>{p.name}</Button>)}
        </div>
      </section>
      <section className="space-y-3 border-y border-border py-4">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h3 className="flex items-center gap-2 text-sm font-extrabold text-neon"><KeyRound className="h-4 w-4" /> Clé APIShort</h3>
          <span className="text-xs text-muted-foreground">{status.isPending ? 'Vérification…' : status.isError ? 'Statut indisponible' : savedKey ? 'Clé locale utilisée' : status.data?.serverKey ? 'Clé backend enregistrée' : 'Clé manquante'}</span>
        </div>
        <div className="flex gap-2">
          <input type="password" value={keyInput} onChange={e => setKeyInput(e.target.value)} autoComplete="off" aria-label="Clé APIShort"
            placeholder={status.data?.serverKey ? 'Clé backend utilisée par défaut' : 'Clé APIShort'} className="h-10 min-w-0 flex-1 rounded-md border border-border bg-background px-3 text-xs" />
          <Button size="sm" disabled={busy} onClick={() => { const k = keyInput.trim(); window.localStorage.setItem(ADMIN_KEY_STORAGE, k); setSavedKey(k); void queryClient.invalidateQueries({ queryKey: ['apishort-key-status'] }); toast.success(k ? 'Clé sauvegardée sur cet appareil' : 'Clé backend utilisée'); }}>Sauvegarder</Button>
        </div>
        <div className="flex flex-wrap items-center justify-between gap-2 text-[11px] text-muted-foreground"><span>Base : {APISHORT_BASE_URL}{provider.base}</span><span>{Object.keys(provider.endpoints).length} endpoints</span></div>
      </section>
      <section className="space-y-3" aria-label="Santé et quota APIShort">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h3 className="flex items-center gap-2 text-sm font-extrabold"><Activity className="h-4 w-4 text-neon" /> Santé et quota APIShort</h3>
          <span className={`text-xs font-bold ${healthTone}`}>{health ? labels[health.status] : 'Non testé'}</span>
        </div>
        <div className="grid grid-cols-3 gap-2 border-y border-border py-3 text-center">
          {[['Utilisés', health?.used_count], ['Limite', health?.limit_count], ['Restants', health?.remaining_count]].map(([label, value]) => <div key={String(label)}><p className="text-lg font-extrabold tabular-nums">{value ?? '—'}</p><p className="text-[11px] text-muted-foreground">{label}</p></div>)}
        </div>
        <div className="space-y-1 text-[11px] text-muted-foreground">
          {health && <p>Dernier état : {new Date(health.observed_at).toLocaleString('fr-FR', { timeZoneName: 'short' })}{health.http_status ? ` · HTTP ${health.http_status}` : ''}</p>}
          <p>{health?.reset_at ? `Réinitialisation : ${new Date(health.reset_at).toLocaleString('fr-FR', { timeZoneName: 'short' })}` : 'Réinitialisation non communiquée par APIShort.'}</p>
          {(health?.remaining_count === null || !health) && <p>Quota restant non communiqué par APIShort.</p>}
        </div>
        <Button variant="outline" disabled={!keyActive || busy} onClick={() => void testHealth()} className="w-full"><RefreshCw className={checking ? 'animate-spin' : ''} />{checking ? 'Vérification…' : 'Tester APIShort (1 appel)'}</Button>
      </section>
      <section className="space-y-3 border-t border-border pt-4">
        <div className="flex items-center gap-2 text-sm font-bold text-neon"><Cloud className="h-4 w-4" /> Destination : Lovable Cloud</div>
        <h3 className="text-sm font-extrabold">Rechercher sur {provider.name}</h3>
        <div className="flex flex-wrap gap-2">
          <select value={lang} disabled={busy} onChange={e => { setLang(e.target.value); setItems([]); }} aria-label="Langue" className="rounded-md border border-border bg-surface px-2 py-2 text-xs">
            {['fr', 'en', 'es', 'pt', 'ar'].map(l => <option key={l} value={l}>{l.toUpperCase()}</option>)}
          </select>
          <select value={category} disabled={busy} onChange={e => setCategory(e.target.value)} aria-label="Catégorie d’import" className="rounded-md border border-border bg-surface px-2 py-2 text-xs">
            {['Général', 'Afro Drama', 'Romance', 'Vengeance', 'Milliardaire'].map(c => <option key={c}>{c}</option>)}
          </select>
        </div>
        <form onSubmit={e => { e.preventDefault(); if (query.trim()) void load(query.trim()); }} className="flex gap-2">
          <input value={query} onChange={e => setQuery(e.target.value)} placeholder="Billionaire" aria-label="Mot-clé" className="h-10 min-w-0 flex-1 rounded-md border border-border bg-surface px-3 text-sm" />
          <Button type="submit" disabled={busy || !keyActive || !query.trim()}><Search /> Rechercher</Button>
        </form>
        <Button variant="outline" disabled={busy || !keyActive} onClick={() => void load()} className="w-full"><Flame className="text-vip" />{loading ? 'Chargement…' : 'Charger les tendances'}</Button>
        <p className="text-[11px] text-muted-foreground">{trendingEndpointKey(provider) ?? 'Aucun endpoint de tendances'}</p>
      </section>
      <section>
        <h3 className="mb-2 text-sm font-bold text-muted-foreground">Séries disponibles : {loading ? 'chargement…' : items.length} {endpoint && <span className="break-all text-[10px]">({endpoint})</span>}</h3>
        <div className="space-y-2.5">
          {items.map(s => <div key={s.externalId} className="flex flex-wrap items-center gap-3 rounded-lg border border-border bg-surface p-3">
            {s.poster ? <img src={s.poster} alt={s.title} loading="lazy" className="h-20 w-14 rounded-md object-cover" /> : <div className="flex h-20 w-14 items-center justify-center rounded-md bg-neon/10 font-bold text-neon">{s.title[0]}</div>}
            <div className="min-w-0 flex-1"><p className="text-sm font-extrabold break-words">{s.title}</p><p className="text-[11px] text-muted-foreground">{s.episodeCount} épisodes</p><div className="mt-1 flex flex-wrap gap-1">{s.tags.map(t => <span key={t} className="text-[10px] text-muted-foreground">{t}</span>)}</div></div>
            <Button size="sm" disabled={busy} onClick={() => void importOne(s)}><Cloud />{importing === s.externalId ? 'Import…' : 'Importer'}</Button>
          </div>)}
        </div>
      </section>
    </div>
  );
}
