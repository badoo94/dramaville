import { useQuery } from "@tanstack/react-query";
import { Copy, Crown, Gift, LogOut, Share2 } from "lucide-react";
import { toast } from "sonner";
import { supabase } from "@/integrations/supabase/client";
import { isActiveUntil, useAuth } from "@/hooks/use-auth";
import { AuthCard } from "@/components/AuthCard";

function formatDate(d: string) {
  return new Date(d).toLocaleDateString("fr-FR", { day: "numeric", month: "long" });
}

export function VipPlansPanel() {
  const { profile } = useAuth();
  const plans = useQuery({
    queryKey: ["plans"],
    queryFn: async () => {
      const { data, error } = await supabase.from("plans").select("*").eq("is_active", true).order("sort_order");
      if (error) throw error;
      return data;
    },
  });
  const active = (scope: string) => (scope === "afro" ? profile?.vip_afro_until : profile?.vip_general_until) ?? null;

  return (
    <div className="space-y-2.5">
      {plans.data?.length === 0 && <p className="text-xs text-muted-foreground">Aucune formule disponible pour le moment.</p>}
      {plans.data?.map((p) => {
        const until = active(p.scope);
        const on = isActiveUntil(until);
        return (
          <div key={p.id} className={`rounded-2xl border p-4 ${p.scope === "afro" ? "border-neon/40 bg-neon/5" : "border-vip/40 bg-vip/5"}`}>
            <div className="flex items-center justify-between gap-3">
              <div className="min-w-0">
                <p className="text-sm font-extrabold text-foreground">{p.name}</p>
                <p className="text-[11px] text-muted-foreground">
                  {p.days} jours · {p.scope === "afro" ? "catalogue Afro Drama" : "catalogue complet"}
                </p>
              </div>
              <span className="shrink-0 text-sm font-black text-foreground">{p.price_label}</span>
            </div>
            <button type="button" onClick={() => toast("Le paiement en ligne sera bientôt disponible.")}
              className={`mt-3 w-full rounded-full py-2 text-xs font-extrabold ${p.scope === "afro" ? "bg-neon text-neon-foreground" : "bg-vip text-vip-foreground"}`}>
              {on && until ? `Actif jusqu'au ${formatDate(until)} · Prolonger` : "S'abonner"}
            </button>
          </div>
        );
      })}
    </div>
  );
}

export function ReferralPanel() {
  const { user, profile } = useAuth();
  const settings = useQuery({
    queryKey: ["referral-settings-public"],
    queryFn: async () => (await supabase.from("referral_settings").select("*").eq("id", 1).single()).data,
  });
  const count = useQuery({
    queryKey: ["referral-count", user?.id],
    enabled: !!user,
    queryFn: async () => (await supabase.from("referrals").select("id", { count: "exact", head: true }).eq("referrer_id", user!.id)).count ?? 0,
  });

  if (!user) {
    return <AuthCard title="Parrainez vos amis" subtitle="Connectez-vous pour obtenir votre lien de parrainage et gagner des récompenses." />;
  }
  if (!profile) return null;

  const link = `${window.location.origin}/?ref=${profile.referral_code}`;
  const msg = `Regarde des séries Afro Drama avec moi ! Inscris-toi ici : ${link}`;
  const s = settings.data;

  async function copy() {
    try {
      await navigator.clipboard.writeText(link);
      toast.success("Lien copié !");
    } catch {
      toast.error("Copie impossible");
    }
  }

  return (
    <section className="space-y-3 rounded-2xl border border-neon/40 bg-neon/5 p-4">
      <div className="flex items-center justify-between">
        <h2 className="flex items-center gap-2 text-sm font-extrabold text-neon"><Gift className="h-4 w-4" /> Parrainage</h2>
        <span className="text-[11px] font-bold text-foreground">{count.data ?? 0} ami(s) inscrit(s)</span>
      </div>
      {s && (
        <p className="text-xs text-muted-foreground">
          {s.coins_enabled && `+${s.coins_per_invite} pièces par ami inscrit. `}
          {s.vip_enabled && `${s.vip_threshold} amis = 1 plan VIP offert.`}
        </p>
      )}
      <div className="flex gap-2">
        <input readOnly value={link} aria-label="Mon lien de parrainage" className="h-10 min-w-0 flex-1 rounded-full border border-neon/40 bg-background px-3 text-xs text-foreground" />
        <button type="button" onClick={() => void copy()} className="flex shrink-0 items-center gap-1 rounded-full bg-neon px-4 text-xs font-extrabold text-neon-foreground">
          <Copy className="h-3.5 w-3.5" /> Copier
        </button>
      </div>
      <div className="grid grid-cols-4 gap-2 text-[11px] font-bold">
        <a href={`https://wa.me/?text=${encodeURIComponent(msg)}`} target="_blank" rel="noreferrer" className="rounded-full bg-surface-elevated py-2 text-center text-foreground">WhatsApp</a>
        <a href={`sms:?&body=${encodeURIComponent(msg)}`} className="rounded-full bg-surface-elevated py-2 text-center text-foreground">SMS</a>
        <a href={`https://t.me/share/url?url=${encodeURIComponent(link)}&text=${encodeURIComponent("Regarde des séries Afro Drama avec moi !")}`} target="_blank" rel="noreferrer" className="rounded-full bg-surface-elevated py-2 text-center text-foreground">Telegram</a>
        <button type="button" onClick={() => { if (navigator.share) void navigator.share({ title: "Afro Drama Hub", text: msg, url: link }).catch(() => {}); else void copy(); }} className="flex items-center justify-center gap-1 rounded-full bg-surface-elevated py-2 text-foreground">
          <Share2 className="h-3 w-3" /> Plus
        </button>
      </div>
    </section>
  );
}

export function AccountStatus() {
  const { user, profile } = useAuth();
  if (!user) return null;
  return (
    <div className="flex items-center justify-between gap-2 rounded-xl border border-border bg-surface px-3 py-2">
      <div className="min-w-0 text-[11px]">
        <p className="truncate font-bold text-foreground">{user.email}</p>
        <p className="flex flex-wrap gap-2 text-muted-foreground">
          {isActiveUntil(profile?.vip_afro_until) && <span className="inline-flex items-center gap-1 text-neon"><Crown className="h-3 w-3" /> Afro VIP</span>}
          {isActiveUntil(profile?.vip_general_until) && <span className="inline-flex items-center gap-1 text-vip"><Crown className="h-3 w-3" /> Général VIP</span>}
        </p>
      </div>
      <button type="button" onClick={() => void supabase.auth.signOut()} aria-label="Se déconnecter" className="shrink-0 text-muted-foreground hover:text-foreground">
        <LogOut className="h-4 w-4" />
      </button>
    </div>
  );
}
