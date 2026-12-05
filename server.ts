import express, { type Request, type Response } from 'express';
import path from 'path';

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
    app.use(express.static(distDir));
    app.use((_req, res) => {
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
