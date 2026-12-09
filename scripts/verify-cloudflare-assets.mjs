import { createHash } from 'node:crypto';
import { access, copyFile, readFile, readdir, stat } from 'node:fs/promises';
import { join } from 'node:path';

const root = 'dist';
const maxBytes = 25 * 1024 * 1024;
const maxFiles = 20000;
const manifest = JSON.parse(await readFile(new URL('../docs/skill-icon-sources.json', import.meta.url), 'utf8'));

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
    !/\/assets\/\*\s+Cache-Control: public, max-age=31536000, immutable/.test(headers) ||
    !/\/icons\/\*\s+Cache-Control: public, max-age=86400, must-revalidate/.test(headers)) {
  throw new Error('Cloudflare security/cache headers missing');
}

const homepage = await readFile(join(root, 'index.html'), 'utf8');
const iconPaths = new Set(
  [...homepage.matchAll(/--skill-(?:color-)?icon:url\('([^']+)'\)/g)].map(([, path]) => path)
);
if (iconPaths.size !== Object.keys(manifest.icons).length) {
  throw new Error('Built skill icon references differ from the source manifest');
}
for (const path of iconPaths) {
  if (!/^\/icons\/(?:[a-z-]+\/)?[a-z0-9-]+\.svg$/.test(path) || !Object.hasOwn(manifest.icons, path)) {
    throw new Error('Unexpected skill icon reference: ' + path);
  }
  const svg = await readFile(join(root, path));
  const data = svg.toString('utf8').trim();
  const hash = createHash('sha256').update(svg).digest('hex');
  if (!/^<svg\b[^>]*\bviewBox="[^"]+"/.test(data) || !data.endsWith('</svg>') ||
      hash !== manifest.icons[path].sha256) {
    throw new Error('Invalid or modified skill icon: ' + path);
  }
}
for (const { licenseFile } of Object.values(manifest.libraries)) {
  await access(join(root, licenseFile));
}
await access(join(root, 'icons', 'simple-icons', 'DISCLAIMER.md'));
await access(join(root, 'icons', 'simple-icons', 'ATTRIBUTION.md'));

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
    if (/\.(?:html|css|js)$/.test(path)) {
      const contents = await readFile(path, 'utf8');
      if (/cdn\.jsdelivr\.net\/gh\/(?:simple-icons\/simple-icons|lobehub\/lobe-icons)/i.test(contents)) {
        throw new Error('Built asset still references CDN skill icons: ' + path);
      }
    }
    const { size } = await stat(path);
    if (size > maxBytes) throw new Error('Cloudflare asset exceeds 25 MiB: ' + path);
    files++;
    if (size > largest.size) largest = { path, size };
  }
}
await walk(root);
if (files > maxFiles) throw new Error('Cloudflare Free asset count exceeded: ' + files);
console.log('Verified ' + files + ' static assets; largest: ' + largest.path + ' (' + largest.size + ' bytes)');
console.log('Verified ' + iconPaths.size + ' local skill icons and vendored notices');
