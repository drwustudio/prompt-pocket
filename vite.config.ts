import { createHash } from 'node:crypto';
import { readFileSync } from 'node:fs';
import react from '@vitejs/plugin-react';
import { defineConfig, type Plugin } from 'vite';

const CSP =
  "default-src 'self'; img-src 'self' blob: data:; style-src 'self' 'unsafe-inline'; object-src 'none'; base-uri 'self'; form-action 'self'";

/** 只在正式建置時加入 CSP（開發伺服器需要 inline script），並產生離線用的 sw.js。 */
function offlineAndCsp(): Plugin {
  return {
    name: 'offline-and-csp',
    apply: 'build',
    transformIndexHtml: () => [
      { tag: 'meta', attrs: { 'http-equiv': 'Content-Security-Policy', content: CSP }, injectTo: 'head-prepend' },
    ],
    generateBundle(_, bundle) {
      const files = [
        './',
        ...Object.keys(bundle).filter((f) => f !== 'index.html').map((f) => `./${f}`),
        './manifest.webmanifest',
        './icon-v2-192.png',
      ];
      const template = readFileSync('src/app/sw.template.js', 'utf8');
      const version = createHash('sha256').update(files.join() + template).digest('hex').slice(0, 10);
      this.emitFile({
        type: 'asset',
        fileName: 'sw.js',
        source: template.replace('__VERSION__', version).replace('__FILES__', JSON.stringify(files)),
      });
    },
  };
}

// 設定頁顯示的版本號：建置當下的台灣時間。
const BUILD = new Date().toLocaleString('sv-SE', { timeZone: 'Asia/Taipei' }).slice(5, 16);

export default defineConfig({ base: './', define: { __BUILD__: JSON.stringify(BUILD) }, plugins: [react(), offlineAndCsp()] });
