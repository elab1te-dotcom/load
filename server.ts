import express from 'express';
import fs from 'fs';
import http from 'http';
import path from 'path';
import { fileURLToPath } from 'url';
import {
  POPULAR_CATALOG,
  getEstimatedSizeBytes,
  getOrGenerateTrackWav,
  getTrackById,
} from './server/mediaCatalog.ts';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const ALLOWED_YT_HOSTS = new Set([
  'youtube.com',
  'www.youtube.com',
  'm.youtube.com',
  'youtu.be',
  'music.youtube.com',
]);

function extractYouTubeId(rawUrl: string): string | null {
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

async function startServer() {
  const app = express();
  const httpServer = http.createServer(app);
  const PORT = 3000;

  app.use(express.json({ limit: '1mb' }));

  app.get('/api/health', (_req, res) => {
    res.json({ ok: true });
  });

  app.get('/api/catalog', (_req, res) => {
    const items = POPULAR_CATALOG.map((item) => ({
      id: item.id,
      youtubeId: item.youtubeId,
      title: item.title,
      channel: item.channel,
      category: item.category,
      durationSec: item.durationSec,
      viewsLabel: item.viewsLabel,
      rank: item.rank,
      thumbnailUrl: item.thumbnailUrl,
      description: item.description,
      chapters: item.chapters,
      mediaUrl: `/api/media/${item.id}`,
      sizeBytes: getEstimatedSizeBytes(item.durationSec),
      mimeType: 'audio/wav',
    }));
    res.json({ items });
  });

  app.get('/api/media/:id', (req, res) => {
    const track = getTrackById(req.params.id);
    if (!track) {
      res.status(404).json({ error: 'Track not found' });
      return;
    }

    const buffer = getOrGenerateTrackWav(track);
    const total = buffer.length;
    const rangeHeader = req.headers.range;

    res.setHeader('Content-Type', 'audio/wav');
    res.setHeader('Accept-Ranges', 'bytes');
    res.setHeader('Cache-Control', 'public, max-age=31536000, immutable');

    if (rangeHeader) {
      const match = /^bytes=(\d+)-(\d*)$/.exec(rangeHeader);
      if (!match) {
        res.status(416).setHeader('Content-Range', `bytes */${total}`).end();
        return;
      }
      const start = Number(match[1]);
      const end = match[2] ? Math.min(Number(match[2]), total - 1) : total - 1;
      if (start >= total || start > end) {
        res.status(416).setHeader('Content-Range', `bytes */${total}`).end();
        return;
      }
      res.status(206);
      res.setHeader('Content-Range', `bytes ${start}-${end}/${total}`);
      res.setHeader('Content-Length', String(end - start + 1));
      res.end(buffer.subarray(start, end + 1));
      return;
    }

    res.setHeader('Content-Length', String(total));
    res.end(buffer);
  });

  app.post('/api/youtube/resolve', async (req, res) => {
    const rawUrl = typeof req.body?.url === 'string' ? req.body.url : '';
    const videoId = extractYouTubeId(rawUrl);
    if (!videoId) {
      res.status(400).json({
        error: 'Enter a valid YouTube link (youtube.com/watch?v=... or youtu.be/...).',
      });
      return;
    }

    const canonicalUrl = `https://www.youtube.com/watch?v=${videoId}`;
    const oembedEndpoint = `https://www.youtube.com/oembed?url=${encodeURIComponent(canonicalUrl)}&format=json`;

    try {
      const controller = new AbortController();
      const timeout = setTimeout(() => controller.abort(), 5000);
      const response = await fetch(oembedEndpoint, {
        signal: controller.signal,
        headers: { Accept: 'application/json' },
      });
      clearTimeout(timeout);

      if (!response.ok) {
        res.json({
          videoId,
          title: `YouTube Video (${videoId})`,
          channel: 'YouTube Channel',
          thumbnailUrl: `/api/youtube/thumbnail/${videoId}`,
          watchUrl: canonicalUrl,
          oembedResolved: false,
        });
        return;
      }

      const data = (await response.json()) as {
        title?: string;
        author_name?: string;
      };

      res.json({
        videoId,
        title: data.title || `YouTube Video (${videoId})`,
        channel: data.author_name || 'YouTube Creator',
        thumbnailUrl: `/api/youtube/thumbnail/${videoId}`,
        watchUrl: canonicalUrl,
        oembedResolved: true,
      });
    } catch {
      res.json({
        videoId,
        title: `YouTube Video (${videoId})`,
        channel: 'YouTube Channel',
        thumbnailUrl: `/api/youtube/thumbnail/${videoId}`,
        watchUrl: canonicalUrl,
        oembedResolved: false,
      });
    }
  });

  app.get('/api/youtube/thumbnail/:videoId', async (req, res) => {
    const videoId = req.params.videoId;
    if (!/^[a-zA-Z0-9_-]{11}$/.test(videoId)) {
      res.status(400).json({ error: 'Invalid video ID' });
      return;
    }

    const candidates = [
      `https://i.ytimg.com/vi/${videoId}/hqdefault.jpg`,
      `https://i.ytimg.com/vi/${videoId}/mqdefault.jpg`,
    ];

    for (const target of candidates) {
      try {
        const controller = new AbortController();
        const timeout = setTimeout(() => controller.abort(), 4500);
        const imgRes = await fetch(target, { signal: controller.signal });
        clearTimeout(timeout);
        if (imgRes.ok) {
          const arrayBuf = await imgRes.arrayBuffer();
          res.setHeader('Content-Type', imgRes.headers.get('content-type') || 'image/jpeg');
          res.setHeader('Cache-Control', 'public, max-age=86400');
          res.end(Buffer.from(arrayBuf));
          return;
        }
      } catch {
        // try next candidate
      }
    }

    // Fallback to bundled studio thumbnail if offline/blocked
    const fallbackPath = path.join(
      __dirname,
      'src/assets/images/thumb_tech_keynote_1795906734066.jpg'
    );
    if (fs.existsSync(fallbackPath)) {
      res.sendFile(fallbackPath);
      return;
    }
    res.status(404).end();
  });

  if (process.env.NODE_ENV !== 'production') {
    const hmrDisabled = process.env.DISABLE_HMR === 'true';
    if (hmrDisabled) {
      app.get('/@vite/client', (_req, res) => {
        res.setHeader('Content-Type', 'application/javascript');
        res.end(
          `export class ErrorOverlay {}\n` +
            `export function createHotContext() { return { accept() {}, dispose() {}, prune() {}, invalidate() {}, on() {}, off() {}, send() {}, data: {} }; }\n` +
            `export function updateStyle(id, content) { let el = document.querySelector(\`style[data-vite-dev-id="\${id}"]\`); if (!el) { el = document.createElement('style'); el.setAttribute('data-vite-dev-id', id); document.head.appendChild(el); } el.textContent = content; }\n` +
            `export function removeStyle(id) { document.querySelector(\`style[data-vite-dev-id="\${id}"]\`)?.remove(); }\n` +
            `export function injectQuery(url) { return url; }\n`
        );
      });
    }
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: {
        middlewareMode: true,
        hmr: hmrDisabled ? false : { server: httpServer },
        ws: hmrDisabled ? false : { server: httpServer },
      },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distDir = path.join(__dirname, 'dist');
    app.use(express.static(distDir));
    app.get('*', (_req, res) => {
      res.sendFile(path.join(distDir, 'index.html'));
    });
  }

  httpServer.listen(PORT, '0.0.0.0', () => {
    console.log(`TubeCache server running on http://0.0.0.0:${PORT}`);
  });
}

startServer().catch((err) => {
  console.error('Failed to start server:', err);
  process.exit(1);
});
