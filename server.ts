import express, { type Request, type Response } from 'express';
import fs from 'fs';
import path from 'path';
import zlib from 'zlib';

const PORT = Number(process.env.PORT) || 3000;
const CONTACT_TARGET_EMAIL = 'vikas.00@gmail.com';
const FORMSUBMIT_AJAX_URL = `https://formsubmit.co/ajax/${CONTACT_TARGET_EMAIL}`;
const PRODUCTION_ORIGIN = 'https://www.nexorarush.com';

const rateBucket = new Map<string, { count: number; resetAt: number }>();

function isRateLimited(ip: string): boolean {
  const now = Date.now();
  const existing = rateBucket.get(ip);
  if (!existing || now > existing.resetAt) {
    rateBucket.set(ip, { count: 1, resetAt: now + 60_000 });
    return false;
  }
  existing.count += 1;
  return existing.count > 8;
}

function resolveSiteReferer(): string {
  const raw = process.env.APP_URL?.trim();
  if (raw && raw !== 'MY_APP_URL') {
    try {
      return `${new URL(raw).origin}/`;
    } catch {
      // fall through
    }
  }
  return `${PRODUCTION_ORIGIN}/`;
}

async function startServer() {
  const app = express();
  app.use(express.json({ limit: '32kb' }));

  app.post('/api/contact', async (req: Request, res: Response) => {
    const clientIp = req.ip || req.socket.remoteAddress || 'unknown';
    if (isRateLimited(clientIp)) {
      res.status(429).json({ ok: false, error: 'Too many requests. Please wait a minute and try again.' });
      return;
    }

    const body = (req.body ?? {}) as Record<string, unknown>;
    if (typeof body._honey === 'string' && body._honey.trim().length > 0) {
      res.json({ ok: true });
      return;
    }

    const name = typeof body.name === 'string' ? body.name.trim().slice(0, 80) : '';
    const email = typeof body.email === 'string' ? body.email.trim().slice(0, 120) : '';
    const topic = typeof body.topic === 'string' ? body.topic.trim().slice(0, 80) : 'General Feedback';
    const message = typeof body.message === 'string' ? body.message.trim().slice(0, 2000) : '';

    const emailValid = /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email);
    if (!name || !emailValid || message.length < 5) {
      res.status(400).json({
        ok: false,
        error: 'Please enter your name, a valid email address, and a message (at least 5 characters).',
      });
      return;
    }

    try {
      const relayRes = await fetch(FORMSUBMIT_AJAX_URL, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Accept: 'application/json',
          Referer: resolveSiteReferer(),
          Origin: resolveSiteReferer().replace(/\/$/, ''),
        },
        body: JSON.stringify({
          name,
          email,
          topic,
          _subject: `[Nexora Rush] ${topic} from ${name}`,
          _replyto: email,
          _template: 'table',
          _captcha: 'false',
          message,
        }),
      });

      const data = (await relayRes.json().catch(() => null)) as {
        success?: string | boolean;
        message?: string;
      } | null;

      const msgText = data?.message ?? '';
      const isSuccess = data?.success === true || data?.success === 'true';
      const needsActivation = /needs activation/i.test(msgText);

      if (relayRes.ok && (isSuccess || needsActivation)) {
        res.json({ ok: true, needsActivation });
        return;
      }

      res.status(502).json({
        ok: false,
        error: 'Could not deliver your message right now. Please try again shortly.',
      });
    } catch {
      res.status(502).json({
        ok: false,
        error: 'Could not deliver your message right now. Please try again shortly.',
      });
    }
  });

  if (process.env.NODE_ENV === 'production') {
    const distDir = path.resolve(import.meta.dirname, 'dist');
    const MIME_TYPES: Record<string, string> = {
      '.html': 'text/html; charset=utf-8',
      '.js': 'application/javascript; charset=utf-8',
      '.mjs': 'application/javascript; charset=utf-8',
      '.css': 'text/css; charset=utf-8',
      '.svg': 'image/svg+xml',
      '.json': 'application/json; charset=utf-8',
      '.xml': 'application/xml; charset=utf-8',
      '.txt': 'text/plain; charset=utf-8',
      '.webmanifest': 'application/manifest+json; charset=utf-8',
    };
    const gzipCache = new Map<string, { mtimeMs: number; buf: Buffer }>();

    app.use((req, res, next) => {
      if (req.method !== 'GET' && req.method !== 'HEAD') return next();
      const acceptEnc = req.headers['accept-encoding'];
      if (typeof acceptEnc !== 'string' || !acceptEnc.includes('gzip')) return next();

      const reqPath = decodeURIComponent(req.path);
      const ext = path.extname(reqPath).toLowerCase();
      const mime = MIME_TYPES[ext];
      if (!mime) return next();

      const candidate = path.resolve(distDir, `.${reqPath}`);
      if (!candidate.startsWith(distDir + path.sep)) return next();

      fs.stat(candidate, (err, stat) => {
        if (err || !stat.isFile() || stat.size < 1024) return next();
        const cached = gzipCache.get(candidate);
        const sendGzip = (buf: Buffer) => {
          res.setHeader('Content-Type', mime);
          res.setHeader('Content-Encoding', 'gzip');
          res.setHeader('Vary', 'Accept-Encoding');
          if (reqPath.startsWith('/assets/')) {
            res.setHeader('Cache-Control', 'public, max-age=31536000, immutable');
          } else if (ext === '.html') {
            res.setHeader('Cache-Control', 'no-cache');
          } else {
            res.setHeader('Cache-Control', 'public, max-age=86400');
          }
          res.setHeader('Content-Length', String(buf.length));
          res.end(req.method === 'HEAD' ? undefined : buf);
        };
        if (cached && cached.mtimeMs === stat.mtimeMs) {
          sendGzip(cached.buf);
          return;
        }
        fs.readFile(candidate, (readErr, raw) => {
          if (readErr) return next();
          zlib.gzip(raw, { level: 6 }, (gzErr, gzBuf) => {
            if (gzErr) return next();
            if (gzipCache.size < 64) {
              gzipCache.set(candidate, { mtimeMs: stat.mtimeMs, buf: gzBuf });
            }
            sendGzip(gzBuf);
          });
        });
      });
    });

    app.use(
      express.static(distDir, {
        maxAge: '1d',
        setHeaders: (res, filePath) => {
          if (filePath.includes(`${path.sep}assets${path.sep}`)) {
            res.setHeader('Cache-Control', 'public, max-age=31536000, immutable');
          } else if (filePath.endsWith('.html')) {
            res.setHeader('Cache-Control', 'no-cache');
          }
        },
      }),
    );
    app.use((_req, res) => {
      res.setHeader('Cache-Control', 'no-cache');
      res.sendFile(path.join(distDir, 'index.html'));
    });
  } else {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`Nexora server running on http://0.0.0.0:${PORT}`);
  });
}

startServer();
