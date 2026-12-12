// Serve the current checkout on its own port for screenshots and browser checks.
import {once} from 'node:events';
import fs from 'node:fs';
import http from 'node:http';
import path from 'node:path';

export const root = path.resolve(import.meta.dirname, '..');
const TYPES = {'.html': 'text/html', '.js': 'text/javascript', '.png': 'image/png', '.json': 'application/json', '.svg': 'image/svg+xml'};
const three = JSON.parse(fs.readFileSync(path.join(root, 'node_modules/three/package.json'), 'utf8'));
const cdn = `https://cdn.jsdelivr.net/npm/three@${three.version}/`;

function serve(req, res) {
  let pathname;
  try {
    pathname = decodeURIComponent(new URL(req.url, 'http://localhost').pathname);
  } catch {
    res.writeHead(400).end();
    return;
  }
  if (pathname.endsWith('/')) {
    pathname += 'index.html';
  }
  const file = path.join(root, pathname);
  if (!file.startsWith(root + path.sep) || file.includes('\0')) {
    res.writeHead(403).end();
    return;
  }
  fs.readFile(file, (err, data) => {
    if (err) {
      res.writeHead(404).end();
      return;
    }
    const ext = path.extname(file);
    // Keep the page's pinned version if the installed Three.js differs.
    if (ext === '.html') {
      data = data.toString('utf8').replaceAll(cdn, '/node_modules/three/');
    }
    res.writeHead(200, {'content-type': TYPES[ext] || 'application/octet-stream', 'cache-control': 'no-store'});
    res.end(data);
  });
}

export async function startBrowserServer() {
  const server = http.createServer(serve).listen(0, '127.0.0.1');
  await once(server, 'listening');
  return server;
}
