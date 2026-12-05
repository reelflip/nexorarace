import tailwindcss from '@tailwindcss/vite';
import react from '@vitejs/plugin-react';
import fs from 'fs';
import path from 'path';
import {defineConfig} from 'vite';
import {applySeoSubpageToHtml, findSeoPageByPath, SEO_SUBPAGES} from './seo-pages';

const ROOT_DIR = import.meta.dirname;
const PRODUCTION_ORIGIN = 'https://www.nexorarush.com';

function resolveConfiguredAppOrigin(): string {
  const raw = process.env.APP_URL?.trim();
  if (!raw || raw === 'MY_APP_URL') return '';
  try {
    return new URL(raw).origin;
  } catch {
    return raw.replace(/\/+$/, '');
  }
}

function seoMetaPlugin() {
  const configuredOrigin = resolveConfiguredAppOrigin();

  return {
    name: 'nexora-seo-meta',
    transformIndexHtml(html: string, ctx?: { originalUrl?: string }) {
      const origin = configuredOrigin || PRODUCTION_ORIGIN;
      let out = html
        .replace(
          '<!-- canonical-url-placeholder -->',
          `<link rel="canonical" href="${origin}/" />`,
        )
        .replace('<meta property="og:url" content="/" />', `<meta property="og:url" content="${origin}/" />`)
        .replace(
          '<meta property="og:image" content="/og-cover.jpg" />',
          `<meta property="og:image" content="${origin}/og-cover.jpg" />`,
        )
        .replace(
          '<meta name="twitter:image" content="/og-cover.jpg" />',
          `<meta name="twitter:image" content="${origin}/og-cover.jpg" />`,
        );

      const reqPath = (ctx?.originalUrl || '/').split('?')[0];
      const subpage = findSeoPageByPath(reqPath);
      if (subpage) {
        out = applySeoSubpageToHtml(out, subpage, origin);
      }
      return out;
    },
    configureServer(server: {
      middlewares: {
        use: (
          path: string,
          handler: (
            req: { headers: Record<string, string | string[] | undefined> },
            res: { setHeader: (k: string, v: string) => void; end: (body: string) => void },
          ) => void,
        ) => void;
      };
    }) {
      server.middlewares.use('/robots.txt', (req, res) => {
        const host = typeof req.headers.host === 'string' ? req.headers.host : 'localhost:3000';
        const proto = req.headers['x-forwarded-proto'] === 'https' ? 'https' : 'http';
        const origin = configuredOrigin || `${proto}://${host}`;
        res.setHeader('Content-Type', 'text/plain; charset=utf-8');
        res.end(`User-agent: *\nAllow: /\n\nSitemap: ${origin}/sitemap.xml\n`);
      });

      server.middlewares.use('/sitemap.xml', (req, res) => {
        const host = typeof req.headers.host === 'string' ? req.headers.host : 'localhost:3000';
        const proto = req.headers['x-forwarded-proto'] === 'https' ? 'https' : 'http';
        const origin = configuredOrigin || `${proto}://${host}`;
        const rawXml = fs.readFileSync(path.resolve(ROOT_DIR, 'public/sitemap.xml'), 'utf8');
        res.setHeader('Content-Type', 'application/xml; charset=utf-8');
        res.end(rawXml.replaceAll('__APP_ORIGIN__', origin));
      });
    },
    writeBundle() {
      const origin = configuredOrigin || PRODUCTION_ORIGIN;
      const distDir = path.resolve(ROOT_DIR, 'dist');
      const distIndexPath = path.join(distDir, 'index.html');
      const distSitemap = path.join(distDir, 'sitemap.xml');
      const distRobots = path.join(distDir, 'robots.txt');

      if (fs.existsSync(distIndexPath)) {
        const builtIndexHtml = fs.readFileSync(distIndexPath, 'utf8');
        for (const page of SEO_SUBPAGES) {
          const pageDir = path.join(distDir, page.slug);
          fs.mkdirSync(pageDir, {recursive: true});
          fs.writeFileSync(
            path.join(pageDir, 'index.html'),
            applySeoSubpageToHtml(builtIndexHtml, page, origin),
          );
        }
      }

      if (fs.existsSync(distSitemap)) {
        const raw = fs.readFileSync(distSitemap, 'utf8');
        fs.writeFileSync(distSitemap, raw.replaceAll('__APP_ORIGIN__', origin));
      }
      if (fs.existsSync(distRobots)) {
        fs.writeFileSync(
          distRobots,
          `User-agent: *\nAllow: /\n\nSitemap: ${origin}/sitemap.xml\n`,
        );
      }
    },
  };
}

export default defineConfig(() => {
  return {
    plugins: [react(), tailwindcss(), seoMetaPlugin()],
    resolve: {
      alias: {
        '@': path.resolve(ROOT_DIR, '.'),
      },
    },
    server: {
      // HMR is disabled in AI Studio via DISABLE_HMR env var.
      // Do not modify—file watching is disabled to prevent flickering during agent edits.
      hmr: process.env.DISABLE_HMR !== 'true',
      // Disable file watching when DISABLE_HMR is true to save CPU during agent edits.
      watch: process.env.DISABLE_HMR === 'true' ? null : {},
    },
  };
});
