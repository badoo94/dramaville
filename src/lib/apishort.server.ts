import { APISHORT_BASE_URL, getProvider } from "./apishort";

/** Server key first from the APISHORT_KEY secret; admin-entered key overrides for tests. */
export function resolveApishortKey(override?: string): string | undefined {
  const o = override?.trim();
  if (o) return o;
  return process.env["APISHORT_KEY"]?.trim() || process.env["APISHORT_API_KEY"]?.trim() || undefined;
}

/** Centralised APIShort HTTP client: injects X-API-Key (and api_key) on every call. */
export async function apishortRequest(
  providerId: string,
  endpointKey: string,
  values: Record<string, string>,
  apiKey: string | undefined,
): Promise<unknown> {
  const provider = getProvider(providerId);
  const ep = provider?.endpoints[endpointKey];
  if (!provider || !ep) throw new Error(`Endpoint inconnu ${providerId}/${endpointKey}`);
  if (!apiKey) throw new Error("Aucune clé APIShort configurée");
  const used = new Set<string>();
  const path = ep.path.replace(/\{(\w+)\}/g, (_, name: string) => {
    used.add(name);
    return encodeURIComponent(values[name] ?? values["id"] ?? (name === "page" ? "1" : ""));
  });
  const url = new URL(`${APISHORT_BASE_URL}${provider.base}${path}`);
  for (const p of ep.params ?? []) {
    if (used.has(p)) continue;
    const v = values[p];
    if (v !== undefined && v !== "") url.searchParams.set(p, v);
  }
  url.searchParams.set("api_key", apiKey);
  const controller = new AbortController();
  const t = setTimeout(() => controller.abort(), 12000);
  try {
    const res = await fetch(url, {
      headers: { "X-API-Key": apiKey, Accept: "application/json" },
      signal: controller.signal,
    });
    if (res.status === 429) throw new Error("Quota APIShort atteint pour aujourd'hui (429)");
    if (!res.ok) throw new Error(`APIShort HTTP ${res.status}`);
    return await res.json();
  } finally {
    clearTimeout(t);
  }
}
