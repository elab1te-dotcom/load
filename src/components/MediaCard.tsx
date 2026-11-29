import React, { useState } from 'react';
import { Check, Download, Film, Play, Trash2 } from 'lucide-react';
import { formatBytes, formatDuration } from '../services/vaultStorage';
import type { MediaItem } from '../types/media';

interface MediaCardProps {
  item: MediaItem;
  isActive: boolean;
  isPlaying: boolean;
  isCached: boolean;
  cachedLoadMs: number | null;
  cacheProgress: number | undefined;
  onPlay: (item: MediaItem) => void;
  onCache: (item: MediaItem) => void;
  onRemoveCache: (item: MediaItem) => void;
}

export const MediaCard: React.FC<MediaCardProps> = ({
  item,
  isActive,
  isPlaying,
  isCached,
  cachedLoadMs,
  cacheProgress,
  onPlay,
  onCache,
  onRemoveCache,
}) => {
  const [imgFailed, setImgFailed] = useState(false);
  const isDownloading = typeof cacheProgress === 'number' && cacheProgress < 100;

  return (
    <article
      className={`group flex flex-col overflow-hidden rounded-xl border transition-colors ${
        isActive
          ? 'border-[#E52D27]/70 bg-[#181A1F]'
          : 'border-white/[0.08] bg-[#131518] hover:border-white/[0.16]'
      }`}
    >
      <button
        type="button"
        onClick={() => onPlay(item)}
        className="relative aspect-video w-full overflow-hidden bg-[#0B0C0E] text-left focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#E52D27]"
      >
        {!imgFailed && item.thumbnailUrl ? (
          <img
            src={item.thumbnailUrl}
            alt={item.title}
            referrerPolicy="no-referrer"
            onError={() => setImgFailed(true)}
            className="h-full w-full object-cover transition-transform duration-300 group-hover:scale-[1.02]"
          />
        ) : (
          <div className="flex h-full w-full items-center justify-center bg-gradient-to-br from-[#1C1F24] to-[#0B0C0E]">
            <Film className="h-8 w-8 text-[#6B7280]" aria-hidden="true" />
          </div>
        )}

        <div className="absolute inset-0 bg-gradient-to-t from-black/75 via-transparent to-transparent" />

        <div className="absolute bottom-2.5 left-3 right-3 flex items-center justify-between text-xs font-medium text-white">
          <span className="inline-flex items-center gap-1.5">
            {isActive && isPlaying ? (
              <span className="text-[#E52D27] font-semibold">Playing</span>
            ) : isCached ? (
              <span className="text-emerald-300">Instant Ready</span>
            ) : (
              <span className="text-[#D1D5DB]">Stream</span>
            )}
          </span>
          <span className="font-mono tabular-nums text-[#F4F4F5]">
            {item.durationSec > 0 ? formatDuration(item.durationSec) : 'YouTube'}
          </span>
        </div>

        <div className="absolute inset-0 flex items-center justify-center opacity-0 transition-opacity duration-200 group-hover:opacity-100">
          <span className="flex h-11 w-11 items-center justify-center rounded-full bg-[#E52D27] text-white shadow-lg">
            <Play className="h-5 w-5 translate-x-0.5" />
          </span>
        </div>
      </button>

      <div className="flex flex-1 flex-col justify-between p-4">
        <div>
          <button
            type="button"
            onClick={() => onPlay(item)}
            className="text-left font-display text-base font-semibold leading-snug text-[#F4F4F5] hover:text-white line-clamp-2 focus-visible:outline-none"
          >
            {item.title}
          </button>
          <div className="mt-1.5 flex flex-wrap items-center gap-x-2 gap-y-0.5 text-xs text-[#9CA3AF]">
            <span>{item.channel}</span>
            <span aria-hidden="true">·</span>
            <span>{item.viewsLabel}</span>
            {item.sizeBytes > 0 && (
              <>
                <span aria-hidden="true">·</span>
                <span className="font-mono tabular-nums">{formatBytes(item.sizeBytes)}</span>
              </>
            )}
            {isCached && cachedLoadMs !== null && (
              <>
                <span aria-hidden="true">·</span>
                <span className="font-mono tabular-nums text-emerald-400">{cachedLoadMs} ms</span>
              </>
            )}
          </div>
        </div>

        <div className="mt-4 flex items-center justify-between gap-2 border-t border-white/[0.06] pt-3">
          <button
            type="button"
            onClick={() => onPlay(item)}
            className="inline-flex min-h-[40px] items-center gap-1.5 rounded-lg px-2.5 py-1.5 text-xs font-semibold text-[#F4F4F5] transition-colors hover:bg-white/5"
          >
            <Play className="h-3.5 w-3.5 text-[#E52D27]" aria-hidden="true" />
            <span>{isActive && isPlaying ? 'Playing Now' : 'Play'}</span>
          </button>

          {item.mediaUrl ? (
            isCached ? (
              <div className="flex items-center gap-1">
                <span className="inline-flex items-center gap-1 text-xs font-medium text-emerald-400 px-2">
                  <Check className="h-3.5 w-3.5" aria-hidden="true" />
                  <span>Cached</span>
                </span>
                <button
                  type="button"
                  onClick={() => onRemoveCache(item)}
                  className="flex h-10 w-10 items-center justify-center rounded-lg text-[#9CA3AF] transition-colors hover:bg-white/5 hover:text-[#F4F4F5]"
                  aria-label={`Remove ${item.title} from local cache`}
                  title="Remove from local cache"
                >
                  <Trash2 className="h-4 w-4" />
                </button>
              </div>
            ) : (
              <button
                type="button"
                disabled={isDownloading}
                onClick={() => onCache(item)}
                className="inline-flex min-h-[40px] items-center gap-1.5 rounded-lg bg-[#1C1F24] px-3 py-1.5 text-xs font-medium text-[#F4F4F5] transition-colors hover:bg-[#262A31] disabled:opacity-60"
              >
                <Download className="h-3.5 w-3.5 text-[#E52D27]" aria-hidden="true" />
                <span>{isDownloading ? `${cacheProgress}%` : 'Cache'}</span>
              </button>
            )
          ) : (
            <span className="text-xs text-[#6B7280] px-2">Online embed</span>
          )}
        </div>
      </div>
    </article>
  );
};
