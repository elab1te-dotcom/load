import React, { useRef, useState } from 'react';
import { FileAudio, Link2, Loader2, Upload, X } from 'lucide-react';
import { formatBytes, saveCachedMedia, saveCustomItem } from '../services/vaultStorage';
import type { MediaItem } from '../types/media';

interface AddVideoModalProps {
  isOpen: boolean;
  onClose: () => void;
  onAdded: (item: MediaItem, cachedImmediately: boolean) => void;
}

type ModalTab = 'youtube' | 'local';

async function probeMediaFile(
  file: File
): Promise<{ durationSec: number; isVideo: boolean; thumbBlob: Blob | null }> {
  const isVideo = file.type.startsWith('video/');
  const url = URL.createObjectURL(file);

  try {
    if (isVideo) {
      const video = document.createElement('video');
      video.preload = 'metadata';
      video.muted = true;
      video.src = url;

      await new Promise<void>((resolve) => {
        const timeout = setTimeout(resolve, 2500);
        video.onloadeddata = () => {
          clearTimeout(timeout);
          resolve();
        };
        video.onerror = () => {
          clearTimeout(timeout);
          resolve();
        };
      });

      const durationSec = Number.isFinite(video.duration) && video.duration > 0 ? Math.round(video.duration) : 60;

      let thumbBlob: Blob | null = null;
      if (video.videoWidth > 0 && video.videoHeight > 0) {
        try {
          video.currentTime = Math.min(1, durationSec * 0.1);
          await new Promise<void>((r) => {
            const t = setTimeout(r, 800);
            video.onseeked = () => {
              clearTimeout(t);
              r();
            };
          });
          const canvas = document.createElement('canvas');
          canvas.width = 640;
          canvas.height = 360;
          const ctx = canvas.getContext('2d');
          if (ctx) {
            ctx.drawImage(video, 0, 0, canvas.width, canvas.height);
            thumbBlob = await new Promise<Blob | null>((r) => canvas.toBlob(r, 'image/jpeg', 0.82));
          }
        } catch {
          thumbBlob = null;
        }
      }

      return { durationSec, isVideo: true, thumbBlob };
    }

    const audio = document.createElement('audio');
    audio.preload = 'metadata';
    audio.src = url;
    await new Promise<void>((resolve) => {
      const timeout = setTimeout(resolve, 2000);
      audio.onloadedmetadata = () => {
        clearTimeout(timeout);
        resolve();
      };
      audio.onerror = () => {
        clearTimeout(timeout);
        resolve();
      };
    });
    const durationSec = Number.isFinite(audio.duration) && audio.duration > 0 ? Math.round(audio.duration) : 60;
    return { durationSec, isVideo: false, thumbBlob: null };
  } finally {
    URL.revokeObjectURL(url);
  }
}

export const AddVideoModal: React.FC<AddVideoModalProps> = ({
  isOpen,
  onClose,
  onAdded,
}) => {
  const [tab, setTab] = useState<ModalTab>('youtube');
  const [youtubeUrl, setYoutubeUrl] = useState('');
  const [attachedFile, setAttachedFile] = useState<File | null>(null);
  const [localTitle, setLocalTitle] = useState('');
  const [localChannel, setLocalChannel] = useState('');
  const [localFile, setLocalFile] = useState<File | null>(null);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const attachRef = useRef<HTMLInputElement | null>(null);
  const localRef = useRef<HTMLInputElement | null>(null);

  if (!isOpen) return null;

  const resetAndClose = () => {
    setYoutubeUrl('');
    setAttachedFile(null);
    setLocalTitle('');
    setLocalChannel('');
    setLocalFile(null);
    setError(null);
    setSubmitting(false);
    onClose();
  };

  const handleYouTubeSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    if (!youtubeUrl.trim()) {
      setError('Paste a YouTube video link first.');
      return;
    }

    setSubmitting(true);
    try {
      const res = await fetch('/api/youtube/resolve', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ url: youtubeUrl.trim() }),
      });

      const data = (await res.json()) as {
        error?: string;
        videoId?: string;
        title?: string;
        channel?: string;
        thumbnailUrl?: string;
      };

      if (!res.ok || !data.videoId) {
        throw new Error(data.error || 'Could not resolve YouTube URL.');
      }

      const id = `yt-${data.videoId}-${Date.now().toString(36)}`;
      let thumbBlob: Blob | null = null;
      if (data.thumbnailUrl) {
        try {
          const thumbRes = await fetch(data.thumbnailUrl);
          if (thumbRes.ok) thumbBlob = await thumbRes.blob();
        } catch {
          thumbBlob = null;
        }
      }

      if (attachedFile) {
        const probed = await probeMediaFile(attachedFile);
        const item: MediaItem = {
          id,
          youtubeId: data.videoId,
          title: data.title || 'YouTube Video',
          channel: data.channel || 'YouTube Creator',
          category: 'Imported',
          durationSec: probed.durationSec,
          viewsLabel: 'YouTube + Local Cache',
          thumbnailUrl: data.thumbnailUrl || '/src/assets/images/thumb_tech_keynote_1795906734066.jpg',
          description: 'Resolved from YouTube and cached locally in IndexedDB for instant lock-screen playback.',
          chapters: [],
          mediaUrl: `local://${id}`,
          sizeBytes: attachedFile.size,
          mimeType: attachedFile.type || 'audio/mpeg',
          sourceType: 'local-file',
          isVideoFile: probed.isVideo,
        };
        await saveCustomItem(item);
        await saveCachedMedia(item, attachedFile, thumbBlob ?? probed.thumbBlob);
        onAdded(item, true);
      } else {
        const item: MediaItem = {
          id,
          youtubeId: data.videoId,
          title: data.title || 'YouTube Video',
          channel: data.channel || 'YouTube Creator',
          category: 'Imported',
          durationSec: 0,
          viewsLabel: 'YouTube Embed',
          thumbnailUrl: data.thumbnailUrl || '/src/assets/images/thumb_tech_keynote_1795906734066.jpg',
          description: 'Imported YouTube video. Attach a local media file to cache offline and unlock locked-screen audio.',
          chapters: [],
          sizeBytes: 0,
          mimeType: 'text/html',
          sourceType: 'youtube-embed',
        };
        await saveCustomItem(item);
        onAdded(item, false);
      }

      resetAndClose();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to import YouTube link.');
    } finally {
      setSubmitting(false);
    }
  };

  const handleLocalSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    if (!localFile) {
      setError('Choose a video or audio file to cache locally.');
      return;
    }

    setSubmitting(true);
    try {
      const probed = await probeMediaFile(localFile);
      const id = `local-${Date.now().toString(36)}`;
      const fallbackName = localFile.name.replace(/\.[^.]+$/, '').replace(/[_-]+/g, ' ');
      const item: MediaItem = {
        id,
        title: localTitle.trim() || fallbackName || 'Cached Media',
        channel: localChannel.trim() || 'Local Device Import',
        category: 'Imported',
        durationSec: probed.durationSec,
        viewsLabel: probed.isVideo ? 'Local Video' : 'Local Audio',
        thumbnailUrl: '/src/assets/images/thumb_acoustic_session_1795906734037.jpg',
        description: 'Stored directly in browser IndexedDB for zero-latency offline and lock-screen playback.',
        chapters: [],
        mediaUrl: `local://${id}`,
        sizeBytes: localFile.size,
        mimeType: localFile.type || 'video/mp4',
        sourceType: 'local-file',
        isVideoFile: probed.isVideo,
      };

      await saveCustomItem(item);
      await saveCachedMedia(item, localFile, probed.thumbBlob);
      onAdded(item, true);
      resetAndClose();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to cache local file.');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 p-4 backdrop-blur-sm">
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby="add-video-title"
        className="w-full max-w-lg rounded-2xl border border-white/10 bg-[#131518] p-6 shadow-2xl"
      >
        <div className="flex items-start justify-between gap-4">
          <div>
            <h2 id="add-video-title" className="font-display text-xl font-bold text-[#F4F4F5]">
              Add to Local Vault
            </h2>
            <p className="mt-1 text-xs text-[#9CA3AF]">
              Import a YouTube link or cache a video/audio file directly in IndexedDB.
            </p>
          </div>
          <button
            type="button"
            onClick={resetAndClose}
            className="flex h-10 w-10 items-center justify-center rounded-lg text-[#9CA3AF] hover:bg-white/5 hover:text-white"
            aria-label="Close modal"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        <div className="mt-5 grid grid-cols-2 gap-1 rounded-lg bg-[#0B0C0E] p-1">
          <button
            type="button"
            onClick={() => {
              setTab('youtube');
              setError(null);
            }}
            className={`inline-flex min-h-[40px] items-center justify-center gap-2 rounded-md text-xs font-semibold transition-colors ${
              tab === 'youtube' ? 'bg-[#1C1F24] text-[#F4F4F5]' : 'text-[#9CA3AF] hover:text-[#F4F4F5]'
            }`}
          >
            <Link2 className="h-3.5 w-3.5" aria-hidden="true" />
            <span>YouTube Link</span>
          </button>
          <button
            type="button"
            onClick={() => {
              setTab('local');
              setError(null);
            }}
            className={`inline-flex min-h-[40px] items-center justify-center gap-2 rounded-md text-xs font-semibold transition-colors ${
              tab === 'local' ? 'bg-[#1C1F24] text-[#F4F4F5]' : 'text-[#9CA3AF] hover:text-[#F4F4F5]'
            }`}
          >
            <FileAudio className="h-3.5 w-3.5" aria-hidden="true" />
            <span>Local Video / Audio</span>
          </button>
        </div>

        {tab === 'youtube' ? (
          <form onSubmit={handleYouTubeSubmit} className="mt-5 space-y-4">
            <div>
              <label htmlFor="yt-url" className="block text-xs font-medium text-[#D1D5DB]">
                YouTube Video URL
              </label>
              <input
                id="yt-url"
                type="url"
                value={youtubeUrl}
                onChange={(e) => setYoutubeUrl(e.target.value)}
                placeholder="https://www.youtube.com/watch?v=jfKfPfyJRdk"
                className="mt-1.5 w-full rounded-lg border border-white/10 bg-[#0B0C0E] px-3.5 py-2.5 text-sm text-[#F4F4F5] placeholder-[#6B7280] focus:border-[#E52D27] focus:outline-none"
              />
            </div>

            <div>
              <span className="block text-xs font-medium text-[#D1D5DB]">
                Optional: Attach Offline Media File (MP4 / MP3 / M4A)
              </span>
              <p className="mt-0.5 text-[11px] text-[#9CA3AF]">
                Attaching a file caches the full stream locally for 0 ms loading and lock-screen playback.
              </p>
              <input
                ref={attachRef}
                type="file"
                accept="audio/*,video/*"
                className="hidden"
                onChange={(e) => setAttachedFile(e.target.files?.[0] ?? null)}
              />
              <button
                type="button"
                onClick={() => attachRef.current?.click()}
                className="mt-2 flex min-h-[44px] w-full items-center justify-between rounded-lg border border-dashed border-white/15 bg-[#0B0C0E] px-3.5 py-2 text-xs text-[#D1D5DB] hover:border-white/30"
              >
                <span className="inline-flex items-center gap-2 truncate">
                  <Upload className="h-4 w-4 shrink-0 text-[#E52D27]" aria-hidden="true" />
                  <span className="truncate">
                    {attachedFile ? attachedFile.name : 'Choose MP4, WebM, MP3, or M4A file...'}
                  </span>
                </span>
                {attachedFile && (
                  <span className="font-mono tabular-nums text-[#9CA3AF] shrink-0 ml-2">
                    {formatBytes(attachedFile.size)}
                  </span>
                )}
              </button>
            </div>

            {error && <p className="text-xs text-rose-400">{error}</p>}

            <div className="flex items-center justify-end gap-3 pt-2">
              <button
                type="button"
                onClick={resetAndClose}
                className="min-h-[44px] rounded-lg px-4 py-2 text-xs font-medium text-[#9CA3AF] hover:text-white"
              >
                Cancel
              </button>
              <button
                type="submit"
                disabled={submitting}
                className="inline-flex min-h-[44px] items-center gap-2 rounded-lg bg-[#E52D27] px-5 py-2 text-xs font-semibold text-white hover:bg-[#cc241f] disabled:opacity-60"
              >
                {submitting && <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />}
                <span>{attachedFile ? 'Resolve & Cache Offline' : 'Resolve YouTube Video'}</span>
              </button>
            </div>
          </form>
        ) : (
          <form onSubmit={handleLocalSubmit} className="mt-5 space-y-4">
            <div>
              <span className="block text-xs font-medium text-[#D1D5DB]">
                Select Video or Audio File
              </span>
              <input
                ref={localRef}
                type="file"
                accept="audio/*,video/*"
                className="hidden"
                onChange={(e) => setLocalFile(e.target.files?.[0] ?? null)}
              />
              <button
                type="button"
                onClick={() => localRef.current?.click()}
                className="mt-1.5 flex min-h-[52px] w-full items-center justify-between rounded-lg border border-dashed border-white/15 bg-[#0B0C0E] px-3.5 py-2 text-xs text-[#D1D5DB] hover:border-white/30"
              >
                <span className="inline-flex items-center gap-2 truncate">
                  <Upload className="h-4 w-4 shrink-0 text-[#E52D27]" aria-hidden="true" />
                  <span className="truncate">
                    {localFile ? localFile.name : 'Pick MP4, WebM, M4A, MP3, or WAV...'}
                  </span>
                </span>
                {localFile && (
                  <span className="font-mono tabular-nums text-[#9CA3AF] shrink-0 ml-2">
                    {formatBytes(localFile.size)}
                  </span>
                )}
              </button>
            </div>

            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
              <div>
                <label htmlFor="local-title" className="block text-xs font-medium text-[#D1D5DB]">
                  Title (optional)
                </label>
                <input
                  id="local-title"
                  type="text"
                  value={localTitle}
                  onChange={(e) => setLocalTitle(e.target.value)}
                  placeholder="My Study Mix"
                  className="mt-1.5 w-full rounded-lg border border-white/10 bg-[#0B0C0E] px-3 py-2 text-sm text-[#F4F4F5] placeholder-[#6B7280] focus:border-[#E52D27] focus:outline-none"
                />
              </div>
              <div>
                <label htmlFor="local-channel" className="block text-xs font-medium text-[#D1D5DB]">
                  Creator / Channel
                </label>
                <input
                  id="local-channel"
                  type="text"
                  value={localChannel}
                  onChange={(e) => setLocalChannel(e.target.value)}
                  placeholder="Creator name"
                  className="mt-1.5 w-full rounded-lg border border-white/10 bg-[#0B0C0E] px-3 py-2 text-sm text-[#F4F4F5] placeholder-[#6B7280] focus:border-[#E52D27] focus:outline-none"
                />
              </div>
            </div>

            {error && <p className="text-xs text-rose-400">{error}</p>}

            <div className="flex items-center justify-end gap-3 pt-2">
              <button
                type="button"
                onClick={resetAndClose}
                className="min-h-[44px] rounded-lg px-4 py-2 text-xs font-medium text-[#9CA3AF] hover:text-white"
              >
                Cancel
              </button>
              <button
                type="submit"
                disabled={submitting}
                className="inline-flex min-h-[44px] items-center gap-2 rounded-lg bg-[#E52D27] px-5 py-2 text-xs font-semibold text-white hover:bg-[#cc241f] disabled:opacity-60"
              >
                {submitting && <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />}
                <span>Cache to Vault</span>
              </button>
            </div>
          </form>
        )}
      </div>
    </div>
  );
};
