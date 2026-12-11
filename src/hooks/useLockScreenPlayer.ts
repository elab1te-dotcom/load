import { useCallback, useEffect, useRef, useState } from 'react';
import { generateTrackWavBlob, getClientTrackSpecById } from '../services/clientMediaCatalog';
import {
  getCachedRecord,
  updateRecordPlaybackStats,
} from '../services/vaultStorage';
import type { MediaItem } from '../types/media';

export interface PlayerState {
  activeItem: MediaItem | null;
  activeMediaSrc: string | null;
  activeThumbSrc: string | null;
  isFromCache: boolean;
  loadTimeMs: number | null;
  isPlaying: boolean;
  isLoading: boolean;
  currentTime: number;
  duration: number;
  playbackRate: number;
  loopTrack: boolean;
  lockPlaybackEnabled: boolean;
  audioOnlyBatterySaver: boolean;
  keepScreenAwake: boolean;
  sleepRemainingSec: number | null;
  mediaSessionSupported: boolean;
  backgroundCount: number;
  error: string | null;
}

export function useLockScreenPlayer(
  playlist: MediaItem[],
  onStatsUpdated?: () => void
) {
  const audioRef = useRef<HTMLAudioElement | null>(null);
  const videoRef = useRef<HTMLVideoElement | null>(null);
  const mediaObjectUrlRef = useRef<string | null>(null);
  const thumbObjectUrlRef = useRef<string | null>(null);
  const loadStartRef = useRef<number>(0);
  const wakeLockRef = useRef<WakeLockSentinel | null>(null);
  const playRequestIdRef = useRef<number>(0);

  const [state, setState] = useState<PlayerState>({
    activeItem: null,
    activeMediaSrc: null,
    activeThumbSrc: null,
    isFromCache: false,
    loadTimeMs: null,
    isPlaying: false,
    isLoading: false,
    currentTime: 0,
    duration: 0,
    playbackRate: 1,
    loopTrack: true,
    lockPlaybackEnabled: true,
    audioOnlyBatterySaver: false,
    keepScreenAwake: false,
    sleepRemainingSec: null,
    mediaSessionSupported: typeof navigator !== 'undefined' && 'mediaSession' in navigator,
    backgroundCount: 0,
    error: null,
  });

  const activeItemRef = useRef<MediaItem | null>(null);
  activeItemRef.current = state.activeItem;

  const isFromCacheRef = useRef<boolean>(false);
  isFromCacheRef.current = state.isFromCache;

  const audioOnlyRef = useRef<boolean>(false);
  audioOnlyRef.current = state.audioOnlyBatterySaver;

  const getActiveMediaElement = useCallback((): HTMLMediaElement | null => {
    if (activeItemRef.current?.isVideoFile && !audioOnlyRef.current) {
      return videoRef.current;
    }
    return audioRef.current;
  }, []);

  const revokeObjectUrls = useCallback(() => {
    if (mediaObjectUrlRef.current) {
      URL.revokeObjectURL(mediaObjectUrlRef.current);
      mediaObjectUrlRef.current = null;
    }
    if (thumbObjectUrlRef.current) {
      URL.revokeObjectURL(thumbObjectUrlRef.current);
      thumbObjectUrlRef.current = null;
    }
  }, []);

  useEffect(() => {
    return () => {
      revokeObjectUrls();
      if (wakeLockRef.current) {
        wakeLockRef.current.release().catch(() => {});
      }
    };
  }, [revokeObjectUrls]);

  // Keep screen awake toggle via Screen Wake Lock API
  useEffect(() => {
    let active = true;
    async function syncWakeLock() {
      if (!('wakeLock' in navigator)) return;
      if (state.keepScreenAwake && state.isPlaying) {
        try {
          const sentinel = await navigator.wakeLock.request('screen');
          if (active) {
            wakeLockRef.current = sentinel;
          } else {
            sentinel.release().catch(() => {});
          }
        } catch {
          // Ignore permission/battery saver denial
        }
      } else if (wakeLockRef.current) {
        await wakeLockRef.current.release().catch(() => {});
        wakeLockRef.current = null;
      }
    }
    syncWakeLock();
    return () => {
      active = false;
    };
  }, [state.keepScreenAwake, state.isPlaying]);

  // Track screen lock / background transitions while playing
  useEffect(() => {
    const handleVisibility = () => {
      if (document.visibilityState === 'hidden' && state.isPlaying && state.lockPlaybackEnabled) {
        setState((prev) => ({
          ...prev,
          backgroundCount: prev.backgroundCount + 1,
        }));
      }
    };
    document.addEventListener('visibilitychange', handleVisibility);
    return () => document.removeEventListener('visibilitychange', handleVisibility);
  }, [state.isPlaying, state.lockPlaybackEnabled]);

  // Sleep timer countdown
  useEffect(() => {
    if (state.sleepRemainingSec === null || !state.isPlaying) return;
    const id = window.setInterval(() => {
      setState((prev) => {
        if (prev.sleepRemainingSec === null) return prev;
        if (prev.sleepRemainingSec <= 1) {
          const el = getActiveMediaElement();
          el?.pause();
          return { ...prev, isPlaying: false, sleepRemainingSec: null };
        }
        return { ...prev, sleepRemainingSec: prev.sleepRemainingSec - 1 };
      });
    }, 1000);
    return () => window.clearInterval(id);
  }, [state.sleepRemainingSec, state.isPlaying, getActiveMediaElement]);

  const syncMediaSessionMetadata = useCallback(
    (item: MediaItem, thumbSrc: string | null) => {
      if (!('mediaSession' in navigator)) return;
      try {
        const resolvedThumb = thumbSrc
          ? thumbSrc.startsWith('blob:') ||
            thumbSrc.startsWith('http') ||
            thumbSrc.startsWith('data:')
            ? thumbSrc
            : `${window.location.origin}${thumbSrc}`
          : `${window.location.origin}/pwa-512x512.png`;

        navigator.mediaSession.metadata = new MediaMetadata({
          title: item.title,
          artist: item.channel,
          album: 'TubeCache Local Vault',
          artwork: [
            { src: resolvedThumb, sizes: '512x512', type: 'image/jpeg' },
            { src: `${window.location.origin}/pwa-192x192.png`, sizes: '192x192', type: 'image/png' },
          ],
        });
      } catch {
        // Ignore browsers with restricted MediaMetadata
      }
    },
    []
  );

  const playItem = useCallback(
    async (item: MediaItem, autoPlay = true) => {
      const requestId = ++playRequestIdRef.current;
      loadStartRef.current = performance.now();

      audioRef.current?.pause();
      videoRef.current?.pause();

      setState((prev) => ({
        ...prev,
        activeItem: item,
        isLoading: true,
        error: null,
        currentTime: 0,
        duration: item.durationSec,
      }));

      revokeObjectUrls();

      try {
        const cached = await getCachedRecord(item.id);
        if (requestId !== playRequestIdRef.current) return;

        let mediaSrc: string | null = null;
        let thumbSrc: string | null = item.thumbnailUrl;
        let isFromCache = false;

        if (cached && cached.mediaBlob) {
          mediaSrc = URL.createObjectURL(cached.mediaBlob);
          mediaObjectUrlRef.current = mediaSrc;
          isFromCache = true;

          if (cached.thumbnailBlob) {
            thumbSrc = URL.createObjectURL(cached.thumbnailBlob);
            thumbObjectUrlRef.current = thumbSrc;
          }
        } else if (item.mediaUrl?.startsWith('synth://')) {
          const trackId = item.mediaUrl.slice('synth://'.length);
          const spec = getClientTrackSpecById(trackId) ?? getClientTrackSpecById(item.id);
          if (spec) {
            const blob = generateTrackWavBlob(spec);
            mediaSrc = URL.createObjectURL(blob);
            mediaObjectUrlRef.current = mediaSrc;
          }
        } else if (item.mediaUrl && !item.mediaUrl.startsWith('local://')) {
          mediaSrc = item.mediaUrl;
        }

        setState((prev) => ({
          ...prev,
          activeItem: item,
          activeMediaSrc: mediaSrc,
          activeThumbSrc: thumbSrc,
          isFromCache,
          isLoading: Boolean(mediaSrc),
          isPlaying: false,
        }));

        syncMediaSessionMetadata(item, thumbSrc);

        if (!mediaSrc) {
          setState((prev) => ({
            ...prev,
            isLoading: false,
            loadTimeMs: null,
          }));
          return;
        }

        requestAnimationFrame(() => {
          if (requestId !== playRequestIdRef.current) return;
          const targetEl =
            item.isVideoFile && !audioOnlyRef.current ? videoRef.current : audioRef.current;
          if (!targetEl) return;

          targetEl.src = mediaSrc;
          targetEl.playbackRate = state.playbackRate;
          targetEl.loop = state.loopTrack;
          targetEl.load();

          if (autoPlay) {
            targetEl
              .play()
              .then(() => {
                if ('mediaSession' in navigator) {
                  navigator.mediaSession.playbackState = 'playing';
                }
              })
              .catch((err: unknown) => {
                const msg = err instanceof Error ? err.message : 'Tap Play to start audio';
                setState((prev) => ({ ...prev, isPlaying: false, isLoading: false, error: msg }));
              });
          }
        });
      } catch (err) {
        if (requestId !== playRequestIdRef.current) return;
        setState((prev) => ({
          ...prev,
          isLoading: false,
          error: err instanceof Error ? err.message : 'Failed to load media',
        }));
      }
    },
    [revokeObjectUrls, state.loopTrack, state.playbackRate, syncMediaSessionMetadata]
  );

  const toggleAudioOnlyBatterySaver = useCallback(
    (enabled: boolean) => {
      const currentItem = activeItemRef.current;
      const currentSrc = state.activeMediaSrc;

      if (!currentItem || !currentItem.isVideoFile || !currentSrc) {
        setState((prev) => ({ ...prev, audioOnlyBatterySaver: enabled }));
        return;
      }

      const prevEl = audioOnlyRef.current ? audioRef.current : videoRef.current;
      const resumeTime = prevEl?.currentTime || 0;
      const wasPlaying = prevEl ? !prevEl.paused : false;
      prevEl?.pause();

      audioOnlyRef.current = enabled;
      setState((prev) => ({ ...prev, audioOnlyBatterySaver: enabled }));

      requestAnimationFrame(() => {
        const nextEl = enabled ? audioRef.current : videoRef.current;
        if (!nextEl) return;
        nextEl.src = currentSrc;
        nextEl.playbackRate = state.playbackRate;
        nextEl.loop = state.loopTrack;
        nextEl.load();
        const onReady = () => {
          nextEl.removeEventListener('loadedmetadata', onReady);
          if (resumeTime > 0 && Number.isFinite(nextEl.duration)) {
            nextEl.currentTime = Math.min(resumeTime, nextEl.duration);
          }
          if (wasPlaying) {
            nextEl.play().catch(() => {});
          }
        };
        nextEl.addEventListener('loadedmetadata', onReady);
      });
    },
    [state.activeMediaSrc, state.loopTrack, state.playbackRate]
  );

  const togglePlayPause = useCallback(async () => {
    const el = getActiveMediaElement();
    if (!el || !state.activeMediaSrc) return;

    if (el.paused) {
      try {
        await el.play();
        if ('mediaSession' in navigator) {
          navigator.mediaSession.playbackState = 'playing';
        }
      } catch (err) {
        setState((prev) => ({
          ...prev,
          error: err instanceof Error ? err.message : 'Playback blocked by browser',
        }));
      }
    } else {
      el.pause();
      if ('mediaSession' in navigator) {
        navigator.mediaSession.playbackState = 'paused';
      }
    }
  }, [getActiveMediaElement, state.activeMediaSrc]);

  const seekTo = useCallback(
    (timeSec: number) => {
      const el = getActiveMediaElement();
      if (!el || !Number.isFinite(timeSec)) return;
      const clamped = Math.max(0, Math.min(el.duration || state.duration || 0, timeSec));
      el.currentTime = clamped;
      setState((prev) => ({ ...prev, currentTime: clamped }));
    },
    [getActiveMediaElement, state.duration]
  );

  const seekBy = useCallback(
    (deltaSec: number) => {
      const el = getActiveMediaElement();
      if (!el) return;
      seekTo((el.currentTime || 0) + deltaSec);
    },
    [getActiveMediaElement, seekTo]
  );

  const playNext = useCallback(() => {
    const playable = playlist.filter((p) => Boolean(p.mediaUrl) || p.sourceType !== 'youtube-embed');
    if (playable.length === 0) return;
    const idx = playable.findIndex((p) => p.id === activeItemRef.current?.id);
    const nextItem = playable[(idx + 1) % playable.length];
    if (nextItem) void playItem(nextItem, true);
  }, [playlist, playItem]);

  const playPrevious = useCallback(() => {
    const playable = playlist.filter((p) => Boolean(p.mediaUrl) || p.sourceType !== 'youtube-embed');
    if (playable.length === 0) return;
    const idx = playable.findIndex((p) => p.id === activeItemRef.current?.id);
    const prevIdx = idx <= 0 ? playable.length - 1 : idx - 1;
    const prevItem = playable[prevIdx];
    if (prevItem) void playItem(prevItem, true);
  }, [playlist, playItem]);

  useEffect(() => {
    if (!('mediaSession' in navigator)) return;
    const ms = navigator.mediaSession;

    const safeSet = (
      action: MediaSessionAction,
      handler: MediaSessionActionHandler | null
    ) => {
      try {
        ms.setActionHandler(action, handler);
      } catch {
        // Unsupported action in this browser
      }
    };

    safeSet('play', () => {
      const el = getActiveMediaElement();
      el?.play().catch(() => {});
    });
    safeSet('pause', () => {
      const el = getActiveMediaElement();
      el?.pause();
    });
    safeSet('seekbackward', (details) => {
      seekBy(-(details.seekOffset ?? 10));
    });
    safeSet('seekforward', (details) => {
      seekBy(details.seekOffset ?? 10);
    });
    safeSet('seekto', (details) => {
      if (typeof details.seekTime === 'number') {
        seekTo(details.seekTime);
      }
    });
    safeSet('previoustrack', () => playPrevious());
    safeSet('nexttrack', () => playNext());
    safeSet('stop', () => {
      const el = getActiveMediaElement();
      if (el) {
        el.pause();
        el.currentTime = 0;
      }
    });

    return () => {
      safeSet('play', null);
      safeSet('pause', null);
      safeSet('seekbackward', null);
      safeSet('seekforward', null);
      safeSet('seekto', null);
      safeSet('previoustrack', null);
      safeSet('nexttrack', null);
      safeSet('stop', null);
    };
  }, [getActiveMediaElement, playNext, playPrevious, seekBy, seekTo]);

  const handleLoadedData = useCallback(() => {
    const el = getActiveMediaElement();
    const measured = Math.max(1, Math.round(performance.now() - loadStartRef.current));
    const dur = el && Number.isFinite(el.duration) && el.duration > 0 ? el.duration : state.duration;

    setState((prev) => ({
      ...prev,
      isLoading: false,
      loadTimeMs: measured,
      duration: dur,
    }));

    if (activeItemRef.current && isFromCacheRef.current) {
      updateRecordPlaybackStats(activeItemRef.current.id, measured)
        .then(() => onStatsUpdated?.())
        .catch(() => {});
    }
  }, [getActiveMediaElement, onStatsUpdated, state.duration]);

  const handleTimeUpdate = useCallback(() => {
    const el = getActiveMediaElement();
    if (!el) return;
    const current = el.currentTime || 0;
    const dur = Number.isFinite(el.duration) && el.duration > 0 ? el.duration : state.duration;

    setState((prev) => ({
      ...prev,
      currentTime: current,
      duration: dur,
    }));

    if ('mediaSession' in navigator && typeof navigator.mediaSession.setPositionState === 'function') {
      try {
        if (dur > 0 && current <= dur) {
          navigator.mediaSession.setPositionState({
            duration: dur,
            playbackRate: el.playbackRate || 1,
            position: current,
          });
        }
      } catch {
        // Ignore invalid position state errors
      }
    }
  }, [getActiveMediaElement, state.duration]);

  const handlePlayEvent = useCallback(() => {
    setState((prev) => ({ ...prev, isPlaying: true, isLoading: false, error: null }));
    if ('mediaSession' in navigator) {
      navigator.mediaSession.playbackState = 'playing';
    }
  }, []);

  const handlePauseEvent = useCallback(() => {
    setState((prev) => ({ ...prev, isPlaying: false }));
    if ('mediaSession' in navigator) {
      navigator.mediaSession.playbackState = 'paused';
    }
  }, []);

  const handleEndedEvent = useCallback(() => {
    if (!state.loopTrack) {
      playNext();
    }
  }, [playNext, state.loopTrack]);

  const setPlaybackRate = useCallback(
    (rate: number) => {
      const el = getActiveMediaElement();
      if (el) el.playbackRate = rate;
      setState((prev) => ({ ...prev, playbackRate: rate }));
    },
    [getActiveMediaElement]
  );

  const setLoopTrack = useCallback(
    (loop: boolean) => {
      const el = getActiveMediaElement();
      if (el) el.loop = loop;
      setState((prev) => ({ ...prev, loopTrack: loop }));
    },
    [getActiveMediaElement]
  );

  const setLockPlaybackEnabled = useCallback((enabled: boolean) => {
    setState((prev) => ({ ...prev, lockPlaybackEnabled: enabled }));
  }, []);

  const setKeepScreenAwake = useCallback((awake: boolean) => {
    setState((prev) => ({ ...prev, keepScreenAwake: awake }));
  }, []);

  const setSleepTimer = useCallback((minutes: number | null) => {
    setState((prev) => ({
      ...prev,
      sleepRemainingSec: minutes ? minutes * 60 : null,
    }));
  }, []);

  return {
    audioRef,
    videoRef,
    state,
    playItem,
    togglePlayPause,
    seekTo,
    seekBy,
    playNext,
    playPrevious,
    setPlaybackRate,
    setLoopTrack,
    setLockPlaybackEnabled,
    toggleAudioOnlyBatterySaver,
    setKeepScreenAwake,
    setSleepTimer,
    mediaHandlers: {
      onLoadedData: handleLoadedData,
      onTimeUpdate: handleTimeUpdate,
      onPlay: handlePlayEvent,
      onPause: handlePauseEvent,
      onEnded: handleEndedEvent,
    },
  };
}
