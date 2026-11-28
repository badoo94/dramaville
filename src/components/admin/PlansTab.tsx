import { useQuery, useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
import { supabase } from "@/integrations/supabase/client";

export function PlansTab() {
  const qc = useQueryClient();
  const plans = useQuery({
    queryKey: ["plans-admin"],
    queryFn: async () => {
      const { data, error } = await supabase.from("plans").select("*").order("sort_order");
      if (error) throw error;
      return data;
    },
  });

  async function update(id: string, patch: { is_active?: boolean; price_label?: string }) {
    const { error } = await supabase.from("plans").update(patch).eq("id", id);
    if (error) { toast.error(error.message); return; }
    toast.success("Plan mis à jour");
    void qc.invalidateQueries({ queryKey: ["plans-admin"] });
    void qc.invalidateQueries({ queryKey: ["plans"] });
  }

  return (
    <div className="space-y-3">
      <p className="text-xs text-muted-foreground">Activez les formules à afficher dans l'onglet abonnements. Après paiement, la passerelle redirige vers la route secrète indiquée.</p>
      {plans.data?.map((p) => (
        <div key={p.id} className="rounded-2xl border border-border bg-surface p-4">
          <div className="flex items-center justify-between gap-3">
            <div className="min-w-0">
              <p className="text-sm font-extrabold">{p.name}</p>
              <p className="text-[11px] text-muted-foreground">{p.days} jours · catalogue {p.scope === "afro" ? "Afro Drama" : "complet"}</p>
            </div>
            <label className="flex shrink-0 items-center gap-2 text-xs font-bold">
              <input type="checkbox" checked={p.is_active} onChange={(e) => void update(p.id, { is_active: e.target.checked })} className="h-4 w-4 accent-[var(--neon)]" />
              {p.is_active ? "Affiché" : "Masqué"}
            </label>
          </div>
          <div className="mt-3 flex gap-2">
            <input defaultValue={p.price_label} aria-label={`Prix ${p.name}`} onBlur={(e) => e.target.value !== p.price_label && void update(p.id, { price_label: e.target.value })} className="h-9 min-w-0 flex-1 rounded-lg border border-border bg-background px-3 text-xs" />
          </div>
          <p className="mt-2 break-all text-[11px] text-neon">Route de succès : /succès-{p.id}</p>
        </div>
      ))}
    </div>
  );
}
