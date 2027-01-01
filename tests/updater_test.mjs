/* Power Block - update notice logic, with a mocked browser. GPLv3.
   node tests/updater_test.mjs */
import assert from 'node:assert/strict';

const calls = { created: [], cleared: [], opened: [], checks: 0 };
const env = { version: '0', installType: 'development', releases: [] };
const noop = { addListener() {} };
globalThis.chrome = {
    runtime: {
        getManifest: ( ) => ({ version: env.version }),
        getURL: p => `ext:${p}`,
        requestUpdateCheck: async ( ) => { calls.checks += 1; return { status: 'no_update' }; },
        onUpdateAvailable: noop, reload() {},
    },
    management: { getSelf: async ( ) => ({ installType: env.installType }) },
    notifications: {
        create: async (id, o) => { calls.created.push(o.title); },
        clear: async id => { calls.cleared.push(id); },
        onClicked: noop,
    },
    tabs: { create: async o => { calls.opened.push(o.url); } },
    alarms: { create() {}, onAlarm: noop },
    storage: { local: { get: async ( ) => ({}), set: async ( ) => {} } },
    i18n: { getUILanguage: ( ) => 'en' },
};
globalThis.fetch = async url => ({
    ok: true,
    json: async ( ) => url.startsWith('ext:') ? { version: env.version } : env.releases,
});
const realSetTimeout = globalThis.setTimeout;
globalThis.setTimeout = (fn, ms) => ms > 1000 ? 0 : realSetTimeout(fn, ms);

const { createUpdater } = await import('../core/pb/updater.js');
const rel = (tag, ...names) => ({ tag_name: tag, html_url: `page:${tag}`,
    assets: names.map(name => ({ name, browser_download_url: `dl:${name}` })) });

let data = {};
const boot = (flavor, version, installType = 'development') => {
    Object.assign(env, { version, installType });
    for ( const k of [ 'created', 'cleared', 'opened' ] ) { calls[k].length = 0; }
    calls.checks = 0;
    return createUpdater({ flavor, logEvent() {}, store: {
        get: async (k, d) => structuredClone(data[k] ?? d),
        set: async (k, v) => { data[k] = structuredClone(v); },
    } });
};
const V12 = rel('lite-v2026.1228.1533.12', 'power-block-lite_2026.1228.1533.12.chromium.zip');
const failures = [];
const test = async (name, fn) => {
    data = {};
    try { await fn(); console.log(`PASS ${name}`); } catch (e) { failures.push(name); console.log(`FAIL ${name}: ${e.message.split('\n')[0]}`); }
};

await test('same version is never offered', async ( ) => {
    env.releases = [ V12 ];
    const u = boot('lite', '2026.1228.1533.12');
    assert.equal((await u.check(true)).available, false);
    assert.equal(calls.created.length, 0);
});
await test('newer version is offered, older is not', async ( ) => {
    env.releases = [ V12, rel('lite-v2026.1223.54.12', 'power-block-lite_2026.1223.54.12.chromium.zip') ];
    assert.equal((await boot('lite', '2026.1218.1630.12').check(true)).available, true);
    assert.equal(calls.created.length, 1);
    data = {};
    assert.equal((await boot('lite', '2026.1228.1533.13').check(true)).available, false);
});
await test('after updating: old notice is removed and does not download the same version', async ( ) => {
    env.releases = [ V12 ];
    await boot('lite', '2026.1218.1630.12').check(true);
    const u = boot('lite', '2026.1228.1533.12');
    u.start();
    await new Promise(r => realSetTimeout(r, 30));
    assert.deepEqual(calls.cleared, [ 'pb-update' ]);
    await u.apply();
    assert.equal(calls.opened.length, 0);
});
await test('Firefox: unsigned release is not offered to a signed install', async ( ) => {
    env.releases = [ rel('full-v1.78.2.12', 'power-block_1.78.2.12.firefox.zip') ];
    assert.equal((await boot('full', '1.78.0.12', 'normal').check(true)).available, false);
});
await test('Firefox: signed release is offered', async ( ) => {
    env.releases = [ rel('full-v1.78.2.12', 'power-block_1.78.2.12.firefox.signed.xpi', 'power-block_1.78.2.12.firefox.zip') ];
    assert.equal((await boot('full', '1.78.0.12', 'normal').check(true)).available, true);
});
await test('one release for all browsers: each one sees its own version', async ( ) => {
    env.releases = [ rel('lite-v2026.1228.1533.14', 'power-block-lite_2026.1228.1533.14.chromium.zip', 'power-block_1.78.2.14.firefox.signed.xpi') ];
    assert.equal((await boot('full', '1.78.2.13', 'normal').check(true)).latest, '1.78.2.14');
    data = {};
    assert.equal((await boot('full', '1.78.2.14', 'normal').check(true)).available, false);
    data = {};
    const st = await boot('lite', '2026.1228.1533.13').check(true);
    assert.equal(st.latest, '2026.1228.1533.14');
    assert.match(st.asset, /chromium\.zip$/);
});
await test('notice of a release that was withdrawn goes away', async ( ) => {
    env.releases = [ V12 ];
    await boot('lite', '2026.1218.1630.12').check(true);
    env.releases = [];
    assert.equal((await boot('lite', '2026.1218.1630.12').check(true)).available, false);
});
process.exit(failures.length ? 1 : 0);
