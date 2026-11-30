import { createServer } from 'node:http';
import { access } from 'node:fs/promises';
import { resolve } from 'node:path';
import sirv from 'sirv';

const directory = resolve(import.meta.dirname, '../dist');
const port = Number(process.env.PORT ?? 10000);

if (!Number.isInteger(port) || port < 1 || port > 65535) {
  throw new Error('PORT debe ser un número entero entre 1 y 65535.');
}

await access(resolve(directory, 'index.html')).catch(() => {
  throw new Error('Falta dist/index.html. Ejecuta npm run build antes de npm start.');
});

const assets = sirv(directory, {
  etag: true,
  setHeaders(response, pathname) {
    response.setHeader('Cache-Control', pathname.startsWith('/assets/')
      ? 'public, max-age=31536000, immutable'
      : 'no-cache');
  },
});

const server = createServer((request, response) => {
  response.setHeader('X-Content-Type-Options', 'nosniff');

  if (request.method !== 'GET' && request.method !== 'HEAD') {
    response.writeHead(405, { Allow: 'GET, HEAD' });
    response.end();
    return;
  }

  if (request.url.split('?')[0] === '/healthz') {
    response.writeHead(200, {
      'Content-Type': 'text/plain; charset=utf-8',
      'Cache-Control': 'no-store',
    });
    response.end('OK');
    return;
  }

  assets(request, response, () => {
    response.writeHead(404, { 'Content-Type': 'text/plain; charset=utf-8' });
    response.end('No encontrado');
  });
});

server.listen(port, '0.0.0.0', () => {
  console.log(`Aetheria lista en http://0.0.0.0:${port}`);
});

function shutdown() {
  server.close();
  setTimeout(() => server.closeAllConnections(), 10000).unref();
}

process.once('SIGTERM', shutdown);
process.once('SIGINT', shutdown);
