import assert from 'node:assert/strict';
import { readFile, readdir } from 'node:fs/promises';

const homepage = await readFile(new URL('../dist/index.html', import.meta.url), 'utf8');
const head = homepage.slice(0, homepage.indexOf('</head>'));
const campusPhoto = homepage.match(/<img\b[^>]*\balt="Universitas Andalas rectorate building"[^>]*>/i)?.[0];
assert.ok(campusPhoto, 'Homepage must render the education photograph');
assert.match(campusPhoto, /\bloading="lazy"/, 'Keep the campus photo lazy by default on narrow screens');
const campusSrc = campusPhoto.match(/\bsrc="([^"]+)"/)?.[1];
assert.ok([...head.matchAll(/<link\b[^>]*\brel="preload"[^>]*>/g)].some(([link]) =>
    campusSrc && link.includes(`href="${campusSrc}"`) && link.includes('fetchpriority="high"') && link.includes('media=')
), 'The desktop photo preload must be in the document head and match the rendered image');
assert.match(homepage, /<iframe\b[^>]*\bsrc=["']?\/vendor\/chrome-dino\/game\.html(?:["'\s>])/i, 'Homepage must render the Dino game');
assert.match(homepage, /take a break\./i, 'Dino heading must be present');
assert.match(homepage, /href="https:\/\/github\.com\/wayou\/t-rex-runner"/, 'Dino source link must be present');
assert.doesNotMatch(homepage, /data-arcade-select|vendor\/pixel-arcade\//, 'Homepage arcade must contain only Dino');
assert.ok(!(await readdir(new URL('../dist/vendor/', import.meta.url))).includes('pixel-arcade'),
    'Removed arcade assets must be absent from the build');
assert.doesNotMatch(homepage, /data-project-carousel-template|project-carousel-panel|Selected projects carousel/i, 'Legacy carousel must not be rendered or injected');
const game = await readFile(new URL('../dist/vendor/chrome-dino/game.html', import.meta.url), 'utf8');
assert.match(game, /runner\.js/, 'Dino runner must be included in the game page');
for (const asset of ['runner.js', 'theme.js', 'game.css', 'sprite-1x.png', 'sprite-2x.png', 'LICENSE', 'CHROMIUM-LICENSE']) {
    const content = await readFile(new URL('../dist/vendor/chrome-dino/' + asset, import.meta.url));
    assert.ok(content.length > 0, 'Missing Dino asset: ' + asset);
}
console.log('Homepage Dino integration verified: iframe, assets, and no legacy carousel.');

const searchIndex = JSON.parse(await readFile(new URL('../dist/search-index.json', import.meta.url), 'utf8'));
assert.ok(Array.isArray(searchIndex.entries), 'Search index must contain entries');
assert.equal(searchIndex.count, searchIndex.entries.length);
assert.ok(searchIndex.entries.some(entry => entry.kind === 'page' && entry.href === '/'), 'Overview must be searchable');
assert.ok(searchIndex.entries.some(entry => entry.kind === 'page' && entry.href === '/blog/'), 'Blog index must be searchable');
assert.ok(searchIndex.entries.some(entry => entry.kind === 'blog'), 'Published blog posts must be searchable');
for (const entry of searchIndex.entries) {
    assert.ok(['page', 'blog'].includes(entry.kind), 'Unexpected search entry kind: ' + entry.kind);
    assert.ok(entry.title && entry.description && entry.searchText, 'Incomplete search metadata');
    assert.match(entry.href, /^\/(?!\/)/, 'Search links must be internal');
}
assert.match(homepage, /placeholder="Search pages and blog\.\.\."/i, 'Search dialog copy must describe supported content');
console.log('Search verified: internal pages and published blog posts only.');

const beaconSource = 'https://static.cloudflareinsights.com/beacon.min.js';
const expectedBeaconToken = 'ad51e9a46d3546f8826e8bef1f015fe1';
for (const entry of searchIndex.entries) {
    const htmlPath = entry.href === '/' ? 'index.html' : entry.href.replace(/^\//, '').replace(/\/?$/, '/') + 'index.html';
    const html = await readFile(new URL('../dist/' + htmlPath, import.meta.url), 'utf8');
    const beacons = [...html.matchAll(/<script\b[^>]*\bdata-cf-beacon\s*=[^>]*>/gi)];
    assert.equal(beacons.length, 1, 'Expected exactly one analytics beacon: ' + entry.href);
    assert.ok(beacons[0][0].includes(beaconSource) && beacons[0][0].includes(expectedBeaconToken), 'Incorrect analytics beacon: ' + entry.href);
    assert.equal([...html.matchAll(/<div\b[^>]*\bdata-portfolio-share-dialog\b/g)].length, 1,
        'Expected one shared engagement dialog: ' + entry.href);
    assert.doesNotMatch(html, /<script\b[^>]*\bdata-root-id="engage-|\bdata-share-dialog\b/,
        'Legacy engagement script or dialog found: ' + entry.href);
    assert.equal([...html.matchAll(/\bdata-track-view="true"/g)].length, entry.kind === 'blog' ? 1 : 0,
        'Only article pages should declare a view-tracking engagement surface: ' + entry.href);
}
console.log('Cloudflare Web Analytics verified on all indexed pages.');
console.log('Shared engagement dialog and article-only view tracking verified.');
