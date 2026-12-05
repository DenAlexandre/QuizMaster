// Serveur statique minimaliste, zéro dépendance (pas de nginx).
// Sert le dossier STATIC_DIR sur le port PORT, avec repli SPA sur index.html.
const http = require('http');
const fs = require('fs');
const path = require('path');

const ROOT = path.resolve(process.env.STATIC_DIR || '/srv');
const PORT = parseInt(process.env.PORT || '8080', 10);

const TYPES = {
  '.html': 'text/html; charset=utf-8',
  '.js': 'application/javascript; charset=utf-8',
  '.mjs': 'application/javascript; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.json': 'application/json; charset=utf-8',
  '.map': 'application/json; charset=utf-8',
  '.ico': 'image/x-icon',
  '.png': 'image/png',
  '.jpg': 'image/jpeg',
  '.jpeg': 'image/jpeg',
  '.gif': 'image/gif',
  '.svg': 'image/svg+xml',
  '.webp': 'image/webp',
  '.woff': 'font/woff',
  '.woff2': 'font/woff2',
  '.ttf': 'font/ttf',
  '.txt': 'text/plain; charset=utf-8',
};

function send(res, status, body, type) {
  res.writeHead(status, { 'Content-Type': type || 'text/plain; charset=utf-8' });
  res.end(body);
}

const server = http.createServer((req, res) => {
  let urlPath = decodeURIComponent((req.url || '/').split('?')[0]);
  if (urlPath.endsWith('/')) urlPath += 'index.html';

  // Empêche le path traversal : on reste sous ROOT.
  const filePath = path.join(ROOT, path.normalize(urlPath));
  if (!filePath.startsWith(ROOT)) return send(res, 403, 'Forbidden');

  fs.readFile(filePath, (err, data) => {
    if (!err) {
      const ext = path.extname(filePath).toLowerCase();
      return send(res, 200, data, TYPES[ext] || 'application/octet-stream');
    }
    // Repli SPA : index.html
    fs.readFile(path.join(ROOT, 'index.html'), (e2, idx) => {
      if (e2) return send(res, 404, 'Not found');
      send(res, 200, idx, TYPES['.html']);
    });
  });
});

server.listen(PORT, '0.0.0.0', () =>
  console.log(`🖥️  Static server sur :${PORT} (${ROOT})`),
);
