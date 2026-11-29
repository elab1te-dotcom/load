import React from 'react';
import { Download, Play, Trash2 } from 'lucide-react';
import { formatBytes, formatDuration } from '../services/vaultStorage';
import type { CachedMediaRecord, MediaItem, StorageQuotaInfo } from '../types/media';

interface StorageManagerProps {
  storageInfo: StorageQuotaInfo;
  cachedRecords: CachedMediaRecord[];
  uncachedPopularCount: number;
  isBatchCaching: boolean;
  onCacheAllPopular: () => void;
  onClearAll: () => void;
  onPlayItem: (item: MediaItem) => void;
  onDeleteRecord: (record: CachedMediaRecord) => void;
}

export const StorageManager: React.FC<StorageManagerProps> = ({
  storageInfo,
  cachedRecords,
  uncachedPopularCount,
  isBatchCaching,
  onCacheAllPopular,
  onClearAll,
  onPlayItem,
  onDeleteRecord,
}) => {
  const latencySamples = cachedRecords
    .map((r) => r.cachedLoadMs)
    .filter((v): v is number => typeof v === 'number');
  const avgLoadMs =
    latencySamples.length > 0
      ? Math.round(latencySamples.reduce((a, b) => a + b, 0) / latencySamples.length)
      : null;

  const usagePct =
    storageInfo.quotaBytes > 0
      ? Math.min(100, ((storageInfo.vaultBytes / storageInfo.quotaBytes) * 100))
      : 0;

  return (
    <div className="space-y-8">
      <div className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <h2 className="font-display text-2xl font-bold text-[#F4F4F5]">
            Local Cache Storage
          </h2>
          <p className="mt-1 text-sm text-[#9CA3AF]">
            Binary media blobs and artwork stored directly inside browser IndexedDB and Cache Storage for instant offline startup.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-3 shrink-0">
          {uncachedPopularCount > 0 && (
            <button
              type="button"
              disabled={isBatchCaching}
              onClick={onCacheAllPopular}
              className="inline-flex min-h-[44px] items-center gap-2 rounded-lg bg-[#E52D27] px-4 py-2 text-xs font-semibold text-white transition-colors hover:bg-[#cc241f] disabled:opacity-60 whitespace-nowrap"
            >
              <Download className="h-4 w-4" aria-hidden="true" />
              <span>
                {isBatchCaching
                  ? 'Caching Popular...'
                  : `Cache All Popular (${uncachedPopularCount})`}
              </span>
            </button>
          )}
          {cachedRecords.length > 0 && (
            <button
              type="button"
              onClick={onClearAll}
              className="inline-flex min-h-[44px] items-center gap-2 rounded-lg border border-white/10 bg-[#1C1F24] px-4 py-2 text-xs font-medium text-[#D1D5DB] transition-colors hover:bg-[#262A31] hover:text-white whitespace-nowrap"
            >
              <Trash2 className="h-4 w-4" aria-hidden="true" />
              <span>Clear Cache</span>
            </button>
          )}
        </div>
      </div>

      <div className="grid grid-cols-2 divide-y divide-white/[0.08] overflow-hidden rounded-2xl border border-white/[0.08] bg-[#131518] sm:grid-cols-4 sm:divide-x sm:divide-y-0">
        <div className="p-5">
          <p className="text-xs text-[#9CA3AF]">Local Vault Size</p>
          <p className="mt-1.5 font-mono text-2xl font-semibold tabular-nums text-[#F4F4F5]">
            {formatBytes(storageInfo.vaultBytes)}
          </p>
        </div>
        <div className="p-5">
          <p className="text-xs text-[#9CA3AF]">Cached Videos</p>
          <p className="mt-1.5 font-mono text-2xl font-semibold tabular-nums text-[#F4F4F5]">
            {storageInfo.cachedCount}
          </p>
        </div>
        <div className="p-5">
          <p className="text-xs text-[#9CA3AF]">Available Quota</p>
          <p className="mt-1.5 font-mono text-2xl font-semibold tabular-nums text-[#F4F4F5]">
            {formatBytes(storageInfo.quotaBytes)}
          </p>
        </div>
        <div className="p-5">
          <p className="text-xs text-[#9CA3AF]">Avg Local Load</p>
          <p className="mt-1.5 font-mono text-2xl font-semibold tabular-nums text-emerald-400">
            {avgLoadMs !== null ? `${avgLoadMs} ms` : 'Ready'}
          </p>
        </div>
      </div>

      <div className="rounded-xl border border-white/[0.08] bg-[#131518] p-4">
        <div className="flex items-center justify-between text-xs text-[#9CA3AF]">
          <span>IndexedDB Quota Utilization</span>
          <span className="font-mono tabular-nums text-[#D1D5DB]">
            {usagePct < 0.01 && storageInfo.vaultBytes > 0 ? '< 0.01%' : `${usagePct.toFixed(2)}%`}
          </span>
        </div>
        <div className="mt-2 h-2 w-full overflow-hidden rounded-full bg-white/10">
          <div
            className="h-full rounded-full bg-[#E52D27] transition-all duration-300"
            style={{ width: `${Math.max(storageInfo.vaultBytes > 0 ? 1.5 : 0, usagePct)}%` }}
          />
        </div>
      </div>

      {cachedRecords.length === 0 ? (
        <div className="rounded-2xl border border-white/[0.08] bg-[#131518] p-10 text-center">
          <p className="font-display text-lg font-semibold text-[#F4F4F5]">
            Your local vault is empty
          </p>
          <p className="mx-auto mt-1.5 max-w-md text-sm text-[#9CA3AF]">
            Pre-cache popular videos to load them in milliseconds with zero network buffering, even offline or with your device locked.
          </p>
          <button
            type="button"
            onClick={onCacheAllPopular}
            className="mt-5 inline-flex min-h-[44px] items-center gap-2 rounded-lg bg-[#E52D27] px-5 py-2.5 text-xs font-semibold text-white hover:bg-[#cc241f]"
          >
            <Download className="h-4 w-4" aria-hidden="true" />
            <span>Pre-Cache Popular Catalog</span>
          </button>
        </div>
      ) : (
        <div className="overflow-x-auto rounded-2xl border border-white/[0.08] bg-[#131518]">
          <table className="w-full min-w-[640px] border-collapse text-left text-sm">
            <thead>
              <tr className="border-b border-white/[0.08] text-xs font-medium text-[#9CA3AF]">
                <th className="px-5 py-3.5">Video</th>
                <th className="px-4 py-3.5">Channel</th>
                <th className="px-4 py-3.5 text-right">Duration</th>
                <th className="px-4 py-3.5 text-right">Cached Size</th>
                <th className="px-4 py-3.5 text-right">Load Time</th>
                <th className="px-5 py-3.5 text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-white/[0.06]">
              {cachedRecords.map((rec) => (
                <tr key={rec.id} className="transition-colors hover:bg-white/[0.02]">
                  <td className="px-5 py-3.5 font-medium text-[#F4F4F5]">
                    <span className="line-clamp-1">{rec.item.title}</span>
                  </td>
                  <td className="px-4 py-3.5 text-xs text-[#9CA3AF] whitespace-nowrap">
                    {rec.item.channel}
                  </td>
                  <td className="px-4 py-3.5 text-right font-mono text-xs tabular-nums text-[#D1D5DB]">
                    {formatDuration(rec.item.durationSec)}
                  </td>
                  <td className="px-4 py-3.5 text-right font-mono text-xs tabular-nums text-[#D1D5DB]">
                    {formatBytes(rec.sizeBytes)}
                  </td>
                  <td className="px-4 py-3.5 text-right font-mono text-xs tabular-nums text-emerald-400">
                    {rec.cachedLoadMs !== null ? `${rec.cachedLoadMs} ms` : 'Ready'}
                  </td>
                  <td className="px-5 py-3.5 text-right">
                    <div className="inline-flex items-center justify-end gap-1">
                      <button
                        type="button"
                        onClick={() => onPlayItem(rec.item)}
                        className="inline-flex h-9 items-center gap-1.5 rounded-lg px-2.5 text-xs font-medium text-[#F4F4F5] hover:bg-white/10"
                      >
                        <Play className="h-3.5 w-3.5 text-[#E52D27]" aria-hidden="true" />
                        <span>Play</span>
                      </button>
                      <button
                        type="button"
                        onClick={() => onDeleteRecord(rec)}
                        className="flex h-9 w-9 items-center justify-center rounded-lg text-[#9CA3AF] hover:bg-white/10 hover:text-white"
                        aria-label={`Evict ${rec.item.title}`}
                      >
                        <Trash2 className="h-4 w-4" />
                      </button>
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
};
