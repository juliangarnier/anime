import { readdirSync } from 'node:fs';
import { sep } from 'node:path';
import { defineConfig } from 'vite';
import editor from '@animatorkit/editor/vite';

/**
 * Serves a list of every html page under the served folder at /.
 * @return {import('vite').Plugin}
 */
const pageIndex = () => ({
  name: 'page-index',
  configureServer: server => {
    server.middlewares.use((req, res, next) => {
      if (req.url !== '/') return next();
      const pages = readdirSync(server.config.root, { recursive: true, encoding: 'utf8' }).filter(file => file.endsWith('.html')).map(file => file.replaceAll(sep, '/')).sort();
      const links = pages.map(page => `<li><a href="/${page}">${page.replace(/\/?index\.html$|\.html$/, '')}</a></li>`).join('');
      res.setHeader('Content-Type', 'text/html');
      res.end(`<!DOCTYPE html><meta charset="utf-8"><title>Anime.js</title><ul>${links}</ul>`);
    });
  },
});

// npm run open:examples or open:playground, add :editor to load the Anime.js editor.
export default defineConfig(({ mode }) => ({ plugins: [pageIndex(), mode === 'editor' && editor()] }));
