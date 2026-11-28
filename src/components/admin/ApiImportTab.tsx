import { useEffect, useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import { Flame, KeyRound, Zap } from "lucide-react";
import { toast } from "sonner";
import { PROVIDERS, APISHORT_BASE_URL, trendingEndpointKey, type ApiSeriesCard } from "@/lib/apishort";
import { apishortBrowse, apishortImport, apishortKeyStatus } from "@/lib/apishort.functions";

export const ADMIN_KEY_STORAGE = "afrodrama_admin_apishort_key";

export function ApiImportTab() {
  const [providerId, setProviderId] = useState("dramabox");
  const [keyInput, setKeyInput] = useState("");
  const [savedKey, setSavedKey] = useState("");
  const [query, setQuery] = useState("");
  const [lang, setLang] = useState("fr");
  const [category, setCategory] = useState("Général");
  const [items, setItems] = useState<ApiSeriesCard[]>([]);
  const [endpoint, setEndpoint] = useState("");
  const [loading, setLoading] = useState(false);
  const [importing, setImporting] = useState<string | null>(null);
  const browse = useServerFn(apishortBrowse);
  const doImport = useServerFn(apishortImport);
  const status = useQuery({ queryKey: ["apishort-key-status"], queryFn: () => apishortKeyStatus() });

  useEffect(() => {
    const k = window.localStorage.getItem(ADMIN_KEY_STORAGE) ?? "";
    setKeyInput(k);
    setSavedKey(k);
  }, []);

  const provider = PROVIDERS.find((p) => p.id === providerId)!;
  const keyActive = !!savedKey || !!status.data?.serverKey;

  async function load(q?: string) {
    setLoading(true);
    try {
      const res = await browse({ data: { provider: providerId, lang, ...(q ? { query: q } : {}), ...(savedKey ? { apiKey: savedKey } : {}) } });
      setItems(res.items);
      setEndpoint(res.endpoint);
      if (res.error) toast.error(res.error);
      else if (!res.items.length) toast("Aucune série retournée");
    } catch (e) {
      toast.error(e instanceof Error ? e.message : "Erreur");
    } finally {
      setLoading(false);
    }
  }

  async function importOne(s: ApiSeriesCard) {
    setImporting(s.externalId);
    try {
      const res = await doImport({
        data: {
          provider: providerId, lang, category, ...(savedKey ? { apiKey: savedKey } : {}),
          series: { externalId: s.externalId, title: s.title, poster: s.poster, synopsis: s.synopsis, episodeCount: s.episodeCount },
        },
      });
      toast.success(`« ${s.title} » importée (${res.episodes} épisodes)`);
    } catch (e) {
      toast.error(e instanceof Error ? e.message : "Import impossible");
    } finally {
      setImporting(null);
    }
  }

  return (
    <div className="space-y-5">
      <section>
        <h2 className="mb-2 text-xs font-bold uppercase tracking-wide text-muted-foreground">Fournisseurs APIShort ({PROVIDERS.length})</h2>
        <div className="flex flex-wrap gap-2">
          {PROVIDERS.map((p) => (
            <button key={p.id} type="button" onClick={() => { setProviderId(p.id); setItems([]); }}
              className={`rounded-full border px-3.5 py-1.5 text-xs font-bold transition-colors ${p.id === providerId ? "border-neon bg-neon text-neon-foreground shadow-md shadow-neon/30" : "border-border bg-surface text-foreground hover:border-neon/60"}`}>
              {p.name}
            </button>
          ))}
        </div>
      </section>

      <section className="rounded-2xl border border-neon/40 bg-neon/5 p-4">
        <div className="flex items-center justify-between">
          <h3 className="flex items-center gap-2 text-sm font-extrabold text-neon"><KeyRound className="h-4 w-4" /> Clé d'authentification APIShort</h3>
          <span className={`rounded-md px-2 py-0.5 text-[11px] font-bold ${keyActive ? "bg-neon/15 text-neon" : "bg-destructive/15 text-destructive"}`}>{keyActive ? "Active" : "Manquante"}</span>
        </div>
        <div className="mt-3 flex gap-2">
          <input type="password" value={keyInput} onChange={(e) => setKeyInput(e.target.value)} placeholder={status.data?.serverKey ? "Clé serveur utilisée (APISHORT_KEY)" : "vbs_..."} aria-label="Clé APIShort"
            className="h-10 min-w-0 flex-1 rounded-full border border-neon/40 bg-background px-4 text-xs text-foreground" />
          <button type="button" onClick={() => { const k = keyInput.trim(); window.localStorage.setItem(ADMIN_KEY_STORAGE, k); setSavedKey(k); toast.success(k ? "Clé sauvegardée sur cet appareil" : "Clé locale effacée, clé serveur utilisée"); }}
            className="shrink-0 rounded-full bg-neon px-4 text-xs font-extrabold text-neon-foreground">Sauvegarder</button>
        </div>
        <p className="mt-3 flex items-start gap-2 rounded-xl border border-neon/25 bg-background/60 p-2.5 text-[11px] text-neon">
          <Zap className="mt-0.5 h-3.5 w-3.5 shrink-0" /> La clé est insérée automatiquement en en-tête X-API-Key à chaque requête. Clé locale prioritaire, sinon clé serveur.
        </p>
        <div className="mt-2 flex justify-between text-[11px] text-muted-foreground">
          <span>Base : {APISHORT_BASE_URL}{provider.base}</span>
          <span className="text-neon">{Object.keys(provider.endpoints).length} Endpoints</span>
        </div>
      </section>

      <section className="space-y-2.5">
        <div className="flex items-center justify-between">
          <h3 className="text-sm font-extrabold">Rechercher sur {provider.name}</h3>
          <div className="flex gap-2">
            <select value={lang} onChange={(e) => setLang(e.target.value)} aria-label="Langue" className="rounded-lg border border-border bg-surface px-2 py-1 text-xs">
              {["fr", "en", "es", "pt", "ar"].map((l) => <option key={l} value={l}>lang={l}</option>)}
            </select>
            <select value={category} onChange={(e) => setCategory(e.target.value)} aria-label="Catégorie d'import" className="rounded-lg border border-border bg-surface px-2 py-1 text-xs">
              {["Général", "Afro Drama", "Romance", "Vengeance", "Milliardaire"].map((c) => <option key={c}>{c}</option>)}
            </select>
          </div>
        </div>
        <form onSubmit={(e) => { e.preventDefault(); if (query.trim()) void load(query.trim()); }} className="flex gap-2">
          <input value={query} onChange={(e) => setQuery(e.target.value)} placeholder="Billionaire" aria-label="Mot-clé" className="h-11 min-w-0 flex-1 rounded-full border border-border bg-surface px-4 text-sm" />
          <button type="submit" disabled={loading} className="shrink-0 rounded-full bg-neon px-5 text-sm font-extrabold text-neon-foreground disabled:opacity-50">Rechercher</button>
        </form>
        <button type="button" disabled={loading} onClick={() => void load()} className="flex h-11 w-full items-center justify-center gap-2 rounded-full border border-border bg-surface text-xs font-bold text-neon disabled:opacity-50">
          <Flame className="h-4 w-4 text-vip" /> Charger les Tendances ({trendingEndpointKey(provider) ?? "—"})
        </button>
      </section>

      <section>
        <h3 className="mb-2 text-sm font-bold text-muted-foreground">Séries disponibles à l'importation : {loading ? "chargement…" : items.length} {endpoint && <span className="text-[10px]">({endpoint})</span>}</h3>
        <div className="space-y-2.5">
          {items.map((s) => (
            <div key={s.externalId} className="grid grid-cols-[auto_minmax(0,1fr)_auto] items-center gap-3 rounded-2xl border border-border bg-surface p-3">
              {s.poster ? <img src={s.poster} alt={s.title} loading="lazy" className="h-20 w-14 rounded-lg object-cover" /> : <div className="flex h-20 w-14 items-center justify-center rounded-lg bg-neon/10 font-bold text-neon">{s.title[0]}</div>}
              <div className="min-w-0">
                <p className="truncate text-sm font-extrabold">{s.title}</p>
                <p className="text-[11px] text-muted-foreground">ID: {s.externalId}{s.episodeCount ? ` • ${s.episodeCount} épisodes` : ""}</p>
                <div className="mt-1 flex flex-wrap gap-1">{s.tags.map((t) => <span key={t} className="rounded bg-surface-elevated px-1.5 py-0.5 text-[10px] text-muted-foreground">{t}</span>)}</div>
              </div>
              <button type="button" disabled={importing === s.externalId} onClick={() => void importOne(s)} className="rounded-full bg-neon px-3.5 py-2 text-xs font-extrabold text-neon-foreground disabled:opacity-50">
                {importing === s.externalId ? "…" : "+ Importer"}
              </button>
            </div>
          ))}
        </div>
      </section>
    </div>
  );
}
