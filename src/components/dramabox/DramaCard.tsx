import { Play } from "lucide-react";
import type { DramaItem } from "@/lib/dramabox.types";

interface DramaCardProps {
  drama: DramaItem;
  onClick: () => void;
  compact?: boolean;
}

export function DramaCard({ drama, onClick, compact = false }: DramaCardProps) {
  return (
    <button
      type="button"
      onClick={onClick}
      className="group relative flex flex-col text-left focus:outline-none"
    >
      <div className="relative aspect-[3/4] w-full overflow-hidden rounded-xl bg-surface-elevated border border-border">
        <img
          src={drama.coverUrl}
          alt={drama.bookName}
          loading="lazy"
          className="h-full w-full object-cover transition-transform duration-300 group-hover:scale-105"
        />
        <div className="absolute inset-0 bg-gradient-to-t from-background/90 via-transparent to-background/20" />

        <div className="absolute top-1.5 left-1.5 right-1.5 flex items-center justify-between gap-1">
          {drama.badge ? (
            <span className="rounded bg-primary/90 px-1.5 py-0.5 text-[10px] font-bold text-primary-foreground shadow">
              {drama.badge}
            </span>
          ) : (
            <span />
          )}
          <span className="rounded bg-background/75 px-1.5 py-0.5 text-[9px] font-bold text-foreground backdrop-blur-sm">
            HD
          </span>
        </div>

        <div className="absolute inset-0 flex items-center justify-center opacity-0 transition-opacity group-hover:opacity-100">
          <span className="flex h-9 w-9 items-center justify-center rounded-full bg-primary text-primary-foreground shadow-lg">
            <Play className="h-4 w-4 fill-current ml-0.5" />
          </span>
        </div>

        <div className="absolute bottom-1.5 left-1.5 right-1.5 flex items-center justify-between text-[10px] font-medium text-foreground/90">
          <span className="truncate">{drama.chapterCount} ép.</span>
          {!compact && <span className="truncate text-muted-foreground">{drama.playCountLabel}</span>}
        </div>
      </div>

      <h3 className="mt-1.5 line-clamp-2 text-xs font-bold leading-snug text-foreground group-hover:text-primary transition-colors">
        {drama.bookName}
      </h3>
      <p className="mt-0.5 truncate text-[10px] text-muted-foreground">
        {drama.tags[0] ?? "DramaBox FR"}
      </p>
    </button>
  );
}