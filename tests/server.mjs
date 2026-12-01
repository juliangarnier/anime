// Serves the repo for the browser test suites as the files are, so tests/index.html resolves three with
// its import map.
//
//   npm run test:browser   # opens tests/index.html, reloads it after each change in dist/modules or tests

import http from 'node:http';
import { watch } from 'node:fs';
import { readFile } from 'node:fs/promises';
import { spawn } from 'node:child_process';
import { extname, dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const MIME = { '.js': 'text/javascript', '.mjs': 'text/javascript', '.html': 'text/html', '.css': 'text/css',
  '.json': 'application/json', '.woff2': 'font/woff2', '.png': 'image/png', '.svg': 'image/svg+xml', '.map': 'application/json' };
const RELOAD_SCRIPT = '<script>new EventSource("/reload").onmessage = () => location.reload();</script>';

/**
 * @param {{ reload?: boolean }} [options] reload makes each served page reload after a change.
 * @return {Promise<http.Server>}
 */
export async function serve({ reload = false } = {}) {
  /** @type {Set<http.ServerResponse>} */
  const pages = new Set();
  const server = http.createServer(async (req, res) => {
    const url = decodeURIComponent(req.url.split('?')[0]);
    if (url === '/reload') {
      res.writeHead(200, { 'Content-Type': 'text/event-stream' });
      pages.add(res);
      req.on('close', () => pages.delete(res));
      return;
    }
    try {
      const data = await readFile(ROOT + url);
      res.writeHead(200, { 'Content-Type': MIME[extname(url)] || 'application/octet-stream', 'Cache-Control': 'no-store' });
      res.end(reload && extname(url) === '.html' ? data + RELOAD_SCRIPT : data);
    } catch { res.writeHead(404); res.end('404 ' + req.url); }
  });
  if (reload) {
    // A rebuild writes many files, the pages reload once after the last one.
    let timeout;
    const reloadPages = (_, name) => {
      if (!/\.(js|html)$/.test(name || '')) return;
      clearTimeout(timeout);
      timeout = setTimeout(() => pages.forEach(page => page.write('data: \n\n')), 100);
    };
    watch(ROOT + '/dist/modules', { recursive: true }, reloadPages);
    watch(ROOT + '/tests', { recursive: true }, reloadPages);
  }
  await new Promise(r => server.listen(0, r));
  return server;
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  const server = await serve({ reload: true });
  const url = `http://localhost:${server.address().port}/tests/index.html`;
  console.log(url);
  // Without a browser opener, the printed url is the way in.
  spawn({ darwin: 'open', win32: 'explorer' }[process.platform] ?? 'xdg-open', [url], { stdio: 'ignore', detached: true }).on('error', () => {}).unref();
}
