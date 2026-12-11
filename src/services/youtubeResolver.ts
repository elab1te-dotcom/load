import fallbackThumb from '../assets/images/thumb_tech_keynote_1795906734066.jpg';

const ALLOWED_YT_HOSTS = new Set([
  'youtube.com',
  'www.youtube.com',
  'm.youtube.com',
  'youtu.be',
  'music.youtube.com',
]);

export interface ResolvedYouTubeMetadata {
  videoId: string;
  title: string;
  channel: string;
  thumbnailUrl: string;
  watchUrl: string;
  oembedResolved: boolean;
}

export function extractYouTubeId(rawUrl: string): string | null {
  try {
    const parsed = new URL(rawUrl.trim());
    if (parsed.protocol !== 'https:' && parsed.protocol !== 'http:') {
      return null;
    }
    const hostname = parsed.hostname.toLowerCase();
    if (!ALLOWED_YT_HOSTS.has(hostname)) {
      return null;
    }
    let id: string | null = null;
    if (hostname === 'youtu.be') {
      id = parsed.pathname.split('/').filter(Boolean)[0] ?? null;
    } else if (parsed.pathname.startsWith('/shorts/')) {
      id = parsed.pathname.split('/')[2] ?? null;
    } else if (parsed.pathname.startsWith('/embed/')) {
      id = parsed.pathname.split('/')[2] ?? null;
    } else {
      id = parsed.searchParams.get('v');
    }
    if (!id || !/^[a-zA-Z0-9_-]{11}$/.test(id)) {
      return null;
    }
    return id;
  } catch {
    return null;
  }
}

export async function resolveYouTubeUrlClient(rawUrl: string): Promise<ResolvedYouTubeMetadata> {
  const videoId = extractYouTubeId(rawUrl);
  if (!videoId) {
    throw new Error('Enter a valid YouTube link (youtube.com/watch?v=... or youtu.be/...).');
  }

  const canonicalUrl = `https://www.youtube.com/watch?v=${videoId}`;
  const directThumb = `https://i.ytimg.com/vi/${videoId}/hqdefault.jpg`;

  // 1. Try CORS-enabled public oEmbed endpoint directly (works inside standalone APK)
  try {
    const controller = new AbortController();
    const timeout = window.setTimeout(() => controller.abort(), 4500);
    const noembedRes = await fetch(
      `https://noembed.com/embed?url=${encodeURIComponent(canonicalUrl)}`,
      { signal: controller.signal }
    );
    window.clearTimeout(timeout);

    if (noembedRes.ok) {
      const data = (await noembedRes.json()) as {
        title?: string;
        author_name?: string;
        thumbnail_url?: string;
        error?: string;
      };
      if (!data.error && data.title) {
        return {
          videoId,
          title: data.title,
          channel: data.author_name || 'YouTube Creator',
          thumbnailUrl: data.thumbnail_url || directThumb,
          watchUrl: canonicalUrl,
          oembedResolved: true,
        };
      }
    }
  } catch {
    // Fall through to backend proxy or offline fallback
  }

  // 2. Fallback to Express API if running in web dev/server mode
  try {
    const controller = new AbortController();
    const timeout = window.setTimeout(() => controller.abort(), 2500);
    const apiRes = await fetch('/api/youtube/resolve', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ url: canonicalUrl }),
      signal: controller.signal,
    });
    window.clearTimeout(timeout);

    if (apiRes.ok) {
      const data = (await apiRes.json()) as ResolvedYouTubeMetadata;
      if (data.videoId) return data;
    }
  } catch {
    // Offline or standalone static APK
  }

  return {
    videoId,
    title: `YouTube Video (${videoId})`,
    channel: 'YouTube Creator',
    thumbnailUrl: navigator.onLine ? directThumb : fallbackThumb,
    watchUrl: canonicalUrl,
    oembedResolved: false,
  };
}
