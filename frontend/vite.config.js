import { defineConfig } from 'vite';
import vue from '@vitejs/plugin-vue';
import { fileURLToPath, URL } from 'node:url';
import { readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';

// Inline tout le CSS dans index.html pour que les styles s'appliquent toujours (pas de requête /assets/ séparée)
function inlineCss() {
  let outDir = 'dist';
  return {
    name: 'inline-css',
    configResolved(config) {
      outDir = join(config.root, config.build.outDir);
    },
    closeBundle() {
      const indexPath = join(outDir, 'index.html');
      let html = readFileSync(indexPath, 'utf-8');
      const linkRegex = /<link[^>]+rel=["']stylesheet["'][^>]+href=["']([^"']+)["'][^>]*>/gi;
      let match;
      const toReplace = [];
      while ((match = linkRegex.exec(html)) !== null) {
        const href = match[0].match(/href=["']([^"']+)["']/i)?.[1] || '';
        const pathMatch = href.match(/\/assets\/(.+)$/);
        if (pathMatch) {
          const cssPath = join(outDir, 'assets', pathMatch[1]);
          try {
            let css = readFileSync(cssPath, 'utf-8');
            css = css.replace(/<\/style>/gi, '\uFF1C/style>'); // U+FF1C = < pleine largeur, évite fermeture prématurée en HTML
            toReplace.push({ from: match[0], to: `<style>${css}</style>` });
          } catch (_) {}
        }
      }
      toReplace.forEach(({ from, to }) => {
        html = html.replace(from, to);
      });
      writeFileSync(indexPath, html);
    },
  };
}

// Retire crossorigin sur le script pour éviter blocage CORS
function removeCrossorigin() {
  return {
    name: 'remove-crossorigin',
    transformIndexHtml: { order: 'post', handler(html) { return html.replace(/\s+crossorigin\s*/g, ' '); } },
  };
}

export default defineConfig({
  base: '/',
  plugins: [vue(), inlineCss(), removeCrossorigin()],
  resolve: {
    alias: {
      '@': fileURLToPath(new URL('./src', import.meta.url)),
    },
  },
  server: {
    host: '0.0.0.0',
    port: 5173,
  },
  preview: {
    host: '0.0.0.0',
    port: 5173,
    allowedHosts: ['goodholding.goodloss.fr'],
  },
});
