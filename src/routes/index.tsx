import { createFileRoute } from "@tanstack/react-router";
import { queryOptions, useSuspenseQuery } from "@tanstack/react-query";
import { Bookmark, Flame, Home, Trophy, User } from "lucide-react";
import { getDramaCatalog } from "@/lib/dramabox.functions";
import { AppStoreProvider, useAppStore, type AppTab } from "@/lib/app-store";
import { HomeTab } from "@/components/dramabox/HomeTab";
import { ForYouTab } from "@/components/dramabox/ForYouTab";
import { PlaylistTab } from "@/components/dramabox/PlaylistTab";
import { RankingTab } from "@/components/dramabox/RankingTab";
import { ProfileTab } from "@/components/dramabox/ProfileTab";
import { DramaOverlays } from "@/components/dramabox/DramaOverlays";

const catalogQueryOptions = (apiKey?: string) =>
  queryOptions({
    queryKey: ["dramabox-catalog", apiKey ?? "default"],
    queryFn: () => getDramaCatalog({ data: apiKey ? { apiKey } : {} }),
    staleTime: 5 * 60 * 1000,
  });

export const Route = createFileRoute("/")({
  head: () => ({
    meta: [
      { title: "DramaBox FR — Séries Courtes en Streaming HD" },
      {
        name: "description",
        content:
          "Découvrez toutes les séries courtes DramaBox en français : tendances, Pour Vous en 9:16, classement Top 10, Ma Liste et récompenses.",
      },
      { property: "og:title", content: "DramaBox FR — Séries Courtes en Streaming HD" },
      {
        property: "og:description",
        content:
          "Regardez vos séries courtes DramaBox en français avec lecteur vertical HD et déblocage d'épisodes.",
      },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
    ],
  }),
  loader: ({ context }) => context.queryClient.ensureQueryData(catalogQueryOptions()),
  component: DramaBoxApp,
});

const NAV_TABS: { id: AppTab; label: string; icon: typeof Home }[] = [
  { id: "home", label: "Accueil", icon: Home },
  { id: "foryou", label: "Pour Vous", icon: Flame },
  { id: "playlist", label: "Ma Liste", icon: Bookmark },
  { id: "ranking", label: "Classement", icon: Trophy },
  { id: "profile", label: "Profil", icon: User },
];

function DramaBoxApp() {
  return (
    <AppStoreProvider>
      <DramaBoxShell />
    </AppStoreProvider>
  );
}

function DramaBoxShell() {
  const { state, activeTab, setActiveTab } = useAppStore();
  const { data: catalog } = useSuspenseQuery(
    catalogQueryOptions(state.customApiKey || undefined),
  );

  return (
    <div className="min-h-dvh bg-background text-foreground">
      <main className="mx-auto w-full max-w-5xl">
        {activeTab === "home" && <HomeTab catalog={catalog} />}
        {activeTab === "foryou" && <ForYouTab catalog={catalog} />}
        {activeTab === "playlist" && <PlaylistTab />}
        {activeTab === "ranking" && <RankingTab catalog={catalog} />}
        {activeTab === "profile" && <ProfileTab apiSource={catalog.source} />}
      </main>

      {/* Persistent bottom tab bar */}
      <nav
        aria-label="Navigation principale"
        className="fixed bottom-0 inset-x-0 z-30 border-t border-border bg-background/95 backdrop-blur-md"
      >
        <div className="mx-auto grid h-16 w-full max-w-5xl grid-cols-5">
          {NAV_TABS.map((tab) => {
            const Icon = tab.icon;
            const active = activeTab === tab.id;
            return (
              <button
                key={tab.id}
                type="button"
                onClick={() => setActiveTab(tab.id)}
                aria-current={active ? "page" : undefined}
                className={`flex flex-col items-center justify-center gap-1 text-[10px] font-bold transition-colors ${
                  active ? "text-primary" : "text-muted-foreground hover:text-foreground"
                }`}
              >
                <Icon className={`h-5 w-5 ${active ? "scale-105" : ""}`} />
                <span>{tab.label}</span>
              </button>
            );
          })}
        </div>
      </nav>

      <DramaOverlays />
    </div>
  );
}
