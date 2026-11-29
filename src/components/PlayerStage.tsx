import React, { useRef, useState } from 'react';
import {
  CheckCircle2,
  Download,
  ExternalLink,
  Film,
  Lock,
  Moon,
  Pause,
  Play,
  Repeat,
  RotateCcw,
  RotateCw,
  SkipBack,
  SkipForward,
  Sun,
  Upload,
} from 'lucide-react';
import type { PlayerState } from '../hooks/useLockScreenPlayer';
import { formatBytes, formatDuration } from '../services/vaultStorage';
import type { MediaItem } from '../types/media';

interface PlayerStageProps {
  playerState: PlayerState;
  videoRef: React.RefObject<HTMLVideoElement | null>;
  isCached: boolean;
  cacheProgress: number | undefined;
  onTogglePlay: () => void;
  onSeek: (timeSec: number) => void;
  onSeekBy: (deltaSec: number) => void;
  onNext: () => void;
  onPrevious: () => void;
  onChangeRate: (rate: number) => void;
  onToggleLoop: (loop: boolean) => void;
  onToggleLockMode: (enabled: boolean) => void;
  onToggleWakeLock: (awake: boolean) => void;
  onSetSleepTimer: (minutes: number | null) => void;
  onCacheItem: (item: MediaItem) => void;
  onAttachLocalMedia: (item: MediaItem, file: File) => void;
  onOpenLockPreview: () => void;
  mediaHandlers: {
    onLoadedData: () => void;
    onTimeUpdate: () => void;
    onPlay: () => void;
    onPause: () => void;
    onEnded: () => void;
  };
}

const SPEEDS = [0.75, 1, 1.25, 1.5, 2];

export const PlayerStage: React.FC<PlayerStageProps> = ({
  playerState,
  videoRef,
  isCached,
  cacheProgress,
  onTogglePlay,
  onSeek,
  onSeekBy,
  onNext,
  onPrevious,
  onChangeRate,
  onToggleLoop,
  onToggleLockMode,
  onToggleWakeLock,
  onSetSleepTimer,
  onCacheItem,
  onAttachLocalMedia,
  onOpenLockPreview,
  mediaHandlers,
}) => {
  const [imgError, setImgError] = useState(false);
  const attachInputRef = useRef<HTMLInputElement | null>(null);
  const item = playerState.activeItem;

  if (!item) {
    return (
      <section className="rounded-2xl border border-white/[0.08] bg-[#131518] p-8 text-center">
        <Film className="mx-auto h-10 w-10 text-[#6B7280]" aria-hidden="true" />
        <h2 className="mt-4 font-display text-xl font-semibold text-[#F4F4F5]">
          Select a video to start instant playback
        </h2>
        <p className="mx-auto mt-2 max-w-md text-sm text-[#9CA3AF]">
          Popular videos cached in your local IndexedDB vault open in milliseconds and continue playing when your device is locked.
        </p>
      </section>
    );
  }

  const isEmbedOnly = item.sourceType === 'youtube-embed' && !item.mediaUrl;
  const duration = playerState.duration || item.durationSec || 1;
  const progressPct = Math.min(100, Math.max(0, (playerState.currentTime / duration) * 100));
  const isDownloading = typeof cacheProgress === 'number' && cacheProgress < 100;

  return (
    <section className="overflow-hidden rounded-2xl border border-white/[0.08] bg-[#131518]">
      <div className="relative aspect-video w-full overflow-hidden bg-black">
        {isEmbedOnly && item.youtubeId ? (
          <iframe
            className="h-full w-full"
            src={`https://www.youtube-nocookie.com/embed/${item.youtubeId}?rel=0`}
            title={item.title}
            allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture"
            allowFullScreen
          />
        ) : item.isVideoFile ? (
          <video
            ref={videoRef}
            playsInline
            controls={false}
            className="h-full w-full object-contain bg-black"
            onLoadedData={mediaHandlers.onLoadedData}
            onTimeUpdate={mediaHandlers.onTimeUpdate}
            onPlay={mediaHandlers.onPlay}
            onPause={mediaHandlers.onPause}
            onEnded={mediaHandlers.onEnded}
          />
        ) : (
          <>
            {!imgError && (playerState.activeThumbSrc || item.thumbnailUrl) ? (
              <img
                src={playerState.activeThumbSrc || item.thumbnailUrl}
                alt={item.title}
                referrerPolicy="no-referrer"
                onError={() => setImgError(true)}
                className={`h-full w-full object-cover transition-transform duration-700 ${
                  playerState.isPlaying ? 'scale-[1.03]' : 'scale-100'
                }`}
              />
            ) : (
              <div className="flex h-full w-full items-center justify-center bg-gradient-to-br from-[#1C1F24] to-[#0B0C0E]">
                <Film className="h-12 w-12 text-[#6B7280]" aria-hidden="true" />
              </div>
            )}
            <div className="pointer-events-none absolute inset-0 bg-gradient-to-t from-[#0B0C0E]/90 via-[#0B0C0E]/20 to-transparent" />

            <div className="absolute bottom-4 left-4 right-4 flex items-end justify-between gap-4">
              <div className="min-w-0">
                <div className="flex items-center gap-2 text-xs font-medium text-[#D1D5DB]">
                  {playerState.isFromCache ? (
                    <span className="inline-flex items-center gap-1.5 text-[#F4F4F5]">
                      <CheckCircle2 className="h-3.5 w-3.5 text-emerald-400" aria-hidden="true" />
                      Instant Local Cache
                    </span>
                  ) : (
                    <span>Network Stream</span>
                  )}
                  {playerState.loadTimeMs !== null && (
                    <>
                      <span aria-hidden="true">·</span>
                      <span className="font-mono tabular-nums text-[#F4F4F5]">
                        {playerState.loadTimeMs} ms load
                      </span>
                    </>
                  )}
                </div>
              </div>

              <div className="flex items-end gap-1 h-6" aria-hidden="true">
                {[0.55, 0.9, 0.7, 1, 0.6, 0.85].map((h, idx) => (
                  <span
                    key={idx}
                    className={`w-1 rounded-full bg-[#E52D27] transition-all duration-300 ${
                      playerState.isPlaying ? 'opacity-95' : 'opacity-30'
                    }`}
                    style={{
                      height: playerState.isPlaying ? `${Math.round(h * 22)}px` : '4px',
                      transitionDelay: `${idx * 45}ms`,
                    }}
                  />
                ))}
              </div>
            </div>
          </>
        )}
      </div>

      <div className="p-5 sm:p-6">
        <div className="flex flex-col gap-4 sm:flex-row sm:items-start sm:justify-between">
          <div className="min-w-0 flex-1">
            <h1 className="font-display text-xl font-semibold leading-snug text-[#F4F4F5] sm:text-2xl text-balance">
              {item.title}
            </h1>
            <div className="mt-1.5 flex flex-wrap items-center gap-x-2 gap-y-1 text-xs text-[#9CA3AF]">
              <span className="font-medium text-[#D1D5DB]">{item.channel}</span>
              <span aria-hidden="true">·</span>
              <span>{item.category}</span>
              <span aria-hidden="true">·</span>
              <span className="font-mono tabular-nums">
                {item.sizeBytes > 0 ? formatBytes(item.sizeBytes) : 'External YouTube'}
              </span>
              {isCached && (
                <>
                  <span aria-hidden="true">·</span>
                  <span className="text-emerald-400">Saved Offline</span>
                </>
              )}
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2 shrink-0">
            {!isCached && item.mediaUrl && (
              <button
                type="button"
                disabled={isDownloading}
                onClick={() => onCacheItem(item)}
                className="inline-flex min-h-[40px] items-center gap-2 rounded-lg bg-[#1C1F24] px-3.5 py-2 text-xs font-semibold text-[#F4F4F5] transition-colors hover:bg-[#262A31] disabled:opacity-60 whitespace-nowrap"
              >
                <Download className="h-3.5 w-3.5 text-[#E52D27]" aria-hidden="true" />
                <span>{isDownloading ? `Caching ${cacheProgress}%` : 'Cache Locally'}</span>
              </button>
            )}

            <button
              type="button"
              onClick={onOpenLockPreview}
              className="inline-flex min-h-[40px] items-center gap-2 rounded-lg border border-white/10 bg-[#1C1F24] px-3.5 py-2 text-xs font-medium text-[#F4F4F5] transition-colors hover:bg-[#262A31] whitespace-nowrap"
            >
              <Lock className="h-3.5 w-3.5 text-[#E52D27]" aria-hidden="true" />
              <span>Lock Screen Mode</span>
            </button>
          </div>
        </div>

        {isEmbedOnly ? (
          <div className="mt-5 rounded-xl border border-white/[0.08] bg-[#1C1F24]/70 p-4">
            <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
              <div className="min-w-0">
                <p className="text-sm font-medium text-[#F4F4F5]">
                  YouTube embed active (online only)
                </p>
                <p className="mt-1 text-xs leading-relaxed text-[#9CA3AF]">
                  Browser sandboxing prevents offline caching of YouTube iframe streams. Attach a local MP4, M4A, or MP3 file to cache this entry locally and unlock lock-screen playback.
                </p>
              </div>
              <div className="flex items-center gap-2 shrink-0">
                <input
                  ref={attachInputRef}
                  type="file"
                  accept="audio/*,video/*"
                  className="hidden"
                  onChange={(e) => {
                    const file = e.target.files?.[0];
                    if (file) onAttachLocalMedia(item, file);
                    e.target.value = '';
                  }}
                />
                <button
                  type="button"
                  onClick={() => attachInputRef.current?.click()}
                  className="inline-flex min-h-[40px] items-center gap-2 rounded-lg bg-[#E52D27] px-3.5 py-2 text-xs font-semibold text-white hover:bg-[#cc241f] whitespace-nowrap"
                >
                  <Upload className="h-3.5 w-3.5" aria-hidden="true" />
                  <span>Attach &amp; Cache File</span>
                </button>
                {item.youtubeId && (
                  <a
                    href={`https://www.youtube.com/watch?v=${item.youtubeId}`}
                    target="_blank"
                    rel="noreferrer"
                    className="inline-flex min-h-[40px] items-center gap-1.5 rounded-lg border border-white/10 px-3 py-2 text-xs font-medium text-[#D1D5DB] hover:bg-white/5 whitespace-nowrap"
                  >
                    <ExternalLink className="h-3.5 w-3.5" aria-hidden="true" />
                    <span>YouTube</span>
                  </a>
                )}
              </div>
            </div>
          </div>
        ) : (
          <div className="mt-5">
            <div className="flex items-center gap-3">
              <span className="w-11 text-xs font-mono tabular-nums text-[#9CA3AF]">
                {formatDuration(playerState.currentTime)}
              </span>
              <input
                type="range"
                aria-label="Seek playback position"
                min={0}
                max={duration}
                step={0.5}
                value={playerState.currentTime}
                onChange={(e) => onSeek(Number(e.target.value))}
                className="vault-scrubber w-full"
                style={{
                  background: `linear-gradient(to right, #E52D27 ${progressPct}%, rgba(255,255,255,0.14) ${progressPct}%)`,
                  height: '4px',
                  borderRadius: '9999px',
                }}
              />
              <span className="w-11 text-right text-xs font-mono tabular-nums text-[#9CA3AF]">
                {formatDuration(duration)}
              </span>
            </div>

            {playerState.error && (
              <p className="mt-2 text-xs text-amber-400">{playerState.error}</p>
            )}

            <div className="mt-4 flex flex-wrap items-center justify-between gap-4">
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={onPrevious}
                  className="flex h-11 w-11 items-center justify-center rounded-lg text-[#D1D5DB] transition-colors hover:bg-white/5 hover:text-white"
                  aria-label="Previous video"
                >
                  <SkipBack className="h-5 w-5" />
                </button>
                <button
                  type="button"
                  onClick={() => onSeekBy(-10)}
                  className="flex h-11 w-11 items-center justify-center rounded-lg text-[#D1D5DB] transition-colors hover:bg-white/5 hover:text-white"
                  aria-label="Rewind 10 seconds"
                >
                  <RotateCcw className="h-4 w-4" />
                </button>
                <button
                  type="button"
                  onClick={onTogglePlay}
                  className="flex h-12 w-12 items-center justify-center rounded-full bg-[#E52D27] text-white transition-transform hover:bg-[#cc241f] active:scale-95"
                  aria-label={playerState.isPlaying ? 'Pause' : 'Play'}
                >
                  {playerState.isPlaying ? (
                    <Pause className="h-5 w-5" />
                  ) : (
                    <Play className="h-5 w-5 translate-x-0.5" />
                  )}
                </button>
                <button
                  type="button"
                  onClick={() => onSeekBy(10)}
                  className="flex h-11 w-11 items-center justify-center rounded-lg text-[#D1D5DB] transition-colors hover:bg-white/5 hover:text-white"
                  aria-label="Forward 10 seconds"
                >
                  <RotateCw className="h-4 w-4" />
                </button>
                <button
                  type="button"
                  onClick={onNext}
                  className="flex h-11 w-11 items-center justify-center rounded-lg text-[#D1D5DB] transition-colors hover:bg-white/5 hover:text-white"
                  aria-label="Next video"
                >
                  <SkipForward className="h-5 w-5" />
                </button>
              </div>

              <div className="flex flex-wrap items-center gap-2">
                <button
                  type="button"
                  onClick={() => {
                    const idx = SPEEDS.indexOf(playerState.playbackRate);
                    const nextRate = SPEEDS[(idx + 1) % SPEEDS.length];
                    onChangeRate(nextRate);
                  }}
                  className="min-h-[40px] rounded-lg border border-white/10 bg-[#1C1F24] px-3 py-1.5 text-xs font-mono tabular-nums text-[#F4F4F5] hover:bg-[#262A31]"
                  aria-label="Playback speed"
                >
                  {playerState.playbackRate}x
                </button>

                <button
                  type="button"
                  onClick={() => onToggleLoop(!playerState.loopTrack)}
                  className={`inline-flex min-h-[40px] items-center gap-1.5 rounded-lg border px-3 py-1.5 text-xs font-medium transition-colors ${
                    playerState.loopTrack
                      ? 'border-[#E52D27]/50 bg-[#E52D27]/15 text-[#F4F4F5]'
                      : 'border-white/10 bg-[#1C1F24] text-[#9CA3AF] hover:text-[#F4F4F5]'
                  }`}
                >
                  <Repeat className="h-3.5 w-3.5" aria-hidden="true" />
                  <span>Loop</span>
                </button>

                <button
                  type="button"
                  onClick={() => onToggleLockMode(!playerState.lockPlaybackEnabled)}
                  className={`inline-flex min-h-[40px] items-center gap-1.5 rounded-lg border px-3 py-1.5 text-xs font-medium transition-colors ${
                    playerState.lockPlaybackEnabled
                      ? 'border-emerald-500/40 bg-emerald-500/10 text-emerald-300'
                      : 'border-white/10 bg-[#1C1F24] text-[#9CA3AF] hover:text-[#F4F4F5]'
                  }`}
                >
                  <Lock className="h-3.5 w-3.5" aria-hidden="true" />
                  <span>{playerState.lockPlaybackEnabled ? 'Lock Play On' : 'Lock Play Off'}</span>
                </button>

                <button
                  type="button"
                  onClick={() => onToggleWakeLock(!playerState.keepScreenAwake)}
                  className={`inline-flex min-h-[40px] items-center gap-1.5 rounded-lg border px-3 py-1.5 text-xs font-medium transition-colors ${
                    playerState.keepScreenAwake
                      ? 'border-white/25 bg-[#262A31] text-[#F4F4F5]'
                      : 'border-white/10 bg-[#1C1F24] text-[#9CA3AF] hover:text-[#F4F4F5]'
                  }`}
                  title="Keep screen awake while watching"
                >
                  <Sun className="h-3.5 w-3.5" aria-hidden="true" />
                  <span>{playerState.keepScreenAwake ? 'Awake' : 'Auto Sleep'}</span>
                </button>

                <button
                  type="button"
                  onClick={() => {
                    if (playerState.sleepRemainingSec === null) onSetSleepTimer(15);
                    else if (playerState.sleepRemainingSec > 900) onSetSleepTimer(null);
                    else onSetSleepTimer(30);
                  }}
                  className={`inline-flex min-h-[40px] items-center gap-1.5 rounded-lg border px-3 py-1.5 text-xs font-medium transition-colors tabular-nums ${
                    playerState.sleepRemainingSec !== null
                      ? 'border-amber-500/40 bg-amber-500/10 text-amber-300'
                      : 'border-white/10 bg-[#1C1F24] text-[#9CA3AF] hover:text-[#F4F4F5]'
                  }`}
                >
                  <Moon className="h-3.5 w-3.5" aria-hidden="true" />
                  <span>
                    {playerState.sleepRemainingSec !== null
                      ? `Sleep ${formatDuration(playerState.sleepRemainingSec)}`
                      : 'Sleep Timer'}
                  </span>
                </button>
              </div>
            </div>
          </div>
        )}

        {item.chapters.length > 0 && !isEmbedOnly && (
          <div className="mt-5 border-t border-white/[0.06] pt-4">
            <div className="flex flex-wrap items-center gap-2">
              {item.chapters.map((ch) => (
                <button
                  key={ch.label}
                  type="button"
                  onClick={() => onSeek(ch.timeSec)}
                  className="inline-flex min-h-[36px] items-center gap-2 rounded-lg bg-[#1C1F24] px-3 py-1.5 text-xs text-[#D1D5DB] transition-colors hover:bg-[#262A31] hover:text-white"
                >
                  <span className="font-mono tabular-nums text-[#E52D27]">
                    {formatDuration(ch.timeSec)}
                  </span>
                  <span>{ch.label}</span>
                </button>
              ))}
            </div>
          </div>
        )}
      </div>
    </section>
  );
};
