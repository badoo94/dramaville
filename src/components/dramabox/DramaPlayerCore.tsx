import { Button } from "@/components/ui/button";
import { useEffect, useRef, useState } from "react";
import { useQuery } from "@tanstack/react-query";
import {
  Download,
  EyeOff,
  Bookmark,
  ChevronLeft,
  ChevronRight,
  Heart,
  ListVideo,
  Lock,
  Maximize,
  MessageCircle,
  Pause,
  Play,
  Send,
  Share2,
  Volume2,
  VolumeX,
  X,
} from "lucide-react";
import { toast } from "sonner";
import { getDramaEpisodes, getDownloadUrl } from "@/lib/dramabox.functions";
import type { DramaItem } from "@/lib/dramabox.types";
import { useAppStore } from "@/lib/app-store";
import { flattenSeasons, seriesStructureQuery } from "@/lib/series";

interface DramaPlayerCoreProps {
  drama: DramaItem;
  initialEpisodeIndex?: number;
  onBack?: () => void;
  headerTitle?: string;
  isActive?: boolean;
}

type Quality = "540p" | "720p" | "1080p";
const SPEEDS = [1, 1.25, 1.5, 2] as const;

function isHls(url: string): boolean {
  return /\.m3u8(\?|$)/i.test(url);
}

function formatTime(sec: number): string {
  if (!Number.isFinite(sec) || sec < 0) return "00:00";
  const m = Math.floor(sec / 60);
  const s = Math.floor(sec % 60);
  return `${String(m).padStart(2, "0")}:${String(s).padStart(2, "0")}`;
}

export function DramaPlayerCore({
  drama,
  initialEpisodeIndex = 0,
  onBack,
  headerTitle = "DramaBox",
  isActive = true,
}: DramaPlayerCoreProps) {
  const {
    state,
    toggleLike,
    toggleFavorite,
    recordProgress,
    openEpisodeDrawer,
    openPaywall,
    canWatch,
  } = useAppStore();

  const [clean, setClean] = useState(false);
  const [downloading, setDownloading] = useState(false);
  const videoRef = useRef<HTMLVideoElement | null>(null);
  const containerRef = useRef<HTMLDivElement | null>(null);

  const [epIndex, setEpIndex] = useState(initialEpisodeIndex);
  const [isPlaying, setIsPlaying] = useState(false);
  const [isMuted, setIsMuted] = useState(false);
  const [currentTime, setCurrentTime] = useState(0);
  const [duration, setDuration] = useState(0);
  const [quality, setQuality] = useState<Quality>("720p");
  const [speedIdx, setSpeedIdx] = useState(0);
  const [countdown, setCountdown] = useState<number | null>(null);
  const [commentsOpen, setCommentsOpen] = useState(false);
  const [commentInput, setCommentInput] = useState("");
  const [comments, setComments] = useState<{ id: string; author: string; text: string }[]>([
    { id: "c1", author: "Camille_92", text: "Le rebondissement de cet épisode est incroyable !" },
    { id: "c2", author: "LucasM", text: "J'ai enchaîné 10 épisodes d'affilée, trop addictif." },
  ]);

  useEffect(() => {
    setEpIndex(initialEpisodeIndex);
    setCountdown(null);
  }, [drama.bookId, initialEpisodeIndex]);

  const seriesQuery = useQuery({
    ...seriesStructureQuery(drama.seriesId ?? ""),
    enabled: !!drama.seriesId,
  });
  const episodesQuery = useQuery({
    enabled: !drama.seriesId,
    queryKey: ["dramabox-episodes", drama.bookId, state.customApiKey],
    queryFn: () =>
      getDramaEpisodes({
        data: {
          bookId: drama.bookId,
          ...(state.customApiKey ? { apiKey: state.customApiKey } : {}),
        },
      }),
    staleTime: 5 * 60 * 1000,
  });

  const episodes = drama.seriesId
    ? flattenSeasons(seriesQuery.data ?? [])
    : (episodesQuery.data?.episodes ?? []);
  const freeAt = (idx: number) => (drama.seriesId ? (episodes[idx]?.isFree ?? false) : undefined);
  const currentEpisode = episodes[epIndex] ?? episodes[0];
  const totalCount = episodes.length || drama.chapterCount;
  const unlocked = canWatch(drama, epIndex, freeAt(epIndex));

  const activeVideoUrl = currentEpisode
    ? quality === "1080p" && currentEpisode.videoUrl1080
      ? currentEpisode.videoUrl1080
      : quality === "540p" && currentEpisode.videoUrl540
        ? currentEpisode.videoUrl540
        : currentEpisode.videoUrl720 || currentEpisode.videoUrl
    : "";

  const speed = SPEEDS[speedIdx] ?? 1;

  // HLS (.m3u8) streams: native on Safari, hls.js elsewhere (loaded only in the browser).
  useEffect(() => {
    const v = videoRef.current;
    if (!v || !unlocked || !isHls(activeVideoUrl)) return;
    if (v.canPlayType("application/vnd.apple.mpegurl")) {
      v.src = activeVideoUrl;
      return;
    }
    let destroyed = false;
    let hls: { destroy: () => void } | null = null;
    void import("hls.js").then(({ default: Hls }) => {
      if (destroyed || !Hls.isSupported()) return;
      const inst = new Hls();
      inst.loadSource(activeVideoUrl);
      inst.attachMedia(v);
      hls = inst;
    });
    return () => {
      destroyed = true;
      hls?.destroy();
    };
  }, [activeVideoUrl, unlocked]);

  useEffect(() => {
    const v = videoRef.current;
    if (!v) return;
    v.playbackRate = speed;
  }, [speed, activeVideoUrl]);

  useEffect(() => {
    const v = videoRef.current;
    if (!v) return;
    if (!isActive || !unlocked) {
      v.pause();
      setIsPlaying(false);
    }
  }, [isActive, unlocked]);

  useEffect(() => {
    if (countdown === null) return;
    if (countdown <= 0) {
      setCountdown(null);
      selectEpisode(epIndex + 1);
      return;
    }
    const timer = setTimeout(() => setCountdown((c) => (c !== null ? c - 1 : null)), 1000);
    return () => clearTimeout(timer);
  }, [countdown, epIndex]);

  function selectEpisode(targetIdx: number) {
    if (targetIdx < 0 || targetIdx >= totalCount) return;
    setCountdown(null);
    if (!canWatch(drama, targetIdx, freeAt(targetIdx))) {
      openPaywall(drama, targetIdx, () => setEpIndex(targetIdx));
      return;
    }
    setEpIndex(targetIdx);
    setCurrentTime(0);
  }

  function togglePlay() {
    if (clean) return;
    if (!unlocked) {
      openPaywall(drama, epIndex, () => setEpIndex(epIndex));
      return;
    }
    const v = videoRef.current;
    if (!v) return;
    if (v.paused) {
      v.play().then(() => setIsPlaying(true)).catch(() => setIsPlaying(false));
    } else {
      v.pause();
      setIsPlaying(false);
    }
  }

  function handleSeek(nextSec: number) {
    const v = videoRef.current;
    if (!v) return;
    v.currentTime = nextSec;
    setCurrentTime(nextSec);
  }

  function handleFullscreen() {
    const el = containerRef.current;
    if (!el) return;
    if (document.fullscreenElement) {
      document.exitFullscreen().catch(() => {});
    } else {
      el.requestFullscreen?.().catch(() => {
        toast("Mode plein écran non supporté sur ce navigateur.");
      });
    }
  }

  function handleShare() {
    const text = `Regarde « ${drama.bookName} » (Épisode ${epIndex + 1}) sur DramaBox FR`;
    if (navigator.clipboard) {
      navigator.clipboard.writeText(text).catch(() => {});
    }
    toast.success("Lien de partage copié !");
  }

  function handleAddComment(e: React.FormEvent) {
    e.preventDefault();
    const trimmed = commentInput.trim();
    if (!trimmed) return;
    setComments((prev) => [{ id: String(Date.now()), author: "Vous", text: trimmed }, ...prev]);
    setCommentInput("");
  }

  async function download() {
    if (!drama.seriesId) return;
    setDownloading(true);
    try {
      const {url, filename} = await getDownloadUrl({data:{seriesId:drama.seriesId,episodeIndex:epIndex}});
      const response = await fetch(url);
      if (!response.ok) throw new Error("Fichier indisponible");
      const blob = await response.blob();
      if (!blob.size) throw new Error("Fichier vide");
      const localUrl = URL.createObjectURL(blob);
      const anchor = document.createElement("a");
      anchor.href = localUrl; anchor.download = filename; document.body.appendChild(anchor); anchor.click(); anchor.remove();
      window.setTimeout(() => URL.revokeObjectURL(localUrl), 60000);
      toast.success("Fichier transmis au navigateur");
    } catch (e) { toast.error(e instanceof Error ? e.message : "Le fournisseur ne permet pas ce téléchargement"); }
    finally { setDownloading(false); }
  }
  useEffect(() => {
    function restore(e: KeyboardEvent) { if (e.key === "Escape") setClean(false); }
    window.addEventListener("keydown", restore);
    return () => window.removeEventListener("keydown", restore);
  }, []);

  const isLiked = state.likedIds.includes(drama.bookId);
  const isFav = state.favorites.some((f) => f.bookId === drama.bookId);
  const progressPct = duration > 0 ? Math.min(100, (currentTime / duration) * 100) : 0;

  return (
    <div
      ref={containerRef}
      onDoubleClick={() => setClean(false)}
      className={`relative flex h-full w-full flex-col justify-between overflow-hidden bg-background select-none ${clean ? "player-clean" : ""}`}
    >
      {/* Video surface */}
      <div className="player-surface absolute inset-0 bg-background">
        {unlocked && activeVideoUrl ? (
          <video
            ref={videoRef}
            key={activeVideoUrl}
            src={isHls(activeVideoUrl) ? undefined : activeVideoUrl}
            poster={drama.coverUrl}
            playsInline
            muted={isMuted}
            onClick={togglePlay}
            onPlay={() => setIsPlaying(true)}
            onPause={() => setIsPlaying(false)}
            onLoadedMetadata={(e) => {
              const dur = e.currentTarget.duration || 0;
              setDuration(dur);
              recordProgress(drama, epIndex, 0, dur);
            }}
            onTimeUpdate={(e) => {
              const ct = e.currentTarget.currentTime;
              const dur = e.currentTarget.duration || 0;
              setCurrentTime(ct);
              if (Math.floor(ct) % 5 === 0) {
                recordProgress(drama, epIndex, ct, dur);
              }
            }}
            onEnded={() => {
              setIsPlaying(false);
              if (epIndex + 1 < totalCount) setCountdown(3);
            }}
            className="h-full w-full object-cover cursor-pointer"
          />
        ) : (
          <img
            src={drama.coverUrl}
            alt={drama.bookName}
            className="h-full w-full object-cover opacity-50 blur-[2px]"
          />
        )}
        <div className="player-shade pointer-events-none absolute inset-0 bg-gradient-to-b from-background/70 via-transparent to-background/95" />
      </div>

      {/* Top bar */}
      <div className="relative z-20 flex items-center justify-between px-4 pt-3 pb-2">
        <div className="flex items-center gap-2 min-w-0">
          {onBack && (
            <Button variant="ghost"
              type="button"
              onClick={onBack}
              aria-label="Retour"
              className="flex h-8 w-8 items-center justify-center rounded-full bg-background/50 text-foreground backdrop-blur-sm hover:bg-background/80"
            >
              <ChevronLeft className="h-5 w-5" />
            </Button>
          )}
          <span className="truncate text-sm font-bold text-foreground drop-shadow">
            {headerTitle}
          </span>
        </div>
        <div className="flex items-center gap-1.5">
          <Button variant="ghost" size="icon" title="Écran épuré · double-clic pour restaurer" aria-label="Écran épuré" onClick={() => setClean(true)}><EyeOff /></Button>
          {drama.downloadEnabled && <Button variant="ghost" size="icon" title="Télécharger cet épisode" aria-label="Télécharger cet épisode" disabled={downloading || !unlocked || !activeVideoUrl || isHls(activeVideoUrl)} onClick={() => void download()}><Download /></Button>}
          <Button variant="ghost"
            type="button"
            onClick={() =>
              setQuality((q) => (q === "720p" ? "1080p" : q === "1080p" ? "540p" : "720p"))
            }
            className="rounded-md bg-background/60 border border-border px-2 py-1 text-[10px] font-bold text-foreground backdrop-blur-sm hover:bg-background/80"
          >
            {quality}
          </Button>
          <Button variant="ghost"
            type="button"
            onClick={() => setSpeedIdx((i) => (i + 1) % SPEEDS.length)}
            className="rounded-md bg-background/60 border border-border px-2 py-1 text-[10px] font-bold text-foreground backdrop-blur-sm hover:bg-background/80"
          >
            {speed}x
          </Button>
          <Button variant="ghost"
            type="button"
            onClick={handleFullscreen}
            aria-label="Plein écran"
            className="flex h-7 w-7 items-center justify-center rounded-md bg-background/60 border border-border text-foreground backdrop-blur-sm hover:bg-background/80"
          >
            <Maximize className="h-3.5 w-3.5" />
          </Button>
        </div>
      </div>

      {/* Center Play / Unlock overlay */}
      <div className="relative z-10 flex flex-1 items-center justify-center pointer-events-none">
        {!unlocked ? (
          <Button variant="ghost"
            type="button"
            onClick={() => openPaywall(drama, epIndex, () => setEpIndex(epIndex))}
            className="pointer-events-auto flex flex-col items-center gap-2 rounded-2xl bg-surface/90 border border-primary/40 px-6 py-4 text-center backdrop-blur-md shadow-2xl"
          >
            <Lock className="h-7 w-7 text-vip" />
            <span className="text-sm font-bold text-foreground">
              Épisode {epIndex + 1} verrouillé
            </span>
            <span className="rounded-full bg-primary px-4 py-1.5 text-xs font-bold text-primary-foreground">
              Débloquer maintenant
            </span>
          </Button>
        ) : !isPlaying ? (
          <Button variant="ghost"
            type="button"
            onClick={togglePlay}
            aria-label="Lire la vidéo"
            className="pointer-events-auto flex h-14 w-14 items-center justify-center rounded-full bg-primary/90 text-primary-foreground shadow-xl shadow-primary/35 backdrop-blur-sm hover:scale-105 transition-transform"
          >
            <Play className="h-6 w-6 fill-current ml-0.5" />
          </Button>
        ) : null}
      </div>

      {/* Right vertical action stack */}
      <div className="absolute right-3 bottom-44 z-20 flex flex-col items-center gap-4">
        <Button variant="ghost"
          type="button"
          onClick={() => toggleLike(drama.bookId)}
          className="flex flex-col items-center gap-0.5 text-foreground"
        >
          <span
            className={`flex h-10 w-10 items-center justify-center rounded-full bg-background/55 backdrop-blur-sm ${
              isLiked ? "text-primary" : "text-foreground"
            }`}
          >
            <Heart className={`h-5 w-5 ${isLiked ? "fill-current" : ""}`} />
          </span>
          <span className="text-[10px] font-semibold">{isLiked ? "52,4K" : "52,3K"}</span>
        </Button>

        <Button variant="ghost"
          type="button"
          onClick={() => setCommentsOpen(true)}
          className="flex flex-col items-center gap-0.5 text-foreground"
        >
          <span className="flex h-10 w-10 items-center justify-center rounded-full bg-background/55 backdrop-blur-sm">
            <MessageCircle className="h-5 w-5" />
          </span>
          <span className="text-[10px] font-semibold">{comments.length}</span>
        </Button>

        <Button variant="ghost"
          type="button"
          onClick={() => toggleFavorite(drama)}
          className="flex flex-col items-center gap-0.5 text-foreground"
        >
          <span
            className={`flex h-10 w-10 items-center justify-center rounded-full bg-background/55 backdrop-blur-sm ${
              isFav ? "text-vip" : "text-foreground"
            }`}
          >
            <Bookmark className={`h-5 w-5 ${isFav ? "fill-current" : ""}`} />
          </span>
          <span className="text-[10px] font-semibold">Favoris</span>
        </Button>

        <Button variant="ghost"
          type="button"
          onClick={handleShare}
          className="flex flex-col items-center gap-0.5 text-foreground"
        >
          <span className="flex h-10 w-10 items-center justify-center rounded-full bg-background/55 backdrop-blur-sm">
            <Share2 className="h-5 w-5" />
          </span>
          <span className="text-[10px] font-semibold">Partager</span>
        </Button>

        <Button variant="ghost"
          type="button"
          onClick={() => openEpisodeDrawer(drama, epIndex, selectEpisode)}
          className="flex flex-col items-center gap-0.5 text-foreground"
        >
          <span className="flex h-10 w-10 items-center justify-center rounded-full bg-primary/90 text-primary-foreground shadow">
            <ListVideo className="h-5 w-5" />
          </span>
          <span className="text-[10px] font-semibold">Épisodes</span>
        </Button>
      </div>

      {/* Bottom info & custom controls */}
      <div className="relative z-20 space-y-2.5 px-4 pb-4">
        <div className="pr-14">
          <h2 className="text-base font-extrabold text-foreground line-clamp-1 drop-shadow">
            {drama.bookName}
          </h2>
          <p className="text-xs text-muted-foreground line-clamp-1">
            {currentEpisode?.chapterName ?? `Épisode ${epIndex + 1}`} · {drama.tags.slice(0, 2).join(" · ")}
          </p>
        </div>

        {/* Auto-next countdown pill */}
        {countdown !== null && (
          <div className="flex items-center justify-between rounded-full bg-surface/90 border border-border px-3.5 py-2 backdrop-blur-md">
            <div className="flex items-center gap-2.5">
              <span className="flex h-6 w-6 items-center justify-center rounded-full border-2 border-primary text-xs font-extrabold text-primary">
                {countdown}
              </span>
              <span className="text-xs font-semibold text-foreground">
                Épisode suivant dans {countdown}s
              </span>
            </div>
            <Button variant="ghost"
              type="button"
              onClick={() => setCountdown(null)}
              className="text-xs font-bold text-muted-foreground hover:text-foreground"
            >
              Annuler
            </Button>
          </div>
        )}

        {/* Progress bar & controls */}
        <div className="space-y-1.5">
          <div className="flex items-center justify-between text-[11px] font-semibold text-foreground/90">
            <span>
              Épisode {epIndex + 1}/{totalCount}
            </span>
            <span className="tabular-nums text-muted-foreground">
              {formatTime(currentTime)} – {formatTime(duration || 167)}
            </span>
          </div>
          <div className="flex items-center gap-2.5">
            <Button variant="ghost"
              type="button"
              onClick={togglePlay}
              aria-label={isPlaying ? "Pause" : "Lecture"}
              className="text-foreground hover:text-primary"
            >
              {isPlaying ? <Pause className="h-4 w-4" /> : <Play className="h-4 w-4 fill-current" />}
            </Button>
            <input
              type="range"
              min={0}
              max={duration || 100}
              step={0.5}
              value={currentTime}
              onChange={(e) => handleSeek(Number(e.target.value))}
              aria-label="Progression vidéo"
              className="h-1.5 flex-1 cursor-pointer accent-primary"
              style={{
                background: `linear-gradient(to right, var(--primary) ${progressPct}%, rgba(255,255,255,0.22) ${progressPct}%)`,
              }}
            />
            <Button variant="ghost"
              type="button"
              onClick={() => setIsMuted((m) => !m)}
              aria-label={isMuted ? "Activer le son" : "Couper le son"}
              className="text-foreground hover:text-primary"
            >
              {isMuted ? <VolumeX className="h-4 w-4" /> : <Volume2 className="h-4 w-4" />}
            </Button>
          </div>
        </div>

        {/* Quick episode strip */}
        <div className="flex items-center gap-2 pt-0.5">
          {[epIndex + 1, epIndex + 2].map((nextIdx) => {
            if (nextIdx >= totalCount) return null;
            const nextUnlocked = canWatch(drama, nextIdx, freeAt(nextIdx));
            return (
              <Button variant="ghost"
                key={nextIdx}
                type="button"
                onClick={() => selectEpisode(nextIdx)}
                className="flex items-center gap-1.5 rounded-lg bg-surface-elevated/90 border border-border px-2.5 py-1.5 text-[11px] font-bold text-foreground hover:border-primary/60"
              >
                <span>Ép {nextIdx + 1}</span>
                {!nextUnlocked && <Lock className="h-3 w-3 text-vip" />}
              </Button>
            );
          })}
          <Button variant="ghost"
            type="button"
            onClick={() => openEpisodeDrawer(drama, epIndex, selectEpisode)}
            className="ml-auto inline-flex items-center gap-1 rounded-lg bg-primary/20 border border-primary/40 px-3 py-1.5 text-[11px] font-bold text-primary hover:bg-primary/30"
          >
            Tout voir <ChevronRight className="h-3.5 w-3.5" />
          </Button>
        </div>
      </div>

      {/* Comments overlay sheet */}
      {commentsOpen && (
        <div className="absolute inset-x-0 bottom-0 z-30 flex max-h-[65%] flex-col rounded-t-2xl border-t border-border bg-surface p-4 shadow-2xl">
          <div className="mb-3 flex items-center justify-between">
            <h3 className="text-sm font-bold text-foreground">
              Commentaires ({comments.length})
            </h3>
            <Button variant="ghost"
              type="button"
              onClick={() => setCommentsOpen(false)}
              aria-label="Fermer les commentaires"
              className="text-muted-foreground hover:text-foreground"
            >
              <X className="h-4 w-4" />
            </Button>
          </div>
          <div className="flex-1 space-y-2.5 overflow-y-auto pr-1">
            {comments.map((c) => (
              <div key={c.id} className="rounded-xl bg-surface-elevated p-2.5">
                <p className="text-[11px] font-bold text-primary">{c.author}</p>
                <p className="mt-0.5 text-xs text-foreground">{c.text}</p>
              </div>
            ))}
          </div>
          <form onSubmit={handleAddComment} className="mt-3 flex items-center gap-2">
            <input
              type="text"
              value={commentInput}
              onChange={(e) => setCommentInput(e.target.value)}
              placeholder="Ajouter un commentaire..."
              className="h-9 flex-1 rounded-full bg-surface-elevated border border-border px-3.5 text-xs text-foreground placeholder:text-muted-foreground focus:border-primary focus:outline-none"
            />
            <Button variant="ghost"
              type="submit"
              aria-label="Envoyer"
              className="flex h-9 w-9 items-center justify-center rounded-full bg-primary text-primary-foreground"
            >
              <Send className="h-4 w-4" />
            </Button>
          </form>
        </div>
      )}
    </div>
  );
}