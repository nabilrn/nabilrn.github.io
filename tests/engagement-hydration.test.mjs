import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import test from 'node:test';
import vm from 'node:vm';
import ts from 'typescript';

const component = await readFile(new URL('../src/components/EngagementEnhancements.astro', import.meta.url), 'utf8');
const script = component.match(/<script>([\s\S]*?)<\/script>/)[1];
const controller = ts.transpileModule(`
    ${script}
    globalThis.actions = { optimisticLike, recordShare, contextFromEngagementRoot, initialize };
`, { compilerOptions: { target: ts.ScriptTarget.ES2022 } }).outputText;

async function flush() {
    await new Promise(resolve => setImmediate(resolve));
}

function fixture() {
    const requests = [];
    const timers = new Map();
    const storage = new Map();
    const listeners = new Map();
    const counts = { views: { textContent: '0' }, shares: { textContent: '0' }, likes: { textContent: '0' } };
    const button = {
        pressed: 'false',
        classList: { toggle() {} },
        setAttribute(name, value) { if (name === 'aria-pressed') this.pressed = value; },
        getAttribute() { return this.pressed; },
    };
    const root = {
        dataset: { postId: 'post', apiBase: '/fixture', trackView: 'false' },
        closest() { return null; },
        querySelector(selector) {
            if (selector === '[data-like-btn]') return button;
            return counts[selector.slice(6, -1)] ?? null;
        },
    };
    const roots = [root];
    const globals = vm.createContext({
        AbortController, URL,
        location: { href: 'https://fixture.test/blog/' },
        crypto: { randomUUID: () => 'fixture-visitor' },
        CSS: { escape: value => value },
        window: {
            addEventListener() {},
            matchMedia: () => ({ matches: true }),
            setTimeout(callback) { const id = Symbol(); timers.set(id, callback); return id; },
            clearTimeout: id => timers.delete(id),
        },
        document: {
            querySelector: () => null,
            querySelectorAll: selector => selector.startsWith('.engage') ? roots : [],
            addEventListener: (name, listener) => listeners.set(name, listener),
        },
        localStorage: {
            getItem: key => storage.get(key) ?? null,
            setItem: (key, value) => storage.set(key, value),
            removeItem: key => storage.delete(key),
        },
        fetch(url, options) {
            return new Promise(resolve => requests.push({
                action: options.body ? JSON.parse(options.body).action : 'read',
                target: options.body ? JSON.parse(options.body).liked : undefined,
                respond: state => resolve({ ok: state !== null, json: async () => state }),
            }));
        },
    });
    vm.runInContext(controller, globals);
    const actions = globals.actions;
    const context = actions.contextFromEngagementRoot(root);
    return {
        requests, counts, button, storage, timers,
        like: () => actions.optimisticLike(context),
        share: () => actions.recordShare(context),
        initialize: actions.initialize,
        replaceSurface() {
            listeners.get('astro:before-swap')();
            roots[0] = { ...root };
            actions.initialize();
        },
    };
}

const initial = { views: 10, likes: 100, liked: false, shares: 75 };

test('failed early like reconciles the pending intent against the initial read', async () => {
    const f = fixture();
    f.like();
    f.requests[1].respond(null);
    await flush();
    f.requests[0].respond(initial);
    await flush();
    assert.equal(f.counts.likes.textContent, '101');
    assert.equal(f.button.pressed, 'true');
    assert.equal(f.requests.length, 2, 'hydration must respect the existing retry backoff');
    assert.equal(f.timers.size, 1);
    f.timers.values().next().value();
    await flush();
    assert.equal(f.requests[2].target, true);
    f.requests[2].respond({ ...initial, likes: 101, liked: true });
    await flush();
    assert.equal(f.counts.likes.textContent, '101');
    assert.equal(f.storage.has('portfolio:like-pending:post'), false);
});

test('a late read cannot overwrite a successful early like', async () => {
    const f = fixture();
    f.like();
    f.requests[1].respond({ ...initial, likes: 1100, liked: true });
    await flush();
    f.requests[0].respond(initial);
    await flush();
    assert.equal(f.counts.likes.textContent, '1.1K');
    assert.equal(f.button.pressed, 'true');
    assert.equal(f.counts.views.textContent, '10');
});

test('an early failed share restores the hydrated total while distinct queued shares stay exact', async () => {
    const f = fixture();
    f.share();
    f.share();
    assert.equal(f.counts.shares.textContent, '2');
    f.initialize();
    f.requests[0].respond(initial);
    await flush();
    assert.equal(f.counts.shares.textContent, '77');
    assert.deepEqual(f.requests.map(request => request.action), ['read', 'share']);
    f.requests[1].respond(null);
    await flush();
    assert.equal(f.counts.shares.textContent, '76');
    assert.deepEqual(f.requests.map(request => request.action), ['read', 'share', 'share']);
    f.requests[2].respond({ ...initial, shares: 76 });
    await flush();
    assert.equal(f.counts.shares.textContent, '76');
});

test('an early failed share leaves the server total visible', async () => {
    const f = fixture();
    f.share();
    f.requests[0].respond(initial);
    await flush();
    f.requests[1].respond(null);
    await flush();
    assert.equal(f.counts.shares.textContent, '75');
});

test('a delayed intermediate like supplies the baseline for a newer unlike', async () => {
    const f = fixture();
    f.like();
    f.like();
    assert.equal(f.requests.length, 2);
    f.requests[1].respond({ ...initial, likes: 101, liked: true });
    await flush();
    assert.equal(f.counts.likes.textContent, '100');
    assert.equal(f.button.pressed, 'false');
    assert.equal(f.requests[2].target, false);
    f.requests[2].respond(null);
    await flush();
    f.requests[0].respond({ ...initial, likes: 99 });
    await flush();
    assert.equal(f.counts.likes.textContent, '100');
    assert.equal(f.requests.length, 3);
});

test('a new page waits for the share result and cannot replace it with an older total', async () => {
    const f = fixture();
    f.requests[0].respond(initial);
    await flush();
    f.share();
    f.replaceSurface();
    assert.deepEqual(f.requests.map(request => request.action), ['read', 'share']);
    f.requests[1].respond({ ...initial, shares: 76 });
    await flush();
    assert.deepEqual(f.requests.map(request => request.action), ['read', 'share', 'read']);
    f.requests[2].respond(initial);
    await flush();
    assert.equal(f.counts.shares.textContent, '76');
});
