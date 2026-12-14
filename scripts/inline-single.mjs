// Inlines the JS and CSS emitted by vite.single.config.ts into dist-single/index.html,
// producing one file that works when opened from disk.
import { readFileSync, writeFileSync, readdirSync } from 'node:fs';
import { join } from 'node:path';

const dir = 'dist-single';
const assets = join(dir, 'assets');
let html = readFileSync(join(dir, 'index.html'), 'utf8');
const files = readdirSync(assets);

for (const f of files.filter((x) => x.endsWith('.css'))) {
  const css = readFileSync(join(assets, f), 'utf8');
  html = html.replace(new RegExp(`<link[^>]+href="\\./assets/${f.replace('.', '\\.')}"[^>]*>`), () => `<style>${css}</style>`);
}
for (const f of files.filter((x) => x.endsWith('.js'))) {
  const js = readFileSync(join(assets, f), 'utf8').replace(/<\/script/gi, '<\\/script');
  html = html.replace(new RegExp(`<script[^>]+src="\\./assets/${f.replace('.', '\\.')}"[^>]*></script>`), () => `<script type="module">${js}</script>`);
}
const favicon = readFileSync(join(dir, 'favicon.svg'), 'utf8');
html = html
  .replace(/<link rel="icon"[^>]*>/, `<link rel="icon" type="image/svg+xml" href="data:image/svg+xml,${encodeURIComponent(favicon)}" />`)
  .replace(/<link rel="manifest"[^>]*>\s*/, '')
  .replace(/<link rel="apple-touch-icon"[^>]*>\s*/, '');
if (/src="\.\/assets\//.test(html) || /href="\.\/assets\//.test(html)) throw new Error('Some assets were not inlined');
writeFileSync(join(dir, 'index.html'), html);
console.log(`dist-single/index.html: ${(html.length / 1024).toFixed(0)} KB`);
