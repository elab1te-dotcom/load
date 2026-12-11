import React, { useEffect, useState } from 'react';
import {
  CheckCircle2,
  Lock,
  Pause,
  Play,
  RotateCcw,
  RotateCw,
  SkipBack,
  SkipForward,
  Unlock,
} from 'lucide-react';
import type { PlayerState } from '../hooks/useLockScreenPlayer';
import { formatDuration } from '../services/vaultStorage';

interface LockScreenPreviewProps {
  playerState: PlayerState;
  isFullOverlay: boolean;
  onOpenFullOverlay: () => void;
  onCloseFullOverlay: () => void;
  onTogglePlay: () => void;
  onSeek: (timeSec: number) => void;
  onSeekBy: (deltaSec: number) => void;
  onNext: () => void;
  onPrevious: () => void;
  onToggleLockMode: (enabled: boolean) => void;
}

export const LockScreenPreview: React.FC<LockScreenPreviewProps> = ({
  playerState,
  isFullOverlay,
  onOpenFullOverlay,
  onCloseFullOverlay,
  onTogglePlay,
  onSeek,
  onSeekBy,
  onNext,
  onPrevious,
  onToggleLockMode,
}) => {
  const [now, setNow] = useState(() => new Date());

  useEffect(() => {
    const timer = window.setInterval(() => setNow(new Date()), 1000);
    return () => window.clearInterval(timer);
  }, []);

  const timeString = now.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
  const dateString = now.toLocaleDateString([], { weekday: 'long', month: 'long', day: 'numeric' });

  const item = playerState.activeItem;
  const duration = playerState.duration || item?.durationSec || 1;
  const progressPct = Math.min(100, Math.max(0, (playerState.currentTime / duration) * 100));

  const lockCard = (
    <div className="mx-auto w-full max-w-md rounded-3xl border border-white/15 bg-[#111317]/95 p-6 shadow-2xl">
      <div className="flex items-center gap-3.5">
        <div className="h-14 w-14 shrink-0 overflow-hidden rounded-xl bg-[#1C1F24]">
          {playerState.activeThumbSrc || item?.thumbnailUrl ? (
            <img
              src={playerState.activeThumbSrc || item?.thumbnailUrl}
              alt={item?.title || 'Media artwork'}
              referrerPolicy="no-referrer"
              className="h-full w-full object-cover"
            />
          ) : (
            <div className="flex h-full w-full items-center justify-center text-xs text-[#6B7280]">
              Audio
            </div>
          )}
        </div>
        <div className="min-w-0 flex-1">
          <p className="truncate font-display text-sm font-semibold text-[#F4F4F5]">
            {item ? item.title : 'No track selected'}
          </p>
          <p className="mt-0.5 truncate text-xs text-[#9CA3AF]">
            {item ? `${item.channel} · TubeCache Vault` : 'Select a cached video to play'}
          </p>
        </div>
      </div>

      <div className="mt-5">
        <input
          type="range"
          aria-label="Lock screen scrub bar"
          min={0}
          max={duration}
          step={0.5}
          value={playerState.currentTime}
          onChange={(e) => onSeek(Number(e.target.value))}
          disabled={!item}
          className="vault-scrubber w-full"
          style={{
            background: `linear-gradient(to right, #F4F4F5 ${progressPct}%, rgba(255,255,255,0.2) ${progressPct}%)`,
            height: '4px',
            borderRadius: '9999px',
          }}
        />
        <div className="mt-1.5 flex items-center justify-between text-[11px] font-mono tabular-nums text-[#9CA3AF]">
          <span>{formatDuration(playerState.currentTime)}</span>
          <span>-{formatDuration(Math.max(0, duration - playerState.currentTime))}</span>
        </div>
      </div>

      <div className="mt-4 flex items-center justify-between px-2">
        <button
          type="button"
          onClick={onPrevious}
          disabled={!item}
          className="flex h-11 w-11 items-center justify-center rounded-full text-[#D1D5DB] hover:bg-white/10 disabled:opacity-40"
          aria-label="Previous track"
        >
          <SkipBack className="h-5 w-5" />
        </button>
        <button
          type="button"
          onClick={() => onSeekBy(-10)}
          disabled={!item}
          className="flex h-11 w-11 items-center justify-center rounded-full text-[#D1D5DB] hover:bg-white/10 disabled:opacity-40"
          aria-label="Rewind 10 seconds"
        >
          <RotateCcw className="h-5 w-5" />
        </button>
        <button
          type="button"
          onClick={onTogglePlay}
          disabled={!item}
          className="flex h-14 w-14 items-center justify-center rounded-full bg-white text-[#0B0C0E] transition-transform active:scale-95 disabled:opacity-40"
          aria-label={playerState.isPlaying ? 'Pause' : 'Play'}
        >
          {playerState.isPlaying ? (
            <Pause className="h-6 w-6" />
          ) : (
            <Play className="h-6 w-6 translate-x-0.5" />
          )}
        </button>
        <button
          type="button"
          onClick={() => onSeekBy(10)}
          disabled={!item}
          className="flex h-11 w-11 items-center justify-center rounded-full text-[#D1D5DB] hover:bg-white/10 disabled:opacity-40"
          aria-label="Forward 10 seconds"
        >
          <RotateCw className="h-5 w-5" />
        </button>
        <button
          type="button"
          onClick={onNext}
          disabled={!item}
          className="flex h-11 w-11 items-center justify-center rounded-full text-[#D1D5DB] hover:bg-white/10 disabled:opacity-40"
          aria-label="Next track"
        >
          <SkipForward className="h-5 w-5" />
        </button>
      </div>
    </div>
  );

  return (
    <>
      <div className="grid grid-cols-1 gap-8 lg:grid-cols-12 lg:items-start">
        <div className="space-y-6 lg:col-span-6">
          <div>
            <h2 className="font-display text-2xl font-bold text-[#F4F4F5]">
              Lock-Screen &amp; Background Playback
            </h2>
            <p className="mt-2 text-sm leading-relaxed text-[#9CA3AF]">
              Native HTML audio playback paired with the Media Session API keeps locally cached tracks running when you lock your phone screen—saving battery with the display off while keeping hardware controls on your lock screen.
            </p>
            {item?.sourceType === 'youtube-embed' && !item.mediaUrl && (
              <p className="mt-3 rounded-xl border border-amber-500/30 bg-amber-950/30 p-3 text-xs leading-relaxed text-amber-200">
                The current item is an online YouTube embed, which YouTube pauses automatically when the screen locks. Switch to a locally cached track or attach an MP3/M4A/MP4 file to use lock-screen playback.
              </p>
            )}
          </div>

          <div className="divide-y divide-white/[0.08] rounded-2xl border border-white/[0.08] bg-[#131518]">
            <div className="flex items-center justify-between gap-4 p-4">
              <div>
                <p className="text-sm font-semibold text-[#F4F4F5]">Background Lock Continuity</p>
                <p className="mt-0.5 text-xs text-[#9CA3AF]">
                  Keep playback active when device screen locks or tab is hidden
                </p>
              </div>
              <button
                type="button"
                onClick={() => onToggleLockMode(!playerState.lockPlaybackEnabled)}
                className={`min-h-[40px] rounded-lg px-4 py-2 text-xs font-semibold transition-colors whitespace-nowrap ${
                  playerState.lockPlaybackEnabled
                    ? 'bg-emerald-500/15 text-emerald-300 border border-emerald-500/40'
                    : 'bg-[#1C1F24] text-[#9CA3AF] border border-white/10'
                }`}
              >
                {playerState.lockPlaybackEnabled ? 'Enabled' : 'Disabled'}
              </button>
            </div>

            <div className="flex items-center justify-between gap-4 p-4">
              <div>
                <p className="text-sm font-semibold text-[#F4F4F5]">Media Session Hardware Controls</p>
                <p className="mt-0.5 text-xs text-[#9CA3AF]">
                  Play, Pause, Seek ±10s, Next/Previous &amp; Live Scrubber synced
                </p>
              </div>
              <span className="inline-flex items-center gap-1.5 text-xs font-medium text-emerald-400">
                <CheckCircle2 className="h-4 w-4" aria-hidden="true" />
                <span>{playerState.mediaSessionSupported ? 'Registered' : 'Standard'}</span>
              </span>
            </div>

            <div className="flex items-center justify-between gap-4 p-4">
              <div>
                <p className="text-sm font-semibold text-[#F4F4F5]">OLED Dim &amp; Lock Display</p>
                <p className="mt-0.5 text-xs text-[#9CA3AF]">
                  Enter full-screen low-brightness lock display while keeping playback active
                </p>
              </div>
              <button
                type="button"
                onClick={onOpenFullOverlay}
                className="inline-flex min-h-[40px] items-center gap-2 rounded-lg bg-[#E52D27] px-4 py-2 text-xs font-semibold text-white hover:bg-[#cc241f] whitespace-nowrap"
              >
                <Lock className="h-3.5 w-3.5" aria-hidden="true" />
                <span>Lock Display</span>
              </button>
            </div>
          </div>
        </div>

        <div className="rounded-2xl border border-white/[0.08] bg-[#07080A] p-6 sm:p-8 lg:col-span-6">
          <div className="mb-6 text-center">
            <p className="text-xs font-medium text-[#9CA3AF]">{dateString}</p>
            <p className="mt-1 font-display text-5xl font-bold tracking-tight tabular-nums text-[#F4F4F5]">
              {timeString}
            </p>
          </div>
          {lockCard}
        </div>
      </div>

      {isFullOverlay && (
        <div className="fixed inset-0 z-50 flex flex-col items-center justify-between bg-black p-6 sm:p-10">
          <div className="mt-4 text-center">
            <Lock className="mx-auto mb-3 h-5 w-5 text-[#9CA3AF]" aria-hidden="true" />
            <p className="text-sm text-[#9CA3AF]">{dateString}</p>
            <p className="mt-1 font-display text-6xl font-bold tracking-tight tabular-nums text-white sm:text-7xl">
              {timeString}
            </p>
          </div>

          <div className="w-full">{lockCard}</div>

          <button
            type="button"
            onClick={onCloseFullOverlay}
            className="mb-4 inline-flex min-h-[48px] items-center gap-2 rounded-full border border-white/20 bg-white/10 px-6 py-3 text-sm font-medium text-white transition-colors hover:bg-white/20"
          >
            <Unlock className="h-4 w-4" aria-hidden="true" />
            <span>Unlock Screen</span>
          </button>
        </div>
      )}
    </>
  );
};
