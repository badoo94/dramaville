import { useEffect, useRef, useState } from "react";
import { Link } from "@tanstack/react-router";
import { CheckCircle2, Crown } from "lucide-react";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/hooks/use-auth";
import { AuthCard } from "@/components/AuthCard";

/** Post-payment landing: credits the plan to the signed-in viewer as soon as the page opens. */
export function PlanSuccess({ planId, label }: { planId: string; label: string }) {
  const { user, ready, refreshProfile } = useAuth();
  const [until, setUntil] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const done = useRef(false);

  useEffect(() => {
    if (!user || done.current) return;
    done.current = true;
    void supabase.rpc("grant_plan", { _plan_id: planId }).then(({ data, error: err }) => {
      if (err) setError("Activation impossible. Réessayez ou contactez-nous.");
      else { setUntil(data as string); refreshProfile(); }
    });
  }, [user, planId, refreshProfile]);

  return (
    <div className="flex min-h-dvh flex-col items-center justify-center gap-4 bg-background px-4 text-center">
      {!ready ? null : !user ? (
        <AuthCard title="Connectez-vous pour activer votre plan" subtitle={`Paiement reçu pour « ${label} ». Connectez-vous au compte à créditer.`} />
      ) : error ? (
        <p className="text-sm text-destructive">{error}</p>
      ) : !until ? (
        <p className="text-sm text-muted-foreground">Activation de votre accès VIP…</p>
      ) : (
        <div className="max-w-sm rounded-3xl border border-neon/40 bg-neon/5 p-6">
          <CheckCircle2 className="mx-auto h-12 w-12 text-neon" />
          <h1 className="mt-3 text-lg font-extrabold text-foreground">Paiement confirmé !</h1>
          <p className="mt-1 flex items-center justify-center gap-1 text-sm font-bold text-vip"><Crown className="h-4 w-4" /> {label}</p>
          <p className="mt-2 text-xs text-muted-foreground">
            Accès VIP actif jusqu'au {new Date(until).toLocaleDateString("fr-FR", { day: "numeric", month: "long", year: "numeric" })}.
          </p>
          <Link to="/" className="mt-5 inline-block rounded-full bg-neon px-6 py-2.5 text-sm font-extrabold text-neon-foreground">Regarder maintenant</Link>
        </div>
      )}
    </div>
  );
}
