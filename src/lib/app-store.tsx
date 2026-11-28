import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
  type ReactNode,
} from "react";
import { toast } from "sonner";
import type { DramaItem } from "./dramabox.types";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/hooks/use-auth";

export type AppTab = "home" | "foryou" | "playlist" | "ranking" | "profile";

export interface WatchHistoryEntry {
  drama: DramaItem;
  episodeIndex: number;
  currentTime: number;
  duration: number;
  updatedAt: number;
}

export interface PersistedState {
  coins: number;
  isVip: boolean;
  checkInStreak: number;
  lastCheckInDate: string | null;
  claimedMissions: string[];
  favorites: DramaItem[];
  likedIds: string[];
  downloads: DramaItem[];
  watchHistory: Record<string, WatchHistoryEntry>;
  unlockedEpisodes: Record<string, number[]>;
  customApiKey: string;
}

const STORAGE_KEY = "dramabox_fr_state_v1";
export const EPISODE_UNLOCK_COST = 50;
export const FREE_EPISODE_COUNT = 5;

const DEFAULT_STATE: PersistedState = {
  coins: 3240,
  isVip: false,
  checkInStreak: 1,
  lastCheckInDate: null,
  claimedMissions: [],
  favorites: [],
  likedIds: [],
  downloads: [],
  watchHistory: {},
  unlockedEpisodes: {},
  customApiKey: "",
};

export function isEpisodeUnlocked(
  state: Pick<PersistedState, "isVip" | "unlockedEpisodes">,
  bookId: string,
  episodeIndex: number,
  opts?: { isFree?: boolean },
): boolean {
  if (opts?.isFree ?? episodeIndex < FREE_EPISODE_COUNT) return true;
  if (state.isVip) return true;
  const unlocked = state.unlockedEpisodes[bookId];
  return Array.isArray(unlocked) && unlocked.includes(episodeIndex);
}

/**
 * VIP access per catalogue: the Afro Drama plan unlocks Afro Drama series, the General plan
 * unlocks the rest of the catalogue. The local bonus VIP (check-in day 7) unlocks both.
 */
export function hasVipAccess(
  scope: "afro" | "general",
  access: { localVip: boolean; afroUntil: string | null; generalUntil: string | null },
  now = Date.now(),
): boolean {
  if (access.localVip) return true;
  const until = scope === "afro" ? access.afroUntil : access.generalUntil;
  return !!until && new Date(until).getTime() > now;
}

interface PaywallTarget {
  drama: DramaItem;
  episodeIndex: number;
  onUnlocked?: () => void;
}

interface PlayerTarget {
  drama: DramaItem;
  episodeIndex: number;
}

interface AppStoreValue {
  state: PersistedState;
  activeTab: AppTab;
  setActiveTab: (tab: AppTab) => void;
  detailDrama: DramaItem | null;
  openDetail: (drama: DramaItem) => void;
  closeDetail: () => void;
  playerTarget: PlayerTarget | null;
  openPlayer: (drama: DramaItem, episodeIndex?: number) => void;
  closePlayer: () => void;
  episodeDrawerDrama: { drama: DramaItem; currentIndex: number; onSelect: (idx: number) => void } | null;
  openEpisodeDrawer: (drama: DramaItem, currentIndex: number, onSelect: (idx: number) => void) => void;
  closeEpisodeDrawer: () => void;
  paywallTarget: PaywallTarget | null;
  openPaywall: (drama: DramaItem, episodeIndex: number, onUnlocked?: () => void) => void;
  closePaywall: () => void;
  toggleFavorite: (drama: DramaItem) => void;
  toggleLike: (bookId: string) => void;
  toggleDownload: (drama: DramaItem) => void;
  recordProgress: (drama: DramaItem, episodeIndex: number, currentTime: number, duration: number) => void;
  removeHistory: (bookId: string) => void;
  unlockEpisodeWithCoins: (bookId: string, episodeIndex: number) => boolean;
  activateVip: (label?: string) => void;
  addCoins: (amount: number, reason?: string) => void;
  performDailyCheckIn: () => void;
  claimMission: (missionId: string, reward: number, title: string) => void;
  setCustomApiKey: (key: string) => void;
  /** Local wallet + coins stored on the signed-in account (referral rewards). */
  totalCoins: number;
  vipFor: (drama: DramaItem) => boolean;
  canWatch: (drama: DramaItem, episodeIndex: number, isFree?: boolean) => boolean;
}

const AppStoreContext = createContext<AppStoreValue | null>(null);

function todayKey(): string {
  return new Date().toISOString().slice(0, 10);
}

export function AppStoreProvider({ children }: { children: ReactNode }) {
  const [state, setState] = useState<PersistedState>(DEFAULT_STATE);
  const [hydrated, setHydrated] = useState(false);
  const [activeTab, setActiveTab] = useState<AppTab>("home");
  const [detailDrama, setDetailDrama] = useState<DramaItem | null>(null);
  const [playerTarget, setPlayerTarget] = useState<PlayerTarget | null>(null);
  const [episodeDrawerDrama, setEpisodeDrawerDrama] = useState<{
    drama: DramaItem;
    currentIndex: number;
    onSelect: (idx: number) => void;
  } | null>(null);
  const [paywallTarget, setPaywallTarget] = useState<PaywallTarget | null>(null);

  useEffect(() => {
    try {
      const raw = window.localStorage.getItem(STORAGE_KEY);
      if (raw) {
        const parsed = JSON.parse(raw) as Partial<PersistedState>;
        setState((prev) => ({ ...prev, ...parsed }));
      }
    } catch {
      // Ignore malformed storage
    }
    setHydrated(true);
  }, []);

  useEffect(() => {
    if (!hydrated) return;
    try {
      window.localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
    } catch {
      // Ignore quota errors
    }
  }, [state, hydrated]);

  const openDetail = useCallback((drama: DramaItem) => setDetailDrama(drama), []);
  const closeDetail = useCallback(() => setDetailDrama(null), []);

  const openPlayer = useCallback((drama: DramaItem, episodeIndex?: number) => {
    setDetailDrama(null);
    setState((curr) => {
      const saved = curr.watchHistory[drama.bookId];
      const targetIndex = episodeIndex ?? saved?.episodeIndex ?? 0;
      setPlayerTarget({ drama, episodeIndex: targetIndex });
      return curr;
    });
  }, []);
  const closePlayer = useCallback(() => setPlayerTarget(null), []);

  const openEpisodeDrawer = useCallback(
    (drama: DramaItem, currentIndex: number, onSelect: (idx: number) => void) => {
      setEpisodeDrawerDrama({ drama, currentIndex, onSelect });
    },
    [],
  );
  const closeEpisodeDrawer = useCallback(() => setEpisodeDrawerDrama(null), []);

  const openPaywall = useCallback(
    (drama: DramaItem, episodeIndex: number, onUnlocked?: () => void) => {
      setPaywallTarget(onUnlocked ? { drama, episodeIndex, onUnlocked } : { drama, episodeIndex });
    },
    [],
  );
  const closePaywall = useCallback(() => setPaywallTarget(null), []);

  const toggleFavorite = useCallback((drama: DramaItem) => {
    setState((prev) => {
      const exists = prev.favorites.some((f) => f.bookId === drama.bookId);
      if (exists) {
        toast("Retiré de vos favoris");
        return { ...prev, favorites: prev.favorites.filter((f) => f.bookId !== drama.bookId) };
      }
      toast.success(`« ${drama.bookName} » ajouté à vos favoris`);
      return { ...prev, favorites: [drama, ...prev.favorites] };
    });
  }, []);

  const toggleLike = useCallback((bookId: string) => {
    setState((prev) => {
      const exists = prev.likedIds.includes(bookId);
      return {
        ...prev,
        likedIds: exists ? prev.likedIds.filter((id) => id !== bookId) : [...prev.likedIds, bookId],
      };
    });
  }, []);

  const toggleDownload = useCallback((drama: DramaItem) => {
    setState((prev) => {
      const exists = prev.downloads.some((d) => d.bookId === drama.bookId);
      if (exists) {
        toast("Téléchargement hors-ligne supprimé");
        return { ...prev, downloads: prev.downloads.filter((d) => d.bookId !== drama.bookId) };
      }
      toast.success(`« ${drama.bookName} » sauvegardé pour lecture hors-ligne`);
      return { ...prev, downloads: [drama, ...prev.downloads] };
    });
  }, []);

  const recordProgress = useCallback(
    (drama: DramaItem, episodeIndex: number, currentTime: number, duration: number) => {
      setState((prev) => ({
        ...prev,
        watchHistory: {
          ...prev.watchHistory,
          [drama.bookId]: {
            drama,
            episodeIndex,
            currentTime,
            duration: duration > 0 ? duration : 150,
            updatedAt: Date.now(),
          },
        },
      }));
    },
    [],
  );

  const removeHistory = useCallback((bookId: string) => {
    setState((prev) => {
      const next = { ...prev.watchHistory };
      delete next[bookId];
      return { ...prev, watchHistory: next };
    });
    toast("Supprimé de l'historique");
  }, []);

  const { user, profile, refreshProfile } = useAuth();
  const accountCoins = profile?.coins ?? 0;
  const totalCoins = state.coins + accountCoins;

  const vipFor = useCallback(
    (drama: DramaItem) =>
      hasVipAccess(drama.scope ?? "general", {
        localVip: state.isVip,
        afroUntil: profile?.vip_afro_until ?? null,
        generalUntil: profile?.vip_general_until ?? null,
      }),
    [state.isVip, profile],
  );

  const canWatch = useCallback(
    (drama: DramaItem, episodeIndex: number, isFree?: boolean) =>
      isEpisodeUnlocked(
        { isVip: vipFor(drama), unlockedEpisodes: state.unlockedEpisodes },
        drama.bookId,
        episodeIndex,
        isFree === undefined ? undefined : { isFree },
      ),
    [vipFor, state.unlockedEpisodes],
  );

  const unlockEpisodeWithCoins = useCallback(
    (bookId: string, episodeIndex: number): boolean => {
      const markUnlocked = (spendLocal: boolean) =>
        setState((prev) => ({
          ...prev,
          coins: spendLocal ? prev.coins - EPISODE_UNLOCK_COST : prev.coins,
          unlockedEpisodes: {
            ...prev.unlockedEpisodes,
            [bookId]: [...(prev.unlockedEpisodes[bookId] ?? []), episodeIndex],
          },
        }));
      if (state.coins >= EPISODE_UNLOCK_COST) {
        markUnlocked(true);
      } else if (user && accountCoins >= EPISODE_UNLOCK_COST) {
        markUnlocked(false);
        void supabase.rpc("spend_coins", { _amount: EPISODE_UNLOCK_COST }).then(() => refreshProfile());
      } else {
        toast.error("Solde insuffisant. Rechargez vos pièces ou passez VIP !");
        return false;
      }
      toast.success(`Épisode ${episodeIndex + 1} débloqué (-${EPISODE_UNLOCK_COST} pièces)`);
      return true;
    },
    [state.coins, user, accountCoins, refreshProfile],
  );

  const activateVip = useCallback((label = "Pass VIP Illimité") => {
    setState((prev) => ({ ...prev, isVip: true }));
    toast.success(`${label} activé ! Tous les épisodes DramaBox sont débloqués.`);
  }, []);

  const addCoins = useCallback((amount: number, reason?: string) => {
    setState((prev) => ({ ...prev, coins: prev.coins + amount }));
    toast.success(reason ?? `+${amount} pièces ajoutées à votre portefeuille`);
  }, []);

  const performDailyCheckIn = useCallback(() => {
    const today = todayKey();
    const rewards = [40, 40, 40, 40, 50, 50, 100];
    setState((prev) => {
      if (prev.lastCheckInDate === today) {
        toast("Vous avez déjà validé votre check-in aujourd'hui.");
        return prev;
      }
      const nextStreak = prev.checkInStreak >= 7 ? 1 : prev.checkInStreak + 1;
      const reward = rewards[(nextStreak - 1) % rewards.length] ?? 40;
      const bonusVip = nextStreak === 7;
      toast.success(
        bonusVip
          ? `Jour 7 atteint ! +${reward} pièces et 1 Jour VIP débloqué !`
          : `Check-in Jour ${nextStreak} validé : +${reward} pièces !`,
      );
      return {
        ...prev,
        coins: prev.coins + reward,
        checkInStreak: nextStreak,
        lastCheckInDate: today,
        isVip: prev.isVip || bonusVip,
      };
    });
  }, []);

  const claimMission = useCallback((missionId: string, reward: number, title: string) => {
    setState((prev) => {
      if (prev.claimedMissions.includes(missionId)) return prev;
      toast.success(`Mission « ${title} » réclamée : +${reward} pièces !`);
      return {
        ...prev,
        coins: prev.coins + reward,
        claimedMissions: [...prev.claimedMissions, missionId],
      };
    });
  }, []);

  const setCustomApiKey = useCallback((key: string) => {
    setState((prev) => ({ ...prev, customApiKey: key.trim() }));
  }, []);

  const value = useMemo<AppStoreValue>(
    () => ({
      state,
      activeTab,
      setActiveTab,
      detailDrama,
      openDetail,
      closeDetail,
      playerTarget,
      openPlayer,
      closePlayer,
      episodeDrawerDrama,
      openEpisodeDrawer,
      closeEpisodeDrawer,
      paywallTarget,
      openPaywall,
      closePaywall,
      toggleFavorite,
      toggleLike,
      toggleDownload,
      recordProgress,
      removeHistory,
      unlockEpisodeWithCoins,
      activateVip,
      addCoins,
      performDailyCheckIn,
      claimMission,
      setCustomApiKey,
      totalCoins,
      vipFor,
      canWatch,
    }),
    [
      state,
      activeTab,
      detailDrama,
      openDetail,
      closeDetail,
      playerTarget,
      openPlayer,
      closePlayer,
      episodeDrawerDrama,
      openEpisodeDrawer,
      closeEpisodeDrawer,
      paywallTarget,
      openPaywall,
      closePaywall,
      toggleFavorite,
      toggleLike,
      toggleDownload,
      recordProgress,
      removeHistory,
      unlockEpisodeWithCoins,
      activateVip,
      addCoins,
      performDailyCheckIn,
      claimMission,
      setCustomApiKey,
      totalCoins,
      vipFor,
      canWatch,
    ],
  );

  return <AppStoreContext.Provider value={value}>{children}</AppStoreContext.Provider>;
}

export function useAppStore(): AppStoreValue {
  const ctx = useContext(AppStoreContext);
  if (!ctx) throw new Error("useAppStore must be used inside AppStoreProvider");
  return ctx;
}