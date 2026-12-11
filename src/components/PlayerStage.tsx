import React, { useEffect, useRef, useState } from 'react';
import {
  CheckCircle2,
  Download,
  ExternalLink,
  Film,
  Headphones,
  Lock,
  Moon,
  Pause,
  PictureInPicture2,
  Play,
  Repeat,
  RotateCcw,
  RotateCw,
  Shield,
  SkipBack,
  SkipForward,
  Sun,
  Unlock,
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
  isPocketLocked: boolean;
  onOpenPocketLock: () => void;
  onClosePocketLock: () => void;
  onTogglePlay: () => void;
  onSeek: (timeSec: number) => void;
  onSeekBy: (deltaSec: number) => void;
  onNext: () => void;
  onPrevious: () => void;
  onChangeRate: (rate: number) => void;
  onToggleLoop: (loop: boolean) => void;
  onToggleLockMode: (enabled: boolean) => void;
  onToggleAudioOnly: (enabled: boolean) => void;
  onToggleWakeLock: (awake: boolean) => void;
  onSetSleepTimer: (minutes: number | null) => void;
  onCacheItem: (item: MediaItem) => void;
  onAttachLocalMedia: (item: MediaItem, file: File) => void;
  mediaHandlers: {
    onLoadedData: () => void;
    onTimeUpdate: () => void;
    onPlay: () => void;
    onPause: () => void;
    onEnded: () => void;
  };
}

const SPEEDS = [0.75, 1, 1.25, 1.5, 2];
const DIM_LEVELS = [
  { label: '10%', value: 0.1 },
  { label: '25%', value: 0.25 },
  { label: '50%', value: 0.5 },
] as const;

export const PlayerStage: React.FC<PlayerStageProps> = ({
  playerState,
  videoRef,
  isCached,
  cacheProgress,
  isPocketLocked,
  onOpenPocketLock,
  onClosePocketLock,
  onTogglePlay,
  onSeek,
  onSeekBy,
  onNext,
  onPrevious,
  onChangeRate,
  onToggleLoop,
  onToggleLockMode,
  onToggleAudioOnly,
  onToggleWakeLock,
  onSetSleepTimer,
  onCacheItem,
  onAttachLocalMedia,
  mediaHandlers,
}) => {
  const [imgError, setImgError] = useState(false);
  const [dimBrightness, setDimBrightness] = useState<number>(0.15);
  const [touchGuardLocked, setTouchGuardLocked] = useState<boolean>(true);
  const [now, setNow] = useState(() => new Date());
  const attachInputRef = useRef<HTMLInputElement | null>(null);
  const item = playerState.activeItem;

  // Keep clock and Screen Wake Lock active while Pocket Dim Lock is open
  useEffect(() => {
    if (!isPocketLocked) return;
    setTouchGuardLocked(true);
    setNow(new Date());
    const clockTimer = window.setInterval(() => setNow(new Date()), 1000);

    let sentinel: WakeLockSentinel | null = null;
    let active = true;
    if ('wakeLock' in navigator) {
      navigator.wakeLock
        .request('screen')
        .then((s) => {
          if (active) sentinel = s;
          else s.release().catch(() => {});
        })
        .catch(() => {});
    }

    const handleKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClosePocketLock();
    };
    window.addEventListener('keydown', handleKey);

    return () => {
      active = false;
      window.clearInterval(clockTimer);
      window.removeEventListener('keydown', handleKey);
      sentinel?.release().catch(() => {});
    };
  }, [isPocketLocked, onClosePocketLock]);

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
  const canRequestNativePiP =
    Boolean(item.isVideoFile && !playerState.audioOnlyBatterySaver) &&
    typeof document !== 'undefined' &&
    'pictureInPictureEnabled' in document &&
    document.pictureInPictureEnabled;

  const handleRequestPiP = async () => {
    const vid = videoRef.current;
    if (!vid) return;
    try {
      if (document.pictureInPictureElement) {
        await document.exitPictureInPicture();
      } else {
        await vid.requestPictureInPicture();
      }
    } catch {
      // Browser denied PiP if video hasn't loaded metadata yet
    }
  };

  const timeString = now.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
  const showVisualStreamInStage = isEmbedOnly || (item.isVideoFile && !playerState.audioOnlyBatterySaver);

  return (
    <section className="overflow-hidden rounded-2xl border border-white/[0.08] bg-[#131518]">
      {/* Pure-black OLED Pocket Lock backdrop (renders behind the repositioned live PiP player) */}
      {isPocketLocked && (
        <div
          className="fixed inset-0 z-50 flex flex-col items-center justify-between bg-black px-5 py-7"
          role="dialog"
          aria-modal="true"
          aria-label="Pocket Dim Lock Mode"
        >
          <div className="text-center select-none">
            <p className="font-display text-4xl font-bold tracking-tight tabular-nums text-white/75 sm:text-5xl">
              {timeString}
            </p>
            <p className="mt-1.5 max-w-xs truncate text-xs text-white/45">
              {item.title}
            </p>
            <p className="mt-1 text-[11px] text-white/35">
              {touchGuardLocked
                ? 'Pocket Touch Lock active · Tap Unlock Controls to interact'
                : 'Controls unlocked · Pure black OLED battery saver'}
            </p>
          </div>

          {/* Placeholder spacer when audio-only artwork or dimmed PiP sits in center */}
          {!showVisualStreamInStage && (
            <div className="flex flex-col items-center text-center">
              <div className="h-28 w-48 overflow-hidden rounded-xl border border-white/10 opacity-30">
                <img
                  src={playerState.activeThumbSrc || item.thumbnailUrl}
                  alt={item.title}
                  referrerPolicy="no-referrer"
                  className="h-full w-full object-cover"
                />
              </div>
              <p className="mt-3 font-mono text-xs tabular-nums text-white/50">
                {formatDuration(playerState.currentTime)} / {formatDuration(duration)}
              </p>
            </div>
          )}

          {/* Bottom lock controls */}
          <div className="w-full max-w-md space-y-3">
            {!touchGuardLocked && !isEmbedOnly && (
              <div className="flex items-center justify-center gap-3 rounded-2xl border border-white/10 bg-[#0B0C0E]/90 px-4 py-3">
                <button
                  type="button"
                  onClick={onPrevious}
                  className="flex h-11 w-11 items-center justify-center rounded-full text-white/80 hover:bg-white/10"
                  aria-label="Previous"
                >
                  <SkipBack className="h-5 w-5" />
                </button>
                <button
                  type="button"
                  onClick={() => onSeekBy(-10)}
                  className="flex h-11 w-11 items-center justify-center rounded-full text-white/80 hover:bg-white/10"
                  aria-label="Rewind 10 seconds"
                >
                  <RotateCcw className="h-4 w-4" />
                </button>
                <button
                  type="button"
                  onClick={onTogglePlay}
                  className="flex h-12 w-12 items-center justify-center rounded-full bg-white/90 text-black active:scale-95"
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
                  className="flex h-11 w-11 items-center justify-center rounded-full text-white/80 hover:bg-white/10"
                  aria-label="Forward 10 seconds"
                >
                  <RotateCw className="h-4 w-4" />
                </button>
                <button
                  type="button"
                  onClick={onNext}
                  className="flex h-11 w-11 items-center justify-center rounded-full text-white/80 hover:bg-white/10"
                  aria-label="Next"
                >
                  <SkipForward className="h-5 w-5" />
                </button>
              </div>
            )}

            {!touchGuardLocked && showVisualStreamInStage && (
              <div className="flex items-center justify-center gap-2">
                <span className="text-xs text-white/50">Dimmer:</span>
                {DIM_LEVELS.map((lvl) => (
                  <button
                    key={lvl.label}
                    type="button"
                    onClick={() => setDimBrightness(lvl.value)}
                    className={`min-h-[36px] rounded-lg px-3 py-1 text-xs font-mono tabular-nums transition-colors ${
                      Math.abs(dimBrightness - lvl.value) < 0.06
                        ? 'bg-white/20 text-white'
                        : 'bg-white/5 text-white/50 hover:text-white'
                    }`}
                  >
                    {lvl.label}
                  </button>
                ))}
              </div>
            )}

            <div className="flex items-center justify-center gap-3">
              <button
                type="button"
                onClick={() => setTouchGuardLocked((v) => !v)}
                className={`inline-flex min-h-[44px] items-center gap-2 rounded-full border px-5 py-2.5 text-xs font-medium transition-colors whitespace-nowrap ${
                  touchGuardLocked
                    ? 'border-white/15 bg-white/5 text-white/70 hover:bg-white/10'
                    : 'border-emerald-500/40 bg-emerald-500/15 text-emerald-300'
                }`}
              >
                <Shield className="h-4 w-4" aria-hidden="true" />
                <span>{touchGuardLocked ? 'Unlock Controls' : 'Lock Controls'}</span>
              </button>

              {!touchGuardLocked && (
                <button
                  type="button"
                  onClick={onClosePocketLock}
                  className="inline-flex min-h-[44px] items-center gap-2 rounded-full border border-white/20 bg-white/10 px-5 py-2.5 text-xs font-semibold text-white hover:bg-white/20 whitespace-nowrap"
                >
                  <Unlock className="h-4 w-4" aria-hidden="true" />
                  <span>Exit Dim Lock</span>
                </button>
              )}
            </div>
          </div>
        </div>
      )}

      {/* Media viewport: stays mounted and moves seamlessly into centered dimmed PiP when Pocket Lock is active */}
      <div
        className={
          isPocketLocked && showVisualStreamInStage
            ? 'fixed left-1/2 top-1/2 z-[51] w-[260px] aspect-video -translate-x-1/2 -translate-y-1/2 overflow-hidden rounded-xl border border-white/10 bg-black'
            : 'relative aspect-video w-full overflow-hidden bg-black'
        }
      >
        {isEmbedOnly && item.youtubeId ? (
          <div
            className={`relative h-full w-full ${
              isPocketLocked && touchGuardLocked ? 'pointer-events-none' : ''
            }`}
            style={isPocketLocked ? { filter: `brightness(${dimBrightness})` } : undefined}
          >
            <iframe
              className="h-full w-full"
              src={`https://www.youtube-nocookie.com/embed/${item.youtubeId}?rel=0`}
              title={item.title}
              allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture"
              allowFullScreen
            />
          </div>
        ) : item.isVideoFile && !playerState.audioOnlyBatterySaver ? (
          <div
            className={`relative h-full w-full ${
              isPocketLocked && touchGuardLocked ? 'pointer-events-none' : ''
            }`}
            style={isPocketLocked ? { filter: `brightness(${dimBrightness})` } : undefined}
          >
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
          </div>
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
                    <span>Local Vault Stream</span>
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

      {/* Reserve aspect-video layout space when visual player floats into Pocket Dim Lock */}
      {isPocketLocked && showVisualStreamInStage && (
        <div className="aspect-video w-full bg-black" aria-hidden="true" />
      )}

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

            {canRequestNativePiP && (
              <button
                type="button"
                onClick={() => void handleRequestPiP()}
                className="inline-flex min-h-[40px] items-center gap-2 rounded-lg border border-white/10 bg-[#1C1F24] px-3.5 py-2 text-xs font-medium text-[#F4F4F5] transition-colors hover:bg-[#262A31] whitespace-nowrap"
              >
                <PictureInPicture2 className="h-3.5 w-3.5 text-[#E52D27]" aria-hidden="true" />
                <span>Pop-out PiP</span>
              </button>
            )}

            <button
              type="button"
              onClick={onOpenPocketLock}
              className="inline-flex min-h-[40px] items-center gap-2 rounded-lg border border-white/10 bg-[#1C1F24] px-3.5 py-2 text-xs font-medium text-[#F4F4F5] transition-colors hover:bg-[#262A31] whitespace-nowrap"
            >
              <Lock className="h-3.5 w-3.5 text-[#E52D27]" aria-hidden="true" />
              <span>Pocket Dim Lock</span>
            </button>
          </div>
        </div>

        {isEmbedOnly ? (
          <div className="mt-5 rounded-xl border border-amber-500/25 bg-[#1C1F24]/70 p-4">
            <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
              <div className="min-w-0">
                <p className="text-sm font-medium text-amber-200">
                  YouTube embed — use Pocket Dim Lock or attach a file
                </p>
                <p className="mt-1 text-xs leading-relaxed text-[#9CA3AF]">
                  Pressing your phone&apos;s power button pauses YouTube embeds. Tap <strong className="text-[#F4F4F5]">Pocket Dim Lock</strong> above to keep YouTube running in a dimmed mini PiP on a pure-black OLED screen with touch controls locked—or attach a local MP3/M4A/MP4 file for full screen-off playback.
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

                {item.isVideoFile && (
                  <button
                    type="button"
                    onClick={() => onToggleAudioOnly(!playerState.audioOnlyBatterySaver)}
                    className={`inline-flex min-h-[40px] items-center gap-1.5 rounded-lg border px-3 py-1.5 text-xs font-medium transition-colors ${
                      playerState.audioOnlyBatterySaver
                        ? 'border-emerald-500/40 bg-emerald-500/10 text-emerald-300'
                        : 'border-white/10 bg-[#1C1F24] text-[#9CA3AF] hover:text-[#F4F4F5]'
                    }`}
                    title="Decode audio only to conserve battery and keep playing while locked"
                  >
                    <Headphones className="h-3.5 w-3.5" aria-hidden="true" />
                    <span>{playerState.audioOnlyBatterySaver ? 'Audio-Only Saver' : 'Video + Audio'}</span>
                  </button>
                )}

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
