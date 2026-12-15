import fs from 'node:fs';
import http from 'node:http';
import net from 'node:net';
import path from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';

const ROOT_DIR = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');

const MIME_TYPES = {
  '.html': 'text/html; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.js': 'application/javascript; charset=utf-8',
  '.json': 'application/json; charset=utf-8',
  '.png': 'image/png',
  '.jpg': 'image/jpeg',
  '.jpeg': 'image/jpeg',
  '.svg': 'image/svg+xml',
  '.webp': 'image/webp',
  '.ico': 'image/x-icon',
  '.mp4': 'video/mp4',
  '.webm': 'video/webm',
  '.woff2': 'font/woff2',
};

function serveRootStaticFile(pathname, res) {
  // On n'autorise que la racine (index.html) et les assets du dossier /shared/ (et /assets/ si tu ajoutes tes vidéos)
  let relativePath = null;
  if (pathname === '/') {
    relativePath = 'index.html';
  } else if (pathname.startsWith('/shared/') || pathname.startsWith('/assets/')) {
    relativePath = pathname.slice(1);
  } else {
    return false;
  }

  const resolvedPath = path.resolve(ROOT_DIR, relativePath);

  // Sécurité : empêche la traversée de répertoires (../)
  if (!resolvedPath.startsWith(ROOT_DIR)) {
    return false;
  }

  if (!fs.existsSync(resolvedPath) || fs.statSync(resolvedPath).isDirectory()) {
    return false;
  }

  const ext = path.extname(resolvedPath).toLowerCase();
  const contentType = MIME_TYPES[ext] || 'application/octet-stream';
  const content = fs.readFileSync(resolvedPath);

  res.writeHead(200, {
    'Content-Type': contentType,
    'Content-Length': content.length,
  });
  res.end(content);
  return true;
}

function loadRootApiUrl() {
  if (process.env.VITE_API_URL) {
    return process.env.VITE_API_URL;
  }

  for (const filename of ['.env.development.local', '.env.development.development.local', '.env.development', '.env.development.development']) {
    const filePath = path.join(ROOT_DIR, filename);
    if (!fs.existsSync(filePath)) continue;
    const lines = fs.readFileSync(filePath, 'utf8').split(/\r?\n/);
    for (const line of lines) {
      const trimmed = line.trim();
      if (!trimmed || trimmed.startsWith('#')) continue;
      const match = trimmed.match(/^VITE_API_URL\s*=\s*(.*)$/);
      if (match) {
        return match[1].trim().replace(/^['"]|['"]$/g, '');
      }
    }
  }

  return '';
}

function resolveBackendEndpoint() {
  const raw = loadRootApiUrl();
  if (raw && /^https?:\/\//i.test(raw)) {
    try {
      const parsed = new URL(raw);
      return {
        host: parsed.hostname === 'localhost' ? '127.0.0.1' : parsed.hostname,
        port: Number(parsed.port || (parsed.protocol === 'https:' ? 443 : 80)),
      };
    } catch {
      // fallback ci-dessous
    }
  }
  return { host: '127.0.0.1', port: 8000 };
}

const BACKEND_TARGET = resolveBackendEndpoint();

export const PROXY_PORT = Number(process.env.PROXY_PORT || process.env.PORT || 3000);

export const ROUTES = [
  {
    name: 'mobius-auth',
    prefix: '/auth',
    host: 'localhost',
    port: 5173,
    redirectBare: true,
  },
  {
    name: 'mobius-studio',
    prefix: '/studio',
    host: 'localhost',
    port: 5174,
    redirectBare: true,
  },
  {
    name: 'mobius-project',
    prefix: '/project',
    host: 'localhost',
    port: 5175,
    redirectBare: true,
  },
  {
    name: 'mobius-back (api)',
    prefix: '/api',
    host: BACKEND_TARGET.host,
    port: BACKEND_TARGET.port,
    redirectBare: false,
  },
  {
    name: 'mobius-back (sanctum)',
    prefix: '/sanctum',
    host: BACKEND_TARGET.host,
    port: BACKEND_TARGET.port,
    redirectBare: false,
  },
  {
    name: 'mobius-back (cdn)',
    prefix: '/cdn',
    host: BACKEND_TARGET.host,
    port: BACKEND_TARGET.port,
    redirectBare: false,
  },
];

function matchRoute(pathname) {
  for (const route of ROUTES) {
    if (pathname === route.prefix || pathname.startsWith(`${route.prefix}/`)) {
      return route;
    }
  }
  return null;
}

export function startProxy(port = PROXY_PORT) {
  const server = http.createServer((req, res) => {
    const rawUrl = req.url || '/';
    const qIndex = rawUrl.indexOf('?');
    const pathname = qIndex === -1 ? rawUrl : rawUrl.slice(0, qIndex);
    const search = qIndex === -1 ? '' : rawUrl.slice(qIndex);

    const route = matchRoute(pathname);
    if (!route) {
      if (serveRootStaticFile(pathname, res)) {
        return;
      }
      res.writeHead(404, { 'Content-Type': 'text/plain; charset=utf-8' });
      res.end(`Aucune route configurée sur le proxy pour "${pathname}". Essayez /, /project/, /auth/ ou /studio/.`);
      return;
    }

    if (route.redirectBare && pathname === route.prefix) {
      res.writeHead(302, { Location: `${route.prefix}/${search}` });
      res.end();
      return;
    }

    const upstreamOrigin = `http://${route.host}:${route.port}`;
    const proxyReq = http.request(
        {
          hostname: route.host,
          port: route.port,
          method: req.method,
          path: rawUrl,
          headers: {
            ...req.headers,
            host: `${route.host}:${route.port}`,
            'x-forwarded-host': req.headers.host || `localhost:${port}`,
            'x-forwarded-proto': 'http',
            'x-forwarded-for': req.socket.remoteAddress || '127.0.0.1',
          },
        },
        (proxyRes) => {
          const headers = { ...proxyRes.headers };
          if (typeof headers.location === 'string' && headers.location.startsWith(upstreamOrigin)) {
            headers.location = headers.location.slice(upstreamOrigin.length) || '/';
          }
          res.writeHead(proxyRes.statusCode || 502, headers);
          proxyRes.pipe(res);
        }
    );

    proxyReq.on('error', (err) => {
      if (res.headersSent) {
        res.end();
        return;
      }
      const wantsJson =
          route.prefix === '/api' || (req.headers.accept && req.headers.accept.includes('application/json'));
      if (wantsJson) {
        const payload = JSON.stringify({
          success: false,
          message: `Service ${route.name} (${route.host}:${route.port}) injoignable (${err.code || err.message}).`,
        });
        res.writeHead(502, { 'Content-Type': 'application/json; charset=utf-8' });
        res.end(payload);
      } else {
        res.writeHead(502, { 'Content-Type': 'text/plain; charset=utf-8' });
        res.end(
            `502 Bad Gateway — ${route.name} (${route.host}:${route.port}) n'est pas encore démarré (${err.code || err.message}).`
        );
      }
    });

    req.pipe(proxyReq);
  });

  server.on('upgrade', (req, clientSocket, head) => {
    clientSocket.on('error', () => {});
    const rawUrl = req.url || '/';
    const pathname = rawUrl.split('?')[0];
    const route = matchRoute(pathname);

    if (!route) {
      clientSocket.destroy();
      return;
    }

    const upstream = net.connect({ host: route.host, port: route.port }, () => {
      upstream.setNoDelay(true);
      clientSocket.setNoDelay(true);

      const headers = {
        ...req.headers,
        host: `${route.host}:${route.port}`,
        'x-forwarded-host': req.headers.host || `localhost:${port}`,
        'x-forwarded-proto': 'ws',
      };

      let rawReq = `${req.method || 'GET'} ${rawUrl} HTTP/${req.httpVersion}\r\n`;
      for (const [key, value] of Object.entries(headers)) {
        if (value === undefined) continue;
        if (Array.isArray(value)) {
          for (const v of value) rawReq += `${key}: ${v}\r\n`;
        } else {
          rawReq += `${key}: ${value}\r\n`;
        }
      }
      rawReq += '\r\n';

      upstream.write(rawReq);
      if (head && head.length > 0) {
        upstream.write(head);
      }

      upstream.pipe(clientSocket);
      clientSocket.pipe(upstream);
    });

    upstream.on('error', () => {
      clientSocket.destroy();
    });
  });

  return new Promise((resolve, reject) => {
    server.once('error', reject);
    server.listen(port, () => {
      console.log(`\x1b[32m[proxy]\x1b[0m Mobius Dev Proxy actif sur \x1b[1mhttp://localhost:${port}\x1b[0m`);
      console.log(`        ├─ \x1b[37mhttp://localhost:${port}/\x1b[0m         → index.html (racine)`);
      console.log(`        ├─ \x1b[36mhttp://localhost:${port}/project/\x1b[0m → mobius-project (:5175)`);
      console.log(`        ├─ \x1b[35mhttp://localhost:${port}/auth/\x1b[0m    → mobius-auth    (:5173)`);
      console.log(`        ├─ \x1b[33mhttp://localhost:${port}/studio/\x1b[0m  → mobius-studio  (:5174)`);
      console.log(`        └─ \x1b[90mhttp://localhost:${port}/api\x1b[0m      → mobius-back    (${BACKEND_TARGET.host}:${BACKEND_TARGET.port})`);
      resolve(server);
    });
  });
}

if (process.argv[1] && import.meta.url === pathToFileURL(path.resolve(process.argv[1])).href) {
  startProxy().catch((err) => {
    console.error(`\x1b[31m[proxy]\x1b[0m Impossible de démarrer sur le port ${PROXY_PORT}:`, err.message);
    process.exit(1);
  });
}