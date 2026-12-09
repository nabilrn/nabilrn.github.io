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

assert.match(homepage, /data-arcade-select/, 'Game selector missing');
for (const name of ['snake', 'pong']) {
    assert.ok(homepage.includes('/vendor/pixel-arcade/' + name + '.html'), 'Game option missing: ' + name);
    const gameHtml = await readFile(new URL('../dist/vendor/pixel-arcade/' + name + '.html', import.meta.url), 'utf8');
    assert.ok(gameHtml.includes(name + '.js'), 'Game engine missing: ' + name);
    for (const file of [name + '.js', 'LICENSE-' + name, 'arcade.css']) {
        assert.ok((await readFile(new URL('../dist/vendor/pixel-arcade/' + file, import.meta.url))).length > 0);
    }
}
console.log('Arcade integration verified: Dino, Snake and Pong.');

const searchIndex = JSON.parse(await readFile(new URL('../dist/search-index.json', import.meta.url), 'utf8'));
const projects = searchIndex.entries.filter(entry => entry.kind === 'project');
assert.ok(projects.length > 0, 'Project search entries must remain available');
for (const project of projects) {
    assert.ok(project.title && project.description && project.searchText, 'Incomplete project search metadata');
    assert.match(project.href, /^https?:\/\//, 'Project link must remain external');
    assert.equal(project.external, true);
}
console.log('Project search metadata verified: ' + projects.length + ' entries.');
