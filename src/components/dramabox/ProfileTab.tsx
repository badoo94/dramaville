import { useState } from "react";
import { useQueryClient } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import {
  Bell,
  Check,
  Coins,
  Crown,
  KeyRound,
  PlayCircle,
  Settings,
  Share2,
} from "lucide-react";
import { toast } from "sonner";
import { testDramaApiKey } from "@/lib/dramabox.functions";
import { useAppStore } from "@/lib/app-store";
import { AccountStatus, ReferralPanel, VipPlansPanel } from "./AccountPanels";

type ProfileSection = "rewards" | "vip" | "api";

const CHECKIN_DAYS = [
  { day: 1, reward: 40 },
  { day: 2, reward: 40 },
  { day: 3, reward: 40 },
  { day: 4, reward: 40 },
  { day: 5, reward: 50 },
  { day: 6, reward: 50 },
];

const MISSIONS = [
  {
    id: "push-notif",
    title: "Notifications Push",
    desc: "Activez les alertes pour les nouveaux épisodes",
    reward: 20,
    icon: Bell,
  },
  {
    id: "watch-10m",
    title: "Regarder 10 min",
    desc: "Complétez une session de visionnage DramaBox",
    reward: 30,
    icon: PlayCircle,
  },
  {
    id: "share-drama",
    title: "Partager un drama",
    desc: "Recommandez une série courte à un ami",
    reward: 50,
    icon: Share2,
  },
];

const COIN_PACKS = [
  { id: "pack-300", coins: 300, bonus: "+30 offerts", price: "2,99 €" },
  { id: "pack-1000", coins: 1000, bonus: "+150 offerts", price: "8,99 €", popular: true },
  { id: "pack-2500", coins: 2500, bonus: "+500 offerts", price: "19,99 €" },
];

export function ProfileTab({ apiSource }: { apiSource: "live" | "fallback" }) {
  const queryClient = useQueryClient();
  const {
    state,
    performDailyCheckIn,
    claimMission,
    addCoins,
    setCustomApiKey,
    totalCoins,
  } = useAppStore();

  const [section, setSection] = useState<ProfileSection>("rewards");
  const [keyInput, setKeyInput] = useState(state.customApiKey);
  const [testingKey, setTestingKey] = useState(false);
  const runKeyTest = useServerFn(testDramaApiKey);

  const today = new Date().toISOString().slice(0, 10);
  const checkedInToday = state.lastCheckInDate === today;

  async function handleSaveAndTestKey(e: React.FormEvent) {
    e.preventDefault();
    const cleaned = keyInput.trim();
    setCustomApiKey(cleaned);
    setTestingKey(true);
    try {
      const res = await runKeyTest({ data: cleaned ? { apiKey: cleaned } : {} });
      if (res.ok) {
        toast.success(res.message);
      } else {
        toast.warning(res.message);
      }
      await queryClient.invalidateQueries({ queryKey: ["dramabox-catalog"] });
    } catch {
      toast.error("Impossible de vérifier la clé API pour le moment.");
    } finally {
      setTestingKey(false);
    }
  }

  return (
    <div className="pb-24">
      {/* Header & Tabs */}
      <header className="sticky top-0 z-30 bg-background/90 backdrop-blur-md border-b border-border px-4 pt-4 pb-2.5">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-5">
            <button
              type="button"
              onClick={() => setSection("rewards")}
              className={`relative pb-1.5 text-sm font-extrabold transition-colors ${
                section === "rewards" ? "text-foreground" : "text-muted-foreground"
              }`}
            >
              Récompenses
              {section === "rewards" && (
                <span className="absolute bottom-0 left-0 right-0 h-0.5 rounded-full bg-primary" />
              )}
            </button>
            <button
              type="button"
              onClick={() => setSection("vip")}
              className={`relative pb-1.5 text-sm font-extrabold transition-colors ${
                section === "vip" ? "text-vip" : "text-muted-foreground"
              }`}
            >
              Boutique VIP
              {section === "vip" && (
                <span className="absolute bottom-0 left-0 right-0 h-0.5 rounded-full bg-vip" />
              )}
            </button>
          </div>
          <button
            type="button"
            onClick={() => setSection(section === "api" ? "rewards" : "api")}
            aria-label="Configuration API DramaBox"
            className={`flex h-8 w-8 items-center justify-center rounded-full border transition-colors ${
              section === "api"
                ? "border-primary bg-primary/15 text-primary"
                : "border-border bg-surface text-muted-foreground hover:text-foreground"
            }`}
          >
            <Settings className="h-4 w-4" />
          </button>
        </div>
      </header>

      <div className="space-y-5 px-4 pt-4">
        <AccountStatus />
        {/* Wallet balance card */}
        <section className="flex items-center justify-between rounded-2xl border border-border bg-gradient-to-r from-surface via-surface-elevated to-surface p-4">
          <div>
            <p className="text-xs font-medium text-muted-foreground">Mon Solde</p>
            <div className="mt-1 flex items-baseline gap-2">
              <span className="text-3xl font-black tracking-tight text-foreground tabular-nums">
                {totalCoins.toLocaleString("fr-FR")}
              </span>
              <span className="text-xs font-bold text-vip">pièces</span>
            </div>
            {state.isVip && (
              <span className="mt-1.5 inline-flex items-center gap-1 rounded-full bg-vip/20 px-2.5 py-0.5 text-[10px] font-bold text-vip">
                <Crown className="h-3 w-3" /> Membre VIP Actif
              </span>
            )}
          </div>
          <div className="flex h-14 w-14 items-center justify-center rounded-full bg-vip/20 border border-vip/40 text-vip shadow-lg shadow-vip/15">
            <Coins className="h-7 w-7" />
          </div>
        </section>

        {section === "rewards" && (
          <>
            <ReferralPanel />
            {/* Daily Check-in */}
            <section className="rounded-2xl border border-border bg-surface p-4">
              <div className="flex items-center justify-between">
                <h2 className="text-sm font-extrabold text-foreground">
                  Série de connexion :{" "}
                  <span className="text-primary">{state.checkInStreak} Jour(s)</span>
                </h2>
                <span className="text-[11px] text-muted-foreground">Bonus chaque jour</span>
              </div>

              <div className="mt-3 grid grid-cols-6 gap-1.5">
                {CHECKIN_DAYS.map((item) => {
                  const done = item.day <= state.checkInStreak;
                  const isNext = item.day === state.checkInStreak + 1 && !checkedInToday;
                  return (
                    <div
                      key={item.day}
                      className={`flex flex-col items-center justify-center rounded-xl border py-2 text-center ${
                        isNext
                          ? "border-primary bg-primary/20 text-foreground"
                          : done
                            ? "border-primary/40 bg-primary/10 text-foreground"
                            : "border-border bg-surface-elevated text-muted-foreground"
                      }`}
                    >
                      <span className="text-[10px] font-bold">J{item.day}</span>
                      <span className="mt-1 flex h-5 w-5 items-center justify-center rounded-full bg-vip/20 text-vip">
                        {done ? <Check className="h-3 w-3" /> : <Coins className="h-3 w-3" />}
                      </span>
                      <span className="mt-1 text-[10px] font-extrabold">{item.reward}</span>
                    </div>
                  );
                })}
              </div>

              <div className="mt-3 flex items-center gap-3 rounded-xl border border-vip/30 bg-vip/10 p-3">
                <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-vip/20 text-vip">
                  <Crown className="h-5 w-5" />
                </div>
                <div>
                  <p className="text-[10px] font-bold uppercase text-vip">Spécial Jour 7</p>
                  <p className="text-xs font-extrabold text-foreground">
                    Débloquez 1 Jour VIP Gratuit
                  </p>
                </div>
              </div>

              <button
                type="button"
                onClick={performDailyCheckIn}
                disabled={checkedInToday}
                className="mt-3 w-full rounded-full bg-primary py-2.5 text-sm font-extrabold text-primary-foreground shadow-lg shadow-primary/30 transition-opacity hover:opacity-95 disabled:opacity-50"
              >
                {checkedInToday ? "Check-in déjà validé aujourd'hui" : "Valider le Check-in"}
              </button>
            </section>

            {/* Daily Missions */}
            <section className="rounded-2xl border border-border bg-surface p-4">
              <h2 className="text-sm font-extrabold text-foreground">Gagner des pièces</h2>
              <div className="mt-3 space-y-3">
                {MISSIONS.map((m) => {
                  const claimed = state.claimedMissions.includes(m.id);
                  const Icon = m.icon;
                  return (
                    <div
                      key={m.id}
                      className="flex items-center justify-between gap-3 rounded-xl bg-surface-elevated p-3"
                    >
                      <div className="flex items-center gap-3 min-w-0">
                        <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-primary/15 text-primary">
                          <Icon className="h-4 w-4" />
                        </span>
                        <div className="min-w-0">
                          <p className="truncate text-xs font-bold text-foreground">
                            {m.title}{" "}
                            <span className="text-vip font-extrabold">+{m.reward}</span>
                          </p>
                          <p className="truncate text-[11px] text-muted-foreground">{m.desc}</p>
                        </div>
                      </div>
                      <button
                        type="button"
                        disabled={claimed}
                        onClick={() => claimMission(m.id, m.reward, m.title)}
                        className={`shrink-0 rounded-full px-3.5 py-1.5 text-xs font-bold transition-colors ${
                          claimed
                            ? "bg-muted text-muted-foreground"
                            : "bg-primary text-primary-foreground hover:opacity-90"
                        }`}
                      >
                        {claimed ? "Reçu" : "Réclamer"}
                      </button>
                    </div>
                  );
                })}
              </div>
            </section>
          </>
        )}

        {section === "vip" && (
          <section className="space-y-4">
            <VipPlansPanel />

            <div className="rounded-2xl border border-border bg-surface p-4">
              <h3 className="text-sm font-extrabold text-foreground">Boutique de Recharge</h3>
              <div className="mt-3 grid grid-cols-1 sm:grid-cols-3 gap-2.5">
                {COIN_PACKS.map((pack) => (
                  <button
                    key={pack.id}
                    type="button"
                    onClick={() =>
                      addCoins(pack.coins, `+${pack.coins} pièces rechargées (${pack.price} simulé)`)
                    }
                    className={`flex flex-col items-center rounded-xl border p-3.5 text-center transition-colors hover:border-primary ${
                      pack.popular
                        ? "border-primary bg-primary/10"
                        : "border-border bg-surface-elevated"
                    }`}
                  >
                    <span className="text-lg font-black text-foreground">{pack.coins}</span>
                    <span className="text-[11px] font-bold text-vip">{pack.bonus}</span>
                    <span className="mt-2 rounded-full bg-foreground px-3 py-1 text-xs font-extrabold text-background">
                      {pack.price}
                    </span>
                  </button>
                ))}
              </div>
            </div>
          </section>
        )}

        {section === "api" && (
          <section className="rounded-2xl border border-border bg-surface p-4">
            <div className="flex items-center justify-between">
              <h2 className="flex items-center gap-2 text-sm font-extrabold text-foreground">
                <KeyRound className="h-4 w-4 text-primary" /> Configuration API DramaBox
              </h2>
              <span
                className={`rounded-full px-2.5 py-0.5 text-[10px] font-bold ${
                  apiSource === "live"
                    ? "bg-emerald-500/15 text-emerald-400"
                    : "bg-vip/15 text-vip"
                }`}
              >
                {apiSource === "live" ? "APIShort En Direct" : "Mode Secours"}
              </span>
            </div>
            <p className="mt-1.5 text-xs text-muted-foreground">
              Tous les endpoints DramaBox utilisent la langue française (lang=fr). Laissez vide pour
              utiliser la clé serveur par défaut.
            </p>
            <form onSubmit={handleSaveAndTestKey} className="mt-3 space-y-3">
              <div>
                <label htmlFor="apishort-key" className="block text-xs font-bold text-foreground">
                  Clé APIShort (optionnelle)
                </label>
                <input
                  id="apishort-key"
                  type="password"
                  value={keyInput}
                  onChange={(e) => setKeyInput(e.target.value)}
                  placeholder="vbs_..."
                  className="mt-1 h-10 w-full rounded-xl border border-border bg-surface-elevated px-3 text-xs text-foreground placeholder:text-muted-foreground focus:border-primary focus:outline-none"
                />
              </div>
              <div className="flex items-center gap-2">
                <button
                  type="submit"
                  disabled={testingKey}
                  className="rounded-full bg-primary px-4 py-2 text-xs font-bold text-primary-foreground hover:opacity-95 disabled:opacity-50"
                >
                  {testingKey ? "Vérification..." : "Enregistrer et tester"}
                </button>
                {state.customApiKey && (
                  <button
                    type="button"
                    onClick={() => {
                      setKeyInput("");
                      setCustomApiKey("");
                      queryClient.invalidateQueries({ queryKey: ["dramabox-catalog"] });
                      toast("Clé par défaut restaurée");
                    }}
                    className="rounded-full border border-border px-3.5 py-2 text-xs font-semibold text-muted-foreground hover:text-foreground"
                  >
                    Réinitialiser
                  </button>
                )}
              </div>
            </form>
          </section>
        )}
      </div>
    </div>
  );
}