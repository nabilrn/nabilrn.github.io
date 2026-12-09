import { access, copyFile, readFile, readdir, stat } from 'node:fs/promises';
import { join } from 'node:path';

const root = 'dist';
const maxBytes = 25 * 1024 * 1024;
const maxFiles = 20000;

// Cloudflare requires a root 404.html for its SSG not-found handling.
// Preserve the original /404/ route if Astro emits directory-format HTML.
try {
  await access(join(root, '404.html'));
} catch {
  await copyFile(join(root, '404', 'index.html'), join(root, '404.html'));
}

for (const path of ['index.html', 'blog/index.html', '404.html', 'sitemap.xml', 'search-index.json']) {
  await access(join(root, path));
}

const headers = await readFile(join(root, '_headers'), 'utf8');
if (!headers.includes('X-Content-Type-Options: nosniff') ||
    !headers.includes('X-Frame-Options: SAMEORIGIN') ||
    !/\/assets\/\*\s+Cache-Control: public, max-age=31536000, immutable/.test(headers)) {
  throw new Error('Cloudflare security/cache headers missing');
}

const bundledAssets = await readdir(join(root, 'assets'), { withFileTypes: true });
if (!bundledAssets.some(entry => entry.isFile() && /\.[a-zA-Z0-9_-]{8}\.(?:js|css|woff2)$/.test(entry.name))) {
  throw new Error('Missing fingerprinted assets in configured Astro build directory');
}

let files = 0;
let largest = { path: '', size: 0 };
async function walk(dir) {
  for (const entry of await readdir(dir, { withFileTypes: true })) {
    const path = join(dir, entry.name);
    if (entry.isDirectory()) {
      await walk(path);
      continue;
    }
    if (!entry.isFile()) throw new Error('Unexpected non-file asset: ' + path);
    const { size } = await stat(path);
    if (size > maxBytes) throw new Error('Cloudflare asset exceeds 25 MiB: ' + path);
    files++;
    if (size > largest.size) largest = { path, size };
  }
}
await walk(root);
if (files > maxFiles) throw new Error('Cloudflare Free asset count exceeded: ' + files);
console.log('Verified ' + files + ' static assets; largest: ' + largest.path + ' (' + largest.size + ' bytes)');
