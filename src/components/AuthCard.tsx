import { Button } from "@/components/ui/button";
import { useState } from "react";
import { toast } from "sonner";
import { supabase } from "@/integrations/supabase/client";
import { REF_STORAGE_KEY } from "@/hooks/use-auth";

export function AuthCard({ title = "Connexion", subtitle }: { title?: string; subtitle?: string }) {
  const [mode, setMode] = useState<"in" | "up">("in");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [busy, setBusy] = useState(false);

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    setBusy(true);
    try {
      if (mode === "up") {
        const ref = window.localStorage.getItem(REF_STORAGE_KEY);
        const { data, error } = await supabase.auth.signUp({
          email,
          password,
          options: { emailRedirectTo: window.location.origin + "/auth", ...(ref ? { data: { ref } } : {}) },
        });
        if (error) throw error;
        if (!data.session) toast.success("Vérifiez votre e-mail pour confirmer votre compte.");
      } else {
        const { error } = await supabase.auth.signInWithPassword({ email, password });
        if (error) throw error;
        toast.success("Connexion réussie");
      }
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Erreur de connexion");
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="w-full max-w-sm rounded-2xl border border-border bg-surface p-5">
      <h2 className="text-base font-extrabold text-foreground">{title}</h2>
      {subtitle && <p className="mt-1 text-xs text-muted-foreground">{subtitle}</p>}
      <form onSubmit={submit} className="mt-4 space-y-2.5">
        <input type="email" required value={email} onChange={(e) => setEmail(e.target.value)} placeholder="E-mail" aria-label="E-mail" className="h-10 w-full rounded-xl border border-border bg-surface-elevated px-3 text-sm text-foreground" />
        <input type="password" required minLength={6} value={password} onChange={(e) => setPassword(e.target.value)} placeholder="Mot de passe" aria-label="Mot de passe" className="h-10 w-full rounded-xl border border-border bg-surface-elevated px-3 text-sm text-foreground" />
        <Button variant="ghost" type="submit" disabled={busy} className="h-10 w-full rounded-full bg-primary text-sm font-extrabold text-primary-foreground disabled:opacity-50">
          {mode === "in" ? "Se connecter" : "Créer mon compte"}
        </Button>
      </form>
      <Button variant="ghost" type="button" onClick={() => setMode(mode === "in" ? "up" : "in")} className="mt-3 w-full text-xs font-bold text-primary">
        {mode === "in" ? "Pas de compte ? Inscrivez-vous" : "Déjà inscrit ? Connectez-vous"}
      </Button>
    </div>
  );
}
