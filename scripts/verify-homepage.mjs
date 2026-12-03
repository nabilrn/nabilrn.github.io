import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';

const homepage = await readFile(new URL('../dist/index.html', import.meta.url), 'utf8');
assert.match(homepage, /<iframe\b[^>]*\bsrc=["']?\/vendor\/chrome-dino\/game\.html(?:["'\s>])/i, 'Homepage must render the Dino game');
assert.match(homepage, /take a break\./i, 'Dino heading must be present');
assert.doesNotMatch(homepage, /data-project-carousel-template|project-carousel-panel|Selected projects carousel/i, 'Legacy carousel must not be rendered or injected');
const game = await readFile(new URL('../dist/vendor/chrome-dino/game.html', import.meta.url), 'utf8');
assert.match(game, /runner\.js/, 'Dino runner must be included in the game page');
for (const asset of ['runner.js', 'theme.js', 'game.css', 'sprite-1x.png', 'sprite-2x.png', 'LICENSE', 'CHROMIUM-LICENSE']) {
    const content = await readFile(new URL('../dist/vendor/chrome-dino/' + asset, import.meta.url));
    assert.ok(content.length > 0, 'Missing Dino asset: ' + asset);
}
console.log('Homepage Dino integration verified: iframe, assets, and no legacy carousel.');
