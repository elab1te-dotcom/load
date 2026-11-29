export type MediaCategory =
  | 'Music & Focus'
  | 'Science & Space'
  | 'Tech & Talks'
  | 'Ambient & Nature'
  | 'Craft & Studio'
  | 'Imported';

export interface MediaChapter {
  label: string;
  timeSec: number;
}

export interface MediaItem {
  id: string;
  youtubeId?: string;
  title: string;
  channel: string;
  category: MediaCategory;
  durationSec: number;
  viewsLabel: string;
  rank?: number;
  thumbnailUrl: string;
  description: string;
  chapters: MediaChapter[];
  mediaUrl?: string;
  sizeBytes: number;
  mimeType: string;
  sourceType: 'popular' | 'youtube-embed' | 'local-file';
  isVideoFile?: boolean;
}

export interface CachedMediaRecord {
  id: string;
  item: MediaItem;
  mediaBlob: Blob;
  thumbnailBlob: Blob | null;
  sizeBytes: number;
  cachedAt: number;
  lastPlayedAt: number | null;
  cachedLoadMs: number | null;
}

export interface StorageQuotaInfo {
  usageBytes: number;
  quotaBytes: number;
  vaultBytes: number;
  cachedCount: number;
}
