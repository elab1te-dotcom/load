import type { CachedMediaRecord, MediaItem, StorageQuotaInfo } from '../types/media';
import { generateTrackWavBlob, getClientTrackSpecById } from './clientMediaCatalog';

const DB_NAME = 'TubeCacheVaultDB';
const DB_VERSION = 1;
const STORE_CACHED = 'cachedMedia';
const STORE_CUSTOM = 'customItems';
const CACHE_API_NAME = 'tubecache-media-v1';

function openVaultDB(): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    const req = indexedDB.open(DB_NAME, DB_VERSION);
    req.onupgradeneeded = () => {
      const db = req.result;
      if (!db.objectStoreNames.contains(STORE_CACHED)) {
        db.createObjectStore(STORE_CACHED, { keyPath: 'id' });
      }
      if (!db.objectStoreNames.contains(STORE_CUSTOM)) {
        db.createObjectStore(STORE_CUSTOM, { keyPath: 'id' });
      }
    };
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => reject(req.error ?? new Error('Failed to open IndexedDB'));
  });
}

export async function getAllCachedRecords(): Promise<CachedMediaRecord[]> {
  const db = await openVaultDB();
  return new Promise((resolve, reject) => {
    const tx = db.transaction(STORE_CACHED, 'readonly');
    const store = tx.objectStore(STORE_CACHED);
    const req = store.getAll();
    req.onsuccess = () => resolve((req.result as CachedMediaRecord[]) || []);
    req.onerror = () => reject(req.error);
  });
}

export async function getCachedRecord(id: string): Promise<CachedMediaRecord | undefined> {
  const db = await openVaultDB();
  return new Promise((resolve, reject) => {
    const tx = db.transaction(STORE_CACHED, 'readonly');
    const store = tx.objectStore(STORE_CACHED);
    const req = store.get(id);
    req.onsuccess = () => resolve(req.result as CachedMediaRecord | undefined);
    req.onerror = () => reject(req.error);
  });
}

export async function saveCachedMedia(
  item: MediaItem,
  mediaBlob: Blob,
  thumbnailBlob: Blob | null
): Promise<CachedMediaRecord> {
  const record: CachedMediaRecord = {
    id: item.id,
    item: {
      ...item,
      sizeBytes: mediaBlob.size,
      mimeType: mediaBlob.type || item.mimeType,
    },
    mediaBlob,
    thumbnailBlob,
    sizeBytes: mediaBlob.size + (thumbnailBlob?.size ?? 0),
    cachedAt: Date.now(),
    lastPlayedAt: null,
    cachedLoadMs: null,
  };

  const db = await openVaultDB();
  await new Promise<void>((resolve, reject) => {
    const tx = db.transaction(STORE_CACHED, 'readwrite');
    tx.objectStore(STORE_CACHED).put(record);
    tx.oncomplete = () => resolve();
    tx.onerror = () => reject(tx.error);
  });

  // Mirror binary into Cache Storage for service worker / offline resilience
  if ('caches' in window && item.mediaUrl && item.mediaUrl.startsWith('/')) {
    try {
      const cache = await caches.open(CACHE_API_NAME);
      await cache.put(
        item.mediaUrl,
        new Response(mediaBlob, {
          headers: {
            'Content-Type': mediaBlob.type || item.mimeType || 'audio/wav',
            'Content-Length': String(mediaBlob.size),
          },
        })
      );
    } catch {
      // Cache API mirror is optional if quota constrained
    }
  }

  return record;
}

export async function updateRecordPlaybackStats(
  id: string,
  cachedLoadMs: number
): Promise<void> {
  const existing = await getCachedRecord(id);
  if (!existing) return;
  const updated: CachedMediaRecord = {
    ...existing,
    lastPlayedAt: Date.now(),
    cachedLoadMs,
  };
  const db = await openVaultDB();
  await new Promise<void>((resolve, reject) => {
    const tx = db.transaction(STORE_CACHED, 'readwrite');
    tx.objectStore(STORE_CACHED).put(updated);
    tx.oncomplete = () => resolve();
    tx.onerror = () => reject(tx.error);
  });
}

export async function deleteCachedMedia(id: string, mediaUrl?: string): Promise<void> {
  const db = await openVaultDB();
  await new Promise<void>((resolve, reject) => {
    const tx = db.transaction(STORE_CACHED, 'readwrite');
    tx.objectStore(STORE_CACHED).delete(id);
    tx.oncomplete = () => resolve();
    tx.onerror = () => reject(tx.error);
  });

  if ('caches' in window && mediaUrl && mediaUrl.startsWith('/')) {
    try {
      const cache = await caches.open(CACHE_API_NAME);
      await cache.delete(mediaUrl);
    } catch {
      // ignore
    }
  }
}

export async function clearAllCachedMedia(): Promise<void> {
  const db = await openVaultDB();
  await new Promise<void>((resolve, reject) => {
    const tx = db.transaction(STORE_CACHED, 'readwrite');
    tx.objectStore(STORE_CACHED).clear();
    tx.oncomplete = () => resolve();
    tx.onerror = () => reject(tx.error);
  });
  if ('caches' in window) {
    try {
      await caches.delete(CACHE_API_NAME);
    } catch {
      // ignore
    }
  }
}

export async function saveCustomItem(item: MediaItem): Promise<void> {
  const db = await openVaultDB();
  await new Promise<void>((resolve, reject) => {
    const tx = db.transaction(STORE_CUSTOM, 'readwrite');
    tx.objectStore(STORE_CUSTOM).put(item);
    tx.oncomplete = () => resolve();
    tx.onerror = () => reject(tx.error);
  });
}

export async function getAllCustomItems(): Promise<MediaItem[]> {
  const db = await openVaultDB();
  return new Promise((resolve, reject) => {
    const tx = db.transaction(STORE_CUSTOM, 'readonly');
    const req = tx.objectStore(STORE_CUSTOM).getAll();
    req.onsuccess = () => resolve((req.result as MediaItem[]) || []);
    req.onerror = () => reject(req.error);
  });
}

export async function deleteCustomItem(id: string): Promise<void> {
  const db = await openVaultDB();
  await new Promise<void>((resolve, reject) => {
    const tx = db.transaction(STORE_CUSTOM, 'readwrite');
    tx.objectStore(STORE_CUSTOM).delete(id);
    tx.oncomplete = () => resolve();
    tx.onerror = () => reject(tx.error);
  });
}

export async function downloadAndCacheItem(
  item: MediaItem,
  onProgress?: (percent: number) => void
): Promise<CachedMediaRecord> {
  if (!item.mediaUrl) {
    throw new Error('This item does not have a downloadable local media stream yet.');
  }

  onProgress?.(10);

  let mediaBlob: Blob;

  if (item.mediaUrl.startsWith('synth://')) {
    const trackId = item.mediaUrl.slice('synth://'.length);
    const spec = getClientTrackSpecById(trackId) ?? getClientTrackSpecById(item.id);
    if (!spec) {
      throw new Error('Built-in track definition not found.');
    }
    onProgress?.(45);
    await new Promise((r) => setTimeout(r, 15));
    mediaBlob = generateTrackWavBlob(spec);
    onProgress?.(90);
  } else {
    const response = await fetch(item.mediaUrl);
    if (!response.ok) {
      throw new Error(`Failed to download media (${response.status})`);
    }

    const contentLength = Number(response.headers.get('Content-Length') || item.sizeBytes || 0);
    const contentType = response.headers.get('Content-Type') || item.mimeType || 'audio/wav';

    if (response.body && contentLength > 0) {
      const reader = response.body.getReader();
      const chunks: Uint8Array[] = [];
      let received = 0;

      while (true) {
        const { done, value } = await reader.read();
        if (done) break;
        if (value) {
          chunks.push(value);
          received += value.byteLength;
          const pct = Math.min(92, Math.round((received / contentLength) * 90) + 5);
          onProgress?.(pct);
        }
      }
      mediaBlob = new Blob(chunks as BlobPart[], { type: contentType });
    } else {
      mediaBlob = await response.blob();
      onProgress?.(90);
    }
  }

  let thumbnailBlob: Blob | null = null;
  if (item.thumbnailUrl) {
    try {
      const thumbRes = await fetch(item.thumbnailUrl);
      if (thumbRes.ok) {
        thumbnailBlob = await thumbRes.blob();
      }
    } catch {
      thumbnailBlob = null;
    }
  }

  onProgress?.(98);
  const record = await saveCachedMedia(item, mediaBlob, thumbnailBlob);
  onProgress?.(100);
  return record;
}

export async function getStorageEstimate(): Promise<StorageQuotaInfo> {
  const records = await getAllCachedRecords();
  const vaultBytes = records.reduce((sum, rec) => sum + rec.sizeBytes, 0);

  let usageBytes = vaultBytes;
  let quotaBytes = 1024 * 1024 * 1024; // fallback 1GB

  if (navigator.storage && typeof navigator.storage.estimate === 'function') {
    try {
      const est = await navigator.storage.estimate();
      if (typeof est.usage === 'number') usageBytes = est.usage;
      if (typeof est.quota === 'number' && est.quota > 0) quotaBytes = est.quota;
    } catch {
      // ignore
    }
  }

  return {
    usageBytes,
    quotaBytes,
    vaultBytes,
    cachedCount: records.length,
  };
}

export function formatBytes(bytes: number): string {
  if (bytes <= 0) return '0 B';
  const units = ['B', 'KB', 'MB', 'GB'];
  const idx = Math.min(units.length - 1, Math.floor(Math.log(bytes) / Math.log(1024)));
  const val = bytes / Math.pow(1024, idx);
  return `${val >= 10 || idx === 0 ? val.toFixed(0) : val.toFixed(1)} ${units[idx]}`;
}

export function formatDuration(seconds: number): string {
  if (!Number.isFinite(seconds) || seconds < 0) return '0:00';
  const mins = Math.floor(seconds / 60);
  const secs = Math.floor(seconds % 60);
  return `${mins}:${secs.toString().padStart(2, '0')}`;
}
