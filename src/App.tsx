import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Download, HardDrive, Lock, Pause, Play, Search, Zap } from 'lucide-react';
import { AddVideoModal } from './components/AddVideoModal';
import { LockScreenPreview } from './components/LockScreenPreview';
import { MediaCard } from './components/MediaCard';
import { MobileBottomNav } from './components/MobileBottomNav';
import { OfflineBanner } from './components/OfflineBanner';
import { PlayerStage } from './components/PlayerStage';
import { PWAInstallButton } from './components/PWAInstallButton';
import { StorageManager } from './components/StorageManager';
import { TopBar, type AppSection } from './components/TopBar';
import { useLockScreenPlayer } from './hooks/useLockScreenPlayer';
import { CLIENT_POPULAR_CATALOG } from './services/clientMediaCatalog';
import {
  clearAllCachedMedia,
  deleteCachedMedia,
  deleteCustomItem,
  downloadAndCacheItem,
  formatBytes,
  formatDuration,
  getAllCachedRecords,
  getAllCustomItems,
  getStorageEstimate,
  saveCachedMedia,
  saveCustomItem,
} from './services/vaultStorage';
import type { CachedMediaRecord, MediaItem, StorageQuotaInfo } from './types/media';

const CATEGORIES = [
  'All',
  'Cached Offline',
  'Music & Focus',
  'Science & Space',
  'Tech & Talks',
  'Ambient & Nature',
  'Craft & Studio',
  'Imported',
] as const;

export default function App() {
  const [section, setSection] = useState<AppSection>('discover');
  const [popularItems, setPopularItems] = useState<MediaItem[]>([]);
  const [customItems, setCustomItems] = useState<MediaItem[]>([]);
  const [cachedRecords, setCachedRecords] = useState<CachedMediaRecord[]>([]);
  const [storageInfo, setStorageInfo] = useState<StorageQuotaInfo>({
    usageBytes: 0,
    quotaBytes: 1024 * 1024 * 1024,
    vaultBytes: 0,
    cachedCount: 0,
  });
  const [cacheProgressMap, setCacheProgressMap] = useState<Record<string, number>>({});
  const [isBatchCaching, setIsBatchCaching] = useState(false);
  const [isInitialLoading, setIsInitialLoading] = useState(true);
  const [searchQuery, setSearchQuery] = useState('');
  const [selectedCategory, setSelectedCategory] = useState<string>('All');
  const [addModalOpen, setAddModalOpen] = useState(false);
  const [lockOverlayOpen, setLockOverlayOpen] = useState(false);

  const openPocketLock = useCallback(() => setLockOverlayOpen(true), []);
  const closePocketLock = useCallback(() => setLockOverlayOpen(false), []);

  const autoSeededRef = useRef(false);

  const refreshVaultState = useCallback(async () => {
    const [records, customs, estimate] = await Promise.all([
      getAllCachedRecords(),
      getAllCustomItems(),
      getStorageEstimate(),
    ]);
    setCachedRecords(records);
    setCustomItems(customs);
    setStorageInfo(estimate);
    return { records, customs };
  }, []);

  const cachedMap = useMemo(() => {
    const map = new Map<string, CachedMediaRecord>();
    for (const rec of cachedRecords) {
      map.set(rec.id, rec);
    }
    return map;
  }, [cachedRecords]);

  const allItems = useMemo(() => {
    const byId = new Map<string, MediaItem>();
    for (const item of customItems) {
      byId.set(item.id, item);
    }
    for (const item of popularItems) {
      if (!byId.has(item.id)) {
        byId.set(item.id, item);
      }
    }
    // If offline and /api/catalog failed, reconstruct items from cachedRecords
    for (const rec of cachedRecords) {
      if (!byId.has(rec.id)) {
        byId.set(rec.id, rec.item);
      }
    }
    return Array.from(byId.values());
  }, [customItems, popularItems, cachedRecords]);

  const {
    audioRef,
    videoRef,
    state: playerState,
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
    mediaHandlers,
  } = useLockScreenPlayer(allItems, () => {
    void refreshVaultState();
  });

  const handleCacheItem = useCallback(
    async (item: MediaItem) => {
      if (!item.mediaUrl || item.mediaUrl.startsWith('local://')) return;
      setCacheProgressMap((prev) => ({ ...prev, [item.id]: 1 }));
      try {
        await downloadAndCacheItem(item, (pct) => {
          setCacheProgressMap((prev) => ({ ...prev, [item.id]: pct }));
        });
        await refreshVaultState();
      } finally {
        setCacheProgressMap((prev) => {
          const copy = { ...prev };
          delete copy[item.id];
          return copy;
        });
      }
    },
    [refreshVaultState]
  );

  // Initial load: hydrate standalone popular catalog + IndexedDB + auto-pre-cache top 2 items on first visit
  useEffect(() => {
    let cancelled = false;

    async function bootstrap() {
      try {
        const { records } = await refreshVaultState();
        const loadedCatalog = CLIENT_POPULAR_CATALOG;

        if (!cancelled) {
          setPopularItems(loadedCatalog);
        }

        if (!cancelled && loadedCatalog.length > 0) {
          void playItem(loadedCatalog[0], false);
        }

        // First-visit smart pre-caching of top 2 popular items directly in IndexedDB
        if (!cancelled && !autoSeededRef.current && records.length === 0 && loadedCatalog.length > 0) {
          autoSeededRef.current = true;
          const topPopular = loadedCatalog.slice(0, 2);
          for (const track of topPopular) {
            if (cancelled) break;
            await handleCacheItem(track);
          }
        }
      } finally {
        if (!cancelled) {
          setIsInitialLoading(false);
        }
      }
    }

    void bootstrap();
    return () => {
      cancelled = true;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const uncachedPopularItems = useMemo(
    () => popularItems.filter((item) => item.mediaUrl && !cachedMap.has(item.id)),
    [popularItems, cachedMap]
  );

  const handleCacheAllPopular = useCallback(async () => {
    if (isBatchCaching || uncachedPopularItems.length === 0) return;
    setIsBatchCaching(true);
    try {
      for (const item of uncachedPopularItems) {
        await handleCacheItem(item);
      }
    } finally {
      setIsBatchCaching(false);
    }
  }, [handleCacheItem, isBatchCaching, uncachedPopularItems]);

  const handleRemoveCache = useCallback(
    async (item: MediaItem) => {
      await deleteCachedMedia(item.id, item.mediaUrl);
      if (item.sourceType === 'local-file' || item.sourceType === 'youtube-embed') {
        await deleteCustomItem(item.id);
      }
      await refreshVaultState();
    },
    [refreshVaultState]
  );

  const handleClearAllCache = useCallback(async () => {
    await clearAllCachedMedia();
    await refreshVaultState();
  }, [refreshVaultState]);

  const handleAttachLocalMedia = useCallback(
    async (item: MediaItem, file: File) => {
      const isVideo = file.type.startsWith('video/');
      const updated: MediaItem = {
        ...item,
        sourceType: 'local-file',
        isVideoFile: isVideo,
        mediaUrl: `local://${item.id}`,
        sizeBytes: file.size,
        mimeType: file.type || 'audio/mpeg',
        viewsLabel: 'YouTube + Local Cache',
      };
      await saveCustomItem(updated);
      let thumbBlob: Blob | null = null;
      if (item.thumbnailUrl) {
        try {
          const r = await fetch(item.thumbnailUrl);
          if (r.ok) thumbBlob = await r.blob();
        } catch {
          thumbBlob = null;
        }
      }
      await saveCachedMedia(updated, file, thumbBlob);
      await refreshVaultState();
      await playItem(updated, true);
    },
    [playItem, refreshVaultState]
  );

  const filteredItems = useMemo(() => {
    return allItems.filter((item) => {
      if (section === 'vault' && !cachedMap.has(item.id)) {
        return false;
      }
      if (selectedCategory === 'Cached Offline' && !cachedMap.has(item.id)) {
        return false;
      }
      if (
        selectedCategory !== 'All' &&
        selectedCategory !== 'Cached Offline' &&
        item.category !== selectedCategory
      ) {
        return false;
      }
      if (searchQuery.trim()) {
        const q = searchQuery.trim().toLowerCase();
        return (
          item.title.toLowerCase().includes(q) ||
          item.channel.toLowerCase().includes(q) ||
          item.category.toLowerCase().includes(q)
        );
      }
      return true;
    });
  }, [allItems, cachedMap, searchQuery, section, selectedCategory]);

  return (
    <div className="min-h-screen bg-[#0B0C0E] pb-20 text-[#F4F4F5] md:pb-12">
      {/* Persistent audio engine keeps lock-screen playback alive across all views */}
      <audio
        ref={audioRef}
        preload="auto"
        className="hidden"
        onLoadedData={mediaHandlers.onLoadedData}
        onTimeUpdate={mediaHandlers.onTimeUpdate}
        onPlay={mediaHandlers.onPlay}
        onPause={mediaHandlers.onPause}
        onEnded={mediaHandlers.onEnded}
      />

      <TopBar
        activeSection={section}
        onSelectSection={setSection}
        onOpenAddModal={() => setAddModalOpen(true)}
      />

      <OfflineBanner />

      <main className="mx-auto max-w-7xl px-4 pt-6 sm:px-6 lg:pt-8">
        {/* Compact inline Now Playing banner when user navigates away from Discover */}
        {section !== 'discover' && section !== 'lock-player' && playerState.activeItem && (
          <div className="mb-6 flex flex-wrap items-center justify-between gap-4 rounded-xl border border-white/[0.08] bg-[#131518] px-4 py-3">
            <div className="flex min-w-0 items-center gap-3">
              <button
                type="button"
                onClick={togglePlayPause}
                className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-[#E52D27] text-white hover:bg-[#cc241f]"
                aria-label={playerState.isPlaying ? 'Pause' : 'Play'}
              >
                {playerState.isPlaying ? (
                  <Pause className="h-4 w-4" />
                ) : (
                  <Play className="h-4 w-4 translate-x-0.5" />
                )}
              </button>
              <div className="min-w-0">
                <p className="truncate text-sm font-semibold text-[#F4F4F5]">
                  {playerState.activeItem.title}
                </p>
                <p className="text-xs text-[#9CA3AF] font-mono tabular-nums">
                  {playerState.activeItem.channel} · {formatDuration(playerState.currentTime)} /{' '}
                  {formatDuration(playerState.duration || playerState.activeItem.durationSec)}
                </p>
              </div>
            </div>
            <button
              type="button"
              onClick={() => setSection('lock-player')}
              className="inline-flex min-h-[38px] items-center gap-1.5 rounded-lg border border-white/10 bg-[#1C1F24] px-3 py-1.5 text-xs font-medium text-[#F4F4F5] hover:bg-[#262A31]"
            >
              <Lock className="h-3.5 w-3.5 text-[#E52D27]" aria-hidden="true" />
              <span>Lock Controls</span>
            </button>
          </div>
        )}

        {section === 'discover' && (
          <div className="space-y-10">
            {/* Hero Workspace Split: PlayerStage + Pre-Cache Popular Queue */}
            <div className="grid grid-cols-1 gap-8 lg:grid-cols-12 lg:items-start">
              <div className="lg:col-span-7">
                <PlayerStage
                  playerState={playerState}
                  videoRef={videoRef}
                  isCached={
                    playerState.activeItem ? cachedMap.has(playerState.activeItem.id) : false
                  }
                  cacheProgress={
                    playerState.activeItem
                      ? cacheProgressMap[playerState.activeItem.id]
                      : undefined
                  }
                  isPocketLocked={lockOverlayOpen && section === 'discover'}
                  onOpenPocketLock={openPocketLock}
                  onClosePocketLock={closePocketLock}
                  onTogglePlay={togglePlayPause}
                  onSeek={seekTo}
                  onSeekBy={seekBy}
                  onNext={playNext}
                  onPrevious={playPrevious}
                  onChangeRate={setPlaybackRate}
                  onToggleLoop={setLoopTrack}
                  onToggleLockMode={setLockPlaybackEnabled}
                  onToggleAudioOnly={toggleAudioOnlyBatterySaver}
                  onToggleWakeLock={setKeepScreenAwake}
                  onSetSleepTimer={setSleepTimer}
                  onCacheItem={handleCacheItem}
                  onAttachLocalMedia={handleAttachLocalMedia}
                  mediaHandlers={mediaHandlers}
                />
              </div>

              <aside className="flex flex-col rounded-2xl border border-white/[0.08] bg-[#131518] p-5 lg:col-span-5">
                <div className="flex items-start justify-between gap-4">
                  <div>
                    <h2 className="font-display text-lg font-semibold text-[#F4F4F5]">
                      Popular Local Cache Queue
                    </h2>
                    <p className="mt-1 text-xs text-[#9CA3AF]">
                      Pre-cached videos open in under 5 ms and continue playing when your device is locked.
                    </p>
                  </div>
                  <PWAInstallButton />
                </div>

                <div className="mt-4 grid grid-cols-3 divide-x divide-white/[0.08] rounded-xl border border-white/[0.08] bg-[#0B0C0E] py-3 text-center">
                  <div className="px-2">
                    <p className="text-[11px] text-[#9CA3AF]">Cached</p>
                    <p className="mt-0.5 font-mono text-base font-semibold tabular-nums text-[#F4F4F5]">
                      {storageInfo.cachedCount}
                    </p>
                  </div>
                  <div className="px-2">
                    <p className="text-[11px] text-[#9CA3AF]">Vault Size</p>
                    <p className="mt-0.5 font-mono text-base font-semibold tabular-nums text-[#F4F4F5]">
                      {formatBytes(storageInfo.vaultBytes)}
                    </p>
                  </div>
                  <div className="px-2">
                    <p className="text-[11px] text-[#9CA3AF]">Lock Mode</p>
                    <p className="mt-0.5 text-sm font-semibold text-emerald-400">
                      {playerState.lockPlaybackEnabled ? 'Active' : 'Paused'}
                    </p>
                  </div>
                </div>

                <div className="mt-4 divide-y divide-white/[0.06]">
                  {isInitialLoading && popularItems.length === 0 ? (
                    Array.from({ length: 4 }).map((_, idx) => (
                      <div key={idx} className="flex items-center gap-3 py-3">
                        <div className="h-12 w-20 rounded-lg bg-white/5" />
                        <div className="flex-1 space-y-2">
                          <div className="h-3.5 w-3/4 rounded bg-white/5" />
                          <div className="h-3 w-1/2 rounded bg-white/5" />
                        </div>
                      </div>
                    ))
                  ) : (
                    popularItems.slice(0, 5).map((item, idx) => {
                      const cached = cachedMap.get(item.id);
                      const isActive = playerState.activeItem?.id === item.id;
                      const pct = cacheProgressMap[item.id];
                      return (
                        <div
                          key={item.id}
                          className="flex items-center justify-between gap-3 py-3 first:pt-1 last:pb-1"
                        >
                          <button
                            type="button"
                            onClick={() => void playItem(item, true)}
                            className="flex min-w-0 flex-1 items-center gap-3 text-left group"
                          >
                            <span className="w-4 shrink-0 font-mono text-xs tabular-nums text-[#6B7280]">
                              {idx + 1}
                            </span>
                            <img
                              src={item.thumbnailUrl}
                              alt={item.title}
                              referrerPolicy="no-referrer"
                              className="h-11 w-20 shrink-0 rounded-lg object-cover bg-[#0B0C0E]"
                            />
                            <div className="min-w-0 flex-1">
                              <p
                                className={`truncate text-sm font-medium ${
                                  isActive ? 'text-[#E52D27]' : 'text-[#F4F4F5] group-hover:text-white'
                                }`}
                              >
                                {item.title}
                              </p>
                              <p className="mt-0.5 truncate text-xs text-[#9CA3AF]">
                                {item.channel} ·{' '}
                                <span className="font-mono tabular-nums">
                                  {formatDuration(item.durationSec)}
                                </span>
                                {cached ? ' · Cached' : ''}
                              </p>
                            </div>
                          </button>

                          {cached ? (
                            <span
                              className="inline-flex shrink-0 items-center gap-1 text-xs font-medium text-emerald-400"
                              title="Cached locally"
                            >
                              <Zap className="h-3.5 w-3.5" aria-hidden="true" />
                              <span className="font-mono tabular-nums">
                                {cached.cachedLoadMs ? `${cached.cachedLoadMs}ms` : 'Local'}
                              </span>
                            </span>
                          ) : (
                            <button
                              type="button"
                              disabled={typeof pct === 'number'}
                              onClick={() => void handleCacheItem(item)}
                              className="inline-flex min-h-[36px] shrink-0 items-center gap-1 rounded-lg bg-[#1C1F24] px-2.5 py-1.5 text-xs font-medium text-[#F4F4F5] hover:bg-[#262A31] disabled:opacity-60"
                            >
                              <Download className="h-3.5 w-3.5 text-[#E52D27]" aria-hidden="true" />
                              <span>{typeof pct === 'number' ? `${pct}%` : 'Cache'}</span>
                            </button>
                          )}
                        </div>
                      );
                    })
                  )}
                </div>

                <div className="mt-5 flex flex-wrap items-center gap-3 border-t border-white/[0.08] pt-4">
                  {uncachedPopularItems.length > 0 ? (
                    <button
                      type="button"
                      disabled={isBatchCaching}
                      onClick={() => void handleCacheAllPopular()}
                      className="inline-flex min-h-[44px] flex-1 items-center justify-center gap-2 rounded-lg bg-[#E52D27] px-4 py-2 text-xs font-semibold text-white transition-colors hover:bg-[#cc241f] disabled:opacity-60 whitespace-nowrap"
                    >
                      <Download className="h-4 w-4" aria-hidden="true" />
                      <span>
                        {isBatchCaching
                          ? 'Caching Popular Videos...'
                          : `Pre-Cache All Popular (${uncachedPopularItems.length})`}
                      </span>
                    </button>
                  ) : (
                    <button
                      type="button"
                      onClick={() => setSection('storage')}
                      className="inline-flex min-h-[44px] flex-1 items-center justify-center gap-2 rounded-lg border border-white/10 bg-[#1C1F24] px-4 py-2 text-xs font-medium text-[#F4F4F5] hover:bg-[#262A31] whitespace-nowrap"
                    >
                      <HardDrive className="h-4 w-4 text-emerald-400" aria-hidden="true" />
                      <span>All Popular Videos Cached Offline</span>
                    </button>
                  )}
                </div>
              </aside>
            </div>

            {/* Catalog Filter Bar + Grid */}
            <section className="space-y-5">
              <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
                <h2 className="font-display text-2xl font-bold text-[#F4F4F5]">
                  Popular &amp; Saved Library
                </h2>

                <div className="relative w-full sm:w-72">
                  <Search
                    className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-[#6B7280]"
                    aria-hidden="true"
                  />
                  <input
                    type="search"
                    value={searchQuery}
                    onChange={(e) => setSearchQuery(e.target.value)}
                    placeholder="Search title or channel..."
                    className="min-h-[42px] w-full rounded-lg border border-white/10 bg-[#131518] pl-9 pr-3 text-sm text-[#F4F4F5] placeholder-[#6B7280] focus:border-[#E52D27] focus:outline-none"
                  />
                </div>
              </div>

              <div className="flex items-center gap-1.5 overflow-x-auto pb-1">
                {CATEGORIES.map((cat) => {
                  const active = selectedCategory === cat;
                  return (
                    <button
                      key={cat}
                      type="button"
                      onClick={() => setSelectedCategory(cat)}
                      className={`min-h-[38px] rounded-lg px-3.5 py-1.5 text-xs font-medium transition-colors whitespace-nowrap shrink-0 ${
                        active
                          ? 'bg-[#F4F4F5] text-[#0B0C0E]'
                          : 'bg-[#131518] text-[#9CA3AF] hover:bg-[#1C1F24] hover:text-[#F4F4F5]'
                      }`}
                    >
                      {cat}
                    </button>
                  );
                })}
              </div>

              {filteredItems.length === 0 ? (
                <div className="rounded-2xl border border-white/[0.08] bg-[#131518] p-10 text-center">
                  <p className="font-display text-lg font-semibold text-[#F4F4F5]">
                    No matching videos found
                  </p>
                  <p className="mt-1 text-sm text-[#9CA3AF]">
                    Try another filter or import a YouTube link or local video file.
                  </p>
                </div>
              ) : (
                <div className="grid grid-cols-1 gap-6 sm:grid-cols-2 lg:grid-cols-3">
                  {filteredItems.map((item) => {
                    const cached = cachedMap.get(item.id);
                    return (
                      <MediaCard
                        key={item.id}
                        item={item}
                        isActive={playerState.activeItem?.id === item.id}
                        isPlaying={playerState.isPlaying}
                        isCached={Boolean(cached)}
                        cachedLoadMs={cached?.cachedLoadMs ?? null}
                        cacheProgress={cacheProgressMap[item.id]}
                        onPlay={(target) => void playItem(target, true)}
                        onCache={(target) => void handleCacheItem(target)}
                        onRemoveCache={(target) => void handleRemoveCache(target)}
                      />
                    );
                  })}
                </div>
              )}
            </section>
          </div>
        )}

        {section === 'vault' && (
          <section className="space-y-6">
            <div className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
              <div>
                <h1 className="font-display text-2xl font-bold text-[#F4F4F5]">
                  Local Offline Vault
                </h1>
                <p className="mt-1 text-sm text-[#9CA3AF]">
                  Videos cached directly on your device for 0 ms startup and uninterrupted lock-screen playback.
                </p>
              </div>
              <div className="flex items-center gap-3">
                <PWAInstallButton />
                {uncachedPopularItems.length > 0 && (
                  <button
                    type="button"
                    disabled={isBatchCaching}
                    onClick={() => void handleCacheAllPopular()}
                    className="inline-flex min-h-[44px] items-center gap-2 rounded-lg bg-[#E52D27] px-4 py-2 text-xs font-semibold text-white hover:bg-[#cc241f] disabled:opacity-60 whitespace-nowrap"
                  >
                    <Download className="h-4 w-4" aria-hidden="true" />
                    <span>
                      {isBatchCaching
                        ? 'Caching...'
                        : `Cache Popular (${uncachedPopularItems.length})`}
                    </span>
                  </button>
                )}
              </div>
            </div>

            {cachedRecords.length === 0 ? (
              <div className="rounded-2xl border border-white/[0.08] bg-[#131518] p-12 text-center">
                <p className="font-display text-xl font-semibold text-[#F4F4F5]">
                  No videos cached locally yet
                </p>
                <p className="mx-auto mt-2 max-w-md text-sm text-[#9CA3AF]">
                  Cache the popular catalog or import your own video/audio files to play without buffering or network access.
                </p>
                <button
                  type="button"
                  onClick={() => void handleCacheAllPopular()}
                  className="mt-5 inline-flex min-h-[44px] items-center gap-2 rounded-lg bg-[#E52D27] px-5 py-2.5 text-xs font-semibold text-white hover:bg-[#cc241f]"
                >
                  <Download className="h-4 w-4" aria-hidden="true" />
                  <span>Cache Popular Videos Now</span>
                </button>
              </div>
            ) : (
              <div className="grid grid-cols-1 gap-6 sm:grid-cols-2 lg:grid-cols-3">
                {cachedRecords.map((rec) => (
                  <MediaCard
                    key={rec.id}
                    item={rec.item}
                    isActive={playerState.activeItem?.id === rec.id}
                    isPlaying={playerState.isPlaying}
                    isCached={true}
                    cachedLoadMs={rec.cachedLoadMs}
                    cacheProgress={cacheProgressMap[rec.id]}
                    onPlay={(target) => {
                      void playItem(target, true);
                      setSection('discover');
                    }}
                    onCache={(target) => void handleCacheItem(target)}
                    onRemoveCache={(target) => void handleRemoveCache(target)}
                  />
                ))}
              </div>
            )}
          </section>
        )}

        {section === 'lock-player' && (
          <LockScreenPreview
            playerState={playerState}
            isFullOverlay={lockOverlayOpen && section === 'lock-player'}
            onOpenFullOverlay={() => {
              if (
                playerState.activeItem?.sourceType === 'youtube-embed' &&
                !playerState.activeItem.mediaUrl
              ) {
                setSection('discover');
              }
              setLockOverlayOpen(true);
            }}
            onCloseFullOverlay={() => setLockOverlayOpen(false)}
            onTogglePlay={togglePlayPause}
            onSeek={seekTo}
            onSeekBy={seekBy}
            onNext={playNext}
            onPrevious={playPrevious}
            onToggleLockMode={setLockPlaybackEnabled}
          />
        )}

        {section === 'storage' && (
          <StorageManager
            storageInfo={storageInfo}
            cachedRecords={cachedRecords}
            uncachedPopularCount={uncachedPopularItems.length}
            isBatchCaching={isBatchCaching}
            onCacheAllPopular={() => void handleCacheAllPopular()}
            onClearAll={() => void handleClearAllCache()}
            onPlayItem={(target) => {
              void playItem(target, true);
              setSection('discover');
            }}
            onDeleteRecord={(rec) => void handleRemoveCache(rec.item)}
          />
        )}
      </main>

      <MobileBottomNav activeSection={section} onSelectSection={setSection} />

      <AddVideoModal
        isOpen={addModalOpen}
        onClose={() => setAddModalOpen(false)}
        onAdded={(item, cachedImmediately) => {
          void refreshVaultState().then(() => {
            void playItem(item, cachedImmediately);
            setSection('discover');
          });
        }}
      />
    </div>
  );
}
