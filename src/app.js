import http from 'node:http';
import fs from 'node:fs/promises';
import path from 'node:path';
import { DuplicateGuard } from './utils/dedupe.js';
import { createComposioSheetsService } from './services/composioSheets.js';
import { createRegistroHandler } from './routes/registro.js';

const MIME_TYPES = {
  '.html': 'text/html; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.js': 'application/javascript; charset=utf-8',
  '.json': 'application/json; charset=utf-8',
  '.svg': 'image/svg+xml',
  '.png': 'image/png',
  '.jpg': 'image/jpeg',
  '.jpeg': 'image/jpeg',
  '.webp': 'image/webp',
  '.ico': 'image/x-icon',
};

const MAX_BODY_BYTES = 32 * 1024;

function applySecurityHeaders(res) {
  res.setHeader('X-Content-Type-Options', 'nosniff');
  res.setHeader('X-Frame-Options', 'DENY');
  res.setHeader('Referrer-Policy', 'strict-origin-when-cross-origin');
  res.setHeader('Permissions-Policy', 'camera=(), microphone=(), geolocation=()');
  res.setHeader(
    'Content-Security-Policy',
    [
      "default-src 'self'",
      "script-src 'self'",
      "style-src 'self' https://fonts.googleapis.com",
      "font-src 'self' https://fonts.gstatic.com",
      "img-src 'self' data:",
      "connect-src 'self'",
      "frame-ancestors 'none'",
      "base-uri 'self'",
      "form-action 'self'",
    ].join('; ')
  );
}

function createRateLimiter({ windowMs = 15 * 60 * 1000, maxRequests = 25 } = {}) {
  const hits = new Map();

  return function isAllowed(ip) {
    const now = Date.now();
    const record = hits.get(ip);
    if (!record || now - record.windowStart > windowMs) {
      hits.set(ip, { windowStart: now, count: 1 });
      return true;
    }
    record.count += 1;
    return record.count <= maxRequests;
  };
}

function readJsonBody(req) {
  return new Promise((resolve, reject) => {
    let size = 0;
    const chunks = [];

    req.on('data', (chunk) => {
      size += chunk.length;
      if (size > MAX_BODY_BYTES) {
        reject(Object.assign(new Error('Payload too large'), { statusCode: 413 }));
        req.destroy();
        return;
      }
      chunks.push(chunk);
    });

    req.on('end', () => {
      if (chunks.length === 0) {
        resolve({});
        return;
      }
      try {
        const raw = Buffer.concat(chunks).toString('utf8');
        resolve(JSON.parse(raw));
      } catch {
        reject(Object.assign(new Error('Invalid JSON'), { statusCode: 400 }));
      }
    });

    req.on('error', (err) => reject(err));
  });
}

export function createApp({
  config,
  publicDir = path.resolve(process.cwd(), 'public'),
  sheetsService = createComposioSheetsService(config),
  duplicateGuard = new DuplicateGuard(),
  enableRateLimit = true,
} = {}) {
  const handleRegistro = createRegistroHandler({ sheetsService, duplicateGuard });
  const checkRateLimit = createRateLimiter();

  return http.createServer(async (req, res) => {
    applySecurityHeaders(res);

    res.json = (statusCode, data) => {
      const body = JSON.stringify(data);
      res.writeHead(statusCode, {
        'Content-Type': 'application/json; charset=utf-8',
        'Cache-Control': 'no-store',
      });
      res.end(body);
    };

    const reqUrl = new URL(req.url || '/', `http://${req.headers.host || 'localhost'}`);
    const pathname = reqUrl.pathname;

    if (config.allowedOrigin && req.headers.origin) {
      if (req.headers.origin === config.allowedOrigin) {
        res.setHeader('Access-Control-Allow-Origin', config.allowedOrigin);
        res.setHeader('Vary', 'Origin');
      }
    }

    if (req.method === 'OPTIONS' && pathname.startsWith('/api/')) {
      res.setHeader('Access-Control-Allow-Methods', 'GET, POST, OPTIONS');
      res.setHeader('Access-Control-Allow-Headers', 'Content-Type');
      res.writeHead(204);
      res.end();
      return;
    }

    if (req.method === 'GET' && pathname === '/api/health') {
      return res.json(200, {
        ok: true,
        service: 'papat-asys-poly-landing',
        readyForLiveWrites: sheetsService.isReady(),
        configured: {
          composioApiKey: Boolean(config.composioApiKey),
          connectedAccountId: config.composioConnectedAccountId || null,
          spreadsheetId: Boolean(config.spreadsheetId),
          sheetTabName: config.sheetTabName,
        },
      });
    }

    if (req.method === 'POST' && pathname === '/api/registro') {
      const clientIp =
        req.headers['x-forwarded-for']?.toString().split(',')[0].trim() ||
        req.socket.remoteAddress ||
        'unknown';

      if (enableRateLimit && !checkRateLimit(clientIp)) {
        return res.json(429, {
          ok: false,
          code: 'RATE_LIMITED',
          message:
            'Has enviado demasiadas solicitudes en poco tiempo. Espera unos minutos o contáctanos por WhatsApp.',
        });
      }

      const contentType = String(req.headers['content-type'] || '').toLowerCase();
      if (!contentType.includes('application/json')) {
        return res.json(415, {
          ok: false,
          code: 'UNSUPPORTED_MEDIA_TYPE',
          message: 'El envío debe realizarse en formato application/json.',
        });
      }

      let body;
      try {
        body = await readJsonBody(req);
      } catch (err) {
        const status = err.statusCode || 400;
        return res.json(status, {
          ok: false,
          code: status === 413 ? 'PAYLOAD_TOO_LARGE' : 'INVALID_JSON',
          message:
            status === 413
              ? 'La solicitud excede el tamaño permitido.'
              : 'El formato de los datos enviados no es válido.',
        });
      }

      return handleRegistro(req, res, body);
    }

    if (req.method !== 'GET' && req.method !== 'HEAD') {
      return res.json(405, { ok: false, message: 'Método no permitido.' });
    }

    const relativePath = pathname === '/' ? 'index.html' : pathname.replace(/^\/+/, '');
    const resolvedPublic = path.resolve(publicDir);
    const targetPath = path.resolve(resolvedPublic, relativePath);

    if (!targetPath.startsWith(resolvedPublic + path.sep) && targetPath !== resolvedPublic) {
      res.writeHead(403, { 'Content-Type': 'text/plain; charset=utf-8' });
      res.end('Forbidden');
      return;
    }

    try {
      const stat = await fs.stat(targetPath);
      if (stat.isDirectory()) {
        res.writeHead(404, { 'Content-Type': 'text/plain; charset=utf-8' });
        res.end('Not Found');
        return;
      }

      const ext = path.extname(targetPath).toLowerCase();
      const contentType = MIME_TYPES[ext] || 'application/octet-stream';
      const fileContent = await fs.readFile(targetPath);

      res.writeHead(200, {
        'Content-Type': contentType,
        'Cache-Control': ext === '.html' ? 'no-cache' : 'public, max-age=3600',
      });
      res.end(req.method === 'HEAD' ? undefined : fileContent);
    } catch {
      res.writeHead(404, { 'Content-Type': 'text/plain; charset=utf-8' });
      res.end('Recurso no encontrado');
    }
  });
}
