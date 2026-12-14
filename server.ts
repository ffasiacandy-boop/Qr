import 'dotenv/config';
import express, { type Request, type Response } from 'express';
import fs from 'fs';
import path from 'path';
import crypto from 'crypto';
import { fileURLToPath } from 'url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const PORT = Number(process.env.PORT) || 3000;
const DATA_DIR = path.resolve(__dirname, 'data');
const UPLOADS_DIR = path.join(DATA_DIR, 'uploads');
const META_FILE = path.join(DATA_DIR, 'metadata.json');

interface StoredImageMeta {
  id: string;
  title: string;
  mimeType: string;
  ext: string;
  size: number;
  width: number;
  height: number;
  createdAt: string;
}

const ALLOWED_MIMES: Record<string, string> = {
  'image/png': 'png',
  'image/jpeg': 'jpg',
  'image/jpg': 'jpg',
  'image/webp': 'webp',
  'image/gif': 'gif',
  'image/svg+xml': 'svg',
};

function ensureStorage(): Map<string, StoredImageMeta> {
  fs.mkdirSync(UPLOADS_DIR, { recursive: true });
  const map = new Map<string, StoredImageMeta>();
  if (fs.existsSync(META_FILE)) {
    try {
      const raw = fs.readFileSync(META_FILE, 'utf8');
      const parsed = JSON.parse(raw) as StoredImageMeta[];
      if (Array.isArray(parsed)) {
        for (const item of parsed) {
          if (item && typeof item.id === 'string') {
            map.set(item.id, item);
          }
        }
      }
    } catch (err) {
      console.error('Failed to load image metadata:', err);
    }
  }
  return map;
}

const imageStore = ensureStorage();

function persistMetadata(): void {
  try {
    const list = Array.from(imageStore.values());
    fs.writeFileSync(META_FILE, JSON.stringify(list, null, 2), 'utf8');
  } catch (err) {
    console.error('Failed to persist image metadata:', err);
  }
}

function generateShortId(): string {
  const alphabet = 'abcdefghjkmnpqrstuvwxyz23456789';
  let id = '';
  const bytes = crypto.randomBytes(8);
  for (let i = 0; i < 8; i++) {
    id += alphabet[bytes[i] % alphabet.length];
  }
  return id;
}

function isValidId(id: string): boolean {
  return /^[a-zA-Z0-9_-]{4,24}$/.test(id);
}

async function startServer() {
  const app = express();
  app.set('trust proxy', 1);
  app.use(express.json({ limit: '16mb' }));

  app.get('/api/health', (_req: Request, res: Response) => {
    res.json({ ok: true });
  });

  app.get('/api/config', (req: Request, res: Response) => {
    const protocol = req.protocol || 'https';
    const host = req.get('host');
    const inferredOrigin = host ? `${protocol}://${host}` : '';
    const appUrl = process.env.APP_URL && process.env.APP_URL !== 'MY_APP_URL'
      ? process.env.APP_URL.replace(/\/$/, '')
      : inferredOrigin;
    res.json({ appUrl });
  });

  app.post('/api/images', (req: Request, res: Response) => {
    try {
      const { dataUrl, title, width, height } = req.body as {
        dataUrl?: unknown;
        title?: unknown;
        width?: unknown;
        height?: unknown;
      };

      if (typeof dataUrl !== 'string') {
        res.status(400).json({ error: 'Missing image dataUrl.' });
        return;
      }

      const match = dataUrl.match(/^data:(image\/[a-zA-Z0-9.+-]+);base64,([A-Za-z0-9+/=]+)$/);
      if (!match) {
        res.status(400).json({ error: 'Invalid base64 image format.' });
        return;
      }

      const rawMime = match[1].toLowerCase();
      const ext = ALLOWED_MIMES[rawMime];
      if (!ext) {
        res.status(400).json({ error: 'Unsupported image type. Use PNG, JPG, WebP, GIF, or SVG.' });
        return;
      }

      const buffer = Buffer.from(match[2], 'base64');
      const maxBytes = 10 * 1024 * 1024; // 10 MB
      if (buffer.length === 0 || buffer.length > maxBytes) {
        res.status(400).json({ error: 'Image size must be between 1 byte and 10 MB.' });
        return;
      }

      let id = generateShortId();
      while (imageStore.has(id)) {
        id = generateShortId();
      }

      const safeTitle =
        typeof title === 'string' && title.trim().length > 0
          ? title.trim().slice(0, 120)
          : 'Untitled Image';

      const safeWidth = typeof width === 'number' && Number.isFinite(width) && width > 0 ? Math.round(width) : 0;
      const safeHeight = typeof height === 'number' && Number.isFinite(height) && height > 0 ? Math.round(height) : 0;

      const filePath = path.join(UPLOADS_DIR, `${id}.${ext}`);
      fs.writeFileSync(filePath, buffer);

      const meta: StoredImageMeta = {
        id,
        title: safeTitle,
        mimeType: rawMime === 'image/jpg' ? 'image/jpeg' : rawMime,
        ext,
        size: buffer.length,
        width: safeWidth,
        height: safeHeight,
        createdAt: new Date().toISOString(),
      };

      imageStore.set(id, meta);
      persistMetadata();

      res.status(201).json({
        ...meta,
        imageUrl: `/api/images/${id}/raw`,
      });
    } catch (err) {
      console.error('Upload error:', err);
      res.status(500).json({ error: 'Failed to store image.' });
    }
  });

  app.get('/api/images/:id', (req: Request, res: Response) => {
    const id = req.params.id;
    if (!isValidId(id)) {
      res.status(400).json({ error: 'Invalid image ID.' });
      return;
    }

    const meta = imageStore.get(id);
    if (!meta) {
      res.status(404).json({ error: 'Image not found or expired.' });
      return;
    }

    const filePath = path.join(UPLOADS_DIR, `${meta.id}.${meta.ext}`);
    if (!fs.existsSync(filePath)) {
      imageStore.delete(id);
      persistMetadata();
      res.status(404).json({ error: 'Image file missing.' });
      return;
    }

    res.json({
      ...meta,
      imageUrl: `/api/images/${meta.id}/raw`,
    });
  });

  app.patch('/api/images/:id', (req: Request, res: Response) => {
    const id = req.params.id;
    if (!isValidId(id)) {
      res.status(400).json({ error: 'Invalid image ID.' });
      return;
    }

    const meta = imageStore.get(id);
    if (!meta) {
      res.status(404).json({ error: 'Image not found.' });
      return;
    }

    const { title } = req.body as { title?: unknown };
    if (typeof title === 'string') {
      meta.title = title.trim().slice(0, 120) || 'Untitled Image';
      imageStore.set(id, meta);
      persistMetadata();
    }

    res.json({
      ...meta,
      imageUrl: `/api/images/${meta.id}/raw`,
    });
  });

  app.get('/api/images/:id/raw', (req: Request, res: Response) => {
    const id = req.params.id;
    if (!isValidId(id)) {
      res.status(400).send('Invalid ID');
      return;
    }

    const meta = imageStore.get(id);
    if (!meta) {
      res.status(404).send('Image not found');
      return;
    }

    const filePath = path.join(UPLOADS_DIR, `${meta.id}.${meta.ext}`);
    if (!fs.existsSync(filePath)) {
      res.status(404).send('Image file not found');
      return;
    }

    res.setHeader('Content-Type', meta.mimeType);
    res.setHeader('Cache-Control', 'public, max-age=31536000, immutable');
    if (meta.mimeType === 'image/svg+xml') {
      res.setHeader('Content-Security-Policy', "default-src 'none'; style-src 'unsafe-inline'; sandbox");
    }
    res.sendFile(filePath);
  });

  app.delete('/api/images/:id', (req: Request, res: Response) => {
    const id = req.params.id;
    if (!isValidId(id)) {
      res.status(400).json({ error: 'Invalid image ID.' });
      return;
    }

    const meta = imageStore.get(id);
    if (!meta) {
      res.status(404).json({ error: 'Image not found.' });
      return;
    }

    const filePath = path.join(UPLOADS_DIR, `${meta.id}.${meta.ext}`);
    if (fs.existsSync(filePath)) {
      fs.unlinkSync(filePath);
    }
    imageStore.delete(id);
    persistMetadata();

    res.json({ deleted: true, id });
  });

  if (process.env.NODE_ENV !== 'production') {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: {
        middlewareMode: true,
        hmr: process.env.DISABLE_HMR !== 'true',
      },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distDir = path.resolve(__dirname, 'dist');
    app.use(express.static(distDir));
    app.get('*', (_req: Request, res: Response) => {
      res.sendFile(path.join(distDir, 'index.html'));
    });
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`SnapQR server listening on http://0.0.0.0:${PORT}`);
  });
}

startServer().catch((err) => {
  console.error('Server startup failed:', err);
  process.exit(1);
});
