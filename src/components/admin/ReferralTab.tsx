import { useEffect, useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { toast } from "sonner";
import { supabase } from "@/integrations/supabase/client";

export function ReferralTab() {
  const q = useQuery({
    queryKey: ["referral-settings"],
    queryFn: async () => {
      const [{ data: s }, { data: plans }] = await Promise.all([
        supabase.from("referral_settings").select("*").eq("id", 1).single(),
        supabase.from("plans").select("id, name").order("sort_order"),
      ]);
      return { s, plans: plans ?? [] };
    },
  });
  const [form, setForm] = useState({ coins_enabled: true, coins_per_invite: 100, vip_enabled: true, vip_threshold: 5, vip_plan_id: "general-semaine" });
  useEffect(() => { if (q.data?.s) setForm(q.data.s); }, [q.data]);

  async function save() {
    const { error } = await supabase.from("referral_settings").update({
      coins_enabled: form.coins_enabled, coins_per_invite: Math.max(0, form.coins_per_invite),
      vip_enabled: form.vip_enabled, vip_threshold: Math.max(1, form.vip_threshold), vip_plan_id: form.vip_plan_id,
    }).eq("id", 1);
    if (error) toast.error(error.message); else toast.success("Récompenses enregistrées");
  }

  const box = "rounded-2xl border border-border bg-surface p-4 space-y-3";
  const input = "h-9 w-28 rounded-lg border border-border bg-background px-3 text-sm";
  return (
    <div className="space-y-3">
      <div className={box}>
        <label className="flex items-center gap-2 text-sm font-extrabold"><input type="checkbox" checked={form.coins_enabled} onChange={(e) => setForm({ ...form, coins_enabled: e.target.checked })} className="h-4 w-4" /> Option Pièces</label>
        <label className="flex items-center justify-between text-xs">Pièces offertes par invité inscrit
          <input type="number" min={0} value={form.coins_per_invite} onChange={(e) => setForm({ ...form, coins_per_invite: Number(e.target.value) })} className={input} /></label>
      </div>
      <div className={box}>
        <label className="flex items-center gap-2 text-sm font-extrabold"><input type="checkbox" checked={form.vip_enabled} onChange={(e) => setForm({ ...form, vip_enabled: e.target.checked })} className="h-4 w-4" /> Option Plan VIP</label>
        <label className="flex items-center justify-between text-xs">Palier (nombre d'amis inscrits)
          <input type="number" min={1} value={form.vip_threshold} onChange={(e) => setForm({ ...form, vip_threshold: Number(e.target.value) })} className={input} /></label>
        <label className="flex items-center justify-between gap-2 text-xs">Plan offert
          <select value={form.vip_plan_id} onChange={(e) => setForm({ ...form, vip_plan_id: e.target.value })} className="h-9 rounded-lg border border-border bg-background px-2 text-xs">
            {q.data?.plans.map((p) => <option key={p.id} value={p.id}>{p.name}</option>)}
          </select></label>
        <p className="text-[11px] text-neon">Ex. {form.vip_threshold} amis = 1 « {q.data?.plans.find((p) => p.id === form.vip_plan_id)?.name} » offert (à chaque palier).</p>
      </div>
      <button type="button" onClick={() => void save()} className="h-11 w-full rounded-full bg-neon text-sm font-extrabold text-neon-foreground">Enregistrer</button>
    </div>
  );
}
