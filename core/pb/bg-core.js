/*******************************************************************************

    Power Block - background core (shared by Power Block and Power Block Lite)
    Copyright (C) 2026-present Power Block contributors
    License: GPLv3

    Responsibilities:
      - per-tab anti-adblock state (from the detector content script)
      - "Neutralizar": write removable rules into "Meus filtros" + inject the
        defuser/cleanup engine on that host
      - "Restaurar clique direito" per host
      - live logger (network + rules + content events), only active while a
        logger window is open => zero cost otherwise
      - site diagnosis recording (for the .zip report)
      - update checks

    The flavor-specific part lives in an adapter (see adapter-*.js).

*******************************************************************************/

import './signatures.js';
import { createUpdater } from './updater.js';
import { initLang, sigName, t } from './i18n.js';

const webext = globalThis.browser?.runtime ? globalThis.browser : globalThis.chrome;
const sigs = globalThis.pbSignatures;

// Markers are language-neutral (older builds wrote "neutralizar")
const BLOCK_BEGIN = '! ▶ Power Block · neutralize';
const BLOCK_END = '! ◀ Power Block';
const BLOCK_RE = /^! ▶ Power Block · neutraliz(?:e|ar) · (.*?) · (\S+) · (.*)$/;
const RULE_RE = /^! ● Power Block · rule · (\S+) · (.*)$/;

/******************************************************************************/

export function normalizeHost(hostname = '') {
    return hostname.toLowerCase().replace(/^www\d?\./, '').replace(/\.$/, '');
}

export function matchesForHosts(hosts) {
    const out = [];
    for ( const h of hosts ) {
        out.push(`*://${h}/*`, `*://*.${h}/*`);
    }
    return out;
}

const hostFromURL = url => {
    try { return new URL(url).hostname; } catch { return ''; }
};

const nowStamp = ( ) => {
    const d = new Date();
    const p = n => `${n}`.padStart(2, '0');
    return `${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())} ${p(d.getHours())}:${p(d.getMinutes())}`;
};

/******************************************************************************/

const store = {
    async get(key, fallback) {
        try {
            const r = await webext.storage.local.get(key);
            return r[key] ?? fallback;
        } catch { return fallback; }
    },
    async set(key, value) {
        try { await webext.storage.local.set({ [key]: value }); } catch { }
    },
    async sget(key, fallback) {
        try {
            if ( webext.storage.session === undefined ) { return fallback; }
            const r = await webext.storage.session.get(key);
            return r[key] ?? fallback;
        } catch { return fallback; }
    },
    async sset(key, value) {
        try {
            if ( webext.storage.session === undefined ) { return; }
            await webext.storage.session.set({ [key]: value });
        } catch { }
    },
    async sremove(key) {
        try { await webext.storage.session?.remove(key); } catch { }
    },
};

/******************************************************************************/
// Event log (ring buffer)

let recording = null;
const LOG_MAX = 5000;
const log = [];
const ports = new Set();
let seq = Date.now(); // monotonic across service-worker restarts

// The collector history survives service-worker restarts (MV3 browsers put
// idle workers to sleep): it is mirrored to session storage.
const LOG_PERSIST = 1500;
let logSaveTimer;
const logRestored = (async ( ) => {
    try {
        const saved = (await (globalThis.browser?.runtime ? globalThis.browser : globalThis.chrome)
            .storage.session?.get('pb.log'))?.['pb.log'];
        if ( Array.isArray(saved) && saved.length ) {
            log.unshift(...saved);
            seq = Math.max(seq, ...saved.map(e => e.id || 0));
        }
    } catch { }
})();

function persistLog() {
    if ( logSaveTimer !== undefined ) { return; }  // at most one write every 3 s
    logSaveTimer = setTimeout(( ) => {
        logSaveTimer = undefined;
        const slim = log.slice(-LOG_PERSIST).map(e => {
            if ( e.src !== 'detector' ) { return e; }
            const { data, ...rest } = e;  // detector reports are big
            return { ...rest, data: { selector: data?.selector, url: data?.url } };
        });
        store.sset('pb.log', slim);
    }, 3000);
}

export function logEvent(entry) {
    entry.id = ++seq;
    entry.t = entry.t || Date.now();
    log.push(entry);
    if ( log.length > LOG_MAX ) { log.splice(0, log.length - LOG_MAX); }
    persistLog();
    for ( const port of ports ) {
        try { port.postMessage({ what: 'event', entry }); } catch { }
    }
    if ( recording && (entry.tabId === recording.tabId || entry.tabId === undefined) ) {
        recording.events.push(entry);
    }
}

/******************************************************************************/
// Per-tab detection state

const tabs = new Map();

async function getTab(tabId) {
    if ( tabs.has(tabId) ) { return tabs.get(tabId); }
    const saved = await store.sget(`pb.tab.${tabId}`);
    if ( saved ) { tabs.set(tabId, saved); return saved; }
    return null;
}

function saveTab(tabId) {
    const st = tabs.get(tabId);
    if ( st === undefined ) { return; }
    clearTimeout(saveTab.timers.get(tabId));
    saveTab.timers.set(tabId, setTimeout(( ) => {
        store.sset(`pb.tab.${tabId}`, st);
    }, 300));
}
saveTab.timers = new Map();

/******************************************************************************/

// Runs in the page (MAIN world). Makes DOM removal APIs refuse to touch the
// picker container. toString() of the wrappers still reports native code.
function pickerGuardMain(attr) {
    const key = Symbol.for(`pbg:${attr}`);
    if ( self[key] ) { return; }
    Object.defineProperty(self, key, { value: true });
    const isOurs = n => n instanceof Element && n.hasAttribute(attr);
    const ts = Function.prototype.toString;
    const natives = new WeakMap();
    Function.prototype.toString = new Proxy(ts, {
        apply(t, thisArg, args) { return Reflect.apply(t, natives.get(thisArg) || thisArg, args); },
    });
    const wrap = (proto, name, guard) => {
        const orig = proto[name];
        if ( typeof orig !== 'function' ) { return; }
        const fake = { [name](...args) {
            if ( guard(this, args) ) { return name === 'removeChild' || name === 'replaceChild' ? args[name === 'replaceChild' ? 1 : 0] : undefined; }
            return Reflect.apply(orig, this, args);
        } }[name];
        natives.set(fake, orig);
        proto[name] = fake;
    };
    wrap(Element.prototype, 'remove', self => isOurs(self));
    wrap(Node.prototype, 'removeChild', (self, a) => isOurs(a[0]));
    wrap(Node.prototype, 'replaceChild', (self, a) => isOurs(a[1]));
    wrap(Element.prototype, 'replaceWith', self => isOurs(self));
    const rc = Element.prototype.replaceChildren;
    if ( typeof rc === 'function' ) {
        const fake = function replaceChildren(...nodes) {
            const keep = Array.from(this.children).filter(isOurs);
            const r = Reflect.apply(rc, this, nodes);
            for ( const k of keep ) { this.append(k); }
            return r;
        };
        natives.set(fake, rc);
        Element.prototype.replaceChildren = fake;
    }
}

export function createCore(adapter) {

    initLang();
    const updater = createUpdater({ flavor: adapter.flavor, store, logEvent });

    /**************************************************************************/
    // Neutralized hosts are derived from the user's own filter text: the
    // marker blocks ARE the source of truth. Remove the block in "Meus
    // filtros" and the neutralization is gone.

    async function getNeutralized() {
        const text = await adapter.getUserFiltersText() || '';
        const out = new Map();
        for ( const line of text.split(/\r?\n/) ) {
            const m = BLOCK_RE.exec(line);
            if ( m === null ) { continue; }
            const host = m[2];
            const entry = out.get(host) || { host, names: [], since: m[3] };
            entry.names.push(...m[1].split(' + '));
            out.set(host, entry);
        }
        return out;
    }

    function hostNeutralizedBy(neutralized, hostname) {
        let h = normalizeHost(hostname);
        while ( h ) {
            if ( neutralized.has(h) ) { return neutralized.get(h); }
            const pos = h.indexOf('.');
            if ( pos === -1 ) { break; }
            h = h.slice(pos + 1);
        }
        return null;
    }

    const withDomain = (filter, host) => filter.includes('$')
        ? `${filter},domain=${host}`
        : `${filter}$domain=${host}`;

    function buildRules(host, detectionIds, walls, detections = []) {
        const ids = detectionIds.length ? detectionIds : [ 'generic' ];
        const network = new Set();
        const scriptlets = new Set();
        const cosmetic = new Set();
        let hard = false;
        for ( const id of ids ) {
            const sig = sigs.byId.get(id);
            if ( sig === undefined ) { continue; }
            const n = sig.neutralize || {};
            for ( const f of n.network || [] ) { network.add(withDomain(f, host)); }
            for ( const s of n.scriptlets || [] ) { scriptlets.add(`${host}##+js(${s})`); }
            for ( const c of n.cosmetic || [] ) { cosmetic.add(c); }
            if ( n.hard ) { hard = true; }
            // First-party (CNAME) loader hosts seen as evidence, e.g.
            // qbp5y.filecatchers.com → ||qbp5y.filecatchers.com^
            if ( n.blockScriptHosts ) {
                const det = detections.find(d => d.id === id);
                for ( const e of det?.evidence || [] ) {
                    if ( e.kind !== 'script' ) { continue; }
                    let h = '';
                    try { h = new URL(e.detail).hostname; } catch { continue; }
                    if ( h === host || h === `www.${host}` ) { continue; }
                    network.add(`||${h}^`);
                }
            }
        }
        for ( const w of walls || [] ) {
            if ( w.selector && w.selector.includes(':nth-of-type') === false ) { cosmetic.add(w.selector); }
        }
        return { network: [ ...network ], scriptlets: [ ...scriptlets ], cosmetic: [ ...cosmetic ], hard };
    }

    async function neutralize(tabId) {
        const st = await getTab(tabId);
        if ( st === null || !st.url ) { return { ok: false, error: t('b.noTab') }; }
        const host = normalizeHost(hostFromURL(st.url));
        if ( host === '' ) { return { ok: false, error: t('b.badUrl') }; }
        const report = st.report || { detections: [], walls: [] };
        const ids = report.detections.map(d => d.id);
        const names = report.detections.map(d => d.name);
        if ( names.length === 0 ) { names.push('generic'); }
        const rules = buildRules(host, ids, report.walls, report.detections);

        // 1. "Meus filtros" block (network + scriptlets)
        await removeBlocks(host);
        const text = await adapter.getUserFiltersText() || '';
        const block = [
            `${BLOCK_BEGIN} · ${names.join(' + ')} · ${host} · ${nowStamp()}`,
            t('b.blockComment'),
            ...rules.network,
            ...rules.scriptlets,
            ...(adapter.cosmeticInUserFilters ? rules.cosmetic.map(c => `${host}##${c}`) : []),
            `${BLOCK_END} · ${host}`,
        ];
        const newText = `${text.replace(/\s+$/, '')}${text.trim() ? '\n\n' : ''}${block.join('\n')}\n`;
        await adapter.setUserFiltersText(newText);

        // 2. Cosmetic filters (shown per hostname in "Meus filtros")
        if ( adapter.cosmeticInUserFilters !== true && rules.cosmetic.length ) {
            await adapter.addCosmetic(host, rules.cosmetic);
        }
        const meta = await store.get('pb.neutralizeMeta', {});
        meta[host] = { cosmetic: rules.cosmetic, ids, ts: Date.now() };
        await store.set('pb.neutralizeMeta', meta);

        // 3. Defuser + cleanup engine
        await adapter.refreshInjections();

        logEvent({ src: 'ext', level: 'info', tabId, msg: t('b.neutralized', names.join(', '), host), data: rules });
        return { ok: true, host, rules, userScripts: await adapter.supportsScriptlets() };
    }

    async function removeBlocks(host) {
        const text = await adapter.getUserFiltersText() || '';
        const lines = text.split(/\r?\n/);
        const out = [];
        let skipping = false;
        let removed = false;
        for ( const line of lines ) {
            const m = BLOCK_RE.exec(line);
            if ( m && m[2] === host ) { skipping = true; removed = true; continue; }
            if ( skipping ) {
                if ( line.startsWith(BLOCK_END) ) { skipping = false; }
                continue;
            }
            out.push(line);
        }
        if ( removed ) {
            await adapter.setUserFiltersText(out.join('\n').replace(/\n{3,}/g, '\n\n'));
        }
        return removed;
    }

    async function unneutralize(hostname) {
        const host = normalizeHost(hostname);
        const neutralized = await getNeutralized();
        const entry = hostNeutralizedBy(neutralized, host);
        const target = entry ? entry.host : host;
        await removeBlocks(target);
        const meta = await store.get('pb.neutralizeMeta', {});
        if ( meta[target]?.cosmetic?.length && adapter.cosmeticInUserFilters !== true ) {
            await adapter.removeCosmetic(target, meta[target].cosmetic);
        }
        delete meta[target];
        await store.set('pb.neutralizeMeta', meta);
        await adapter.refreshInjections();
        logEvent({ src: 'ext', level: 'info', msg: t('b.unneutralized', target) });
        return { ok: true, host: target };
    }

    /**************************************************************************/
    // Content-script injections managed by Power Block

    async function computeDirectives() {
        const neutralized = await getNeutralized();
        const rightClick = await store.get('pb.rightClickHosts', []);
        const out = [];
        const nHosts = [ ...neutralized.keys() ];
        if ( nHosts.length ) {
            out.push({
                id: 'pb-defuser',
                js: [ '/pb/defuser-main.js' ],
                matches: matchesForHosts(nHosts),
                world: 'MAIN',
                runAt: 'document_start',
                allFrames: true,
            }, {
                id: 'pb-cleanup',
                js: [ '/pb/signatures.js', '/pb/content-common.js', '/pb/cleanup.js' ],
                matches: matchesForHosts(nHosts),
                runAt: 'document_start',
                allFrames: false,
            });
        }
        if ( rightClick.length ) {
            out.push({
                id: 'pb-rightclick',
                js: [ '/pb/rightclick-main.js' ],
                matches: matchesForHosts(rightClick),
                world: 'MAIN',
                runAt: 'document_start',
                allFrames: true,
            });
        }
        if ( recording ) {
            out.push({
                id: 'pb-recorder-main',
                js: [ '/pb/recorder-main.js' ],
                matches: matchesForHosts([ recording.host ]),
                world: 'MAIN',
                runAt: 'document_start',
                allFrames: true,
            }, {
                id: 'pb-recorder',
                js: [ '/pb/signatures.js', '/pb/content-common.js', '/pb/recorder.js' ],
                matches: matchesForHosts([ recording.host ]),
                runAt: 'document_start',
                allFrames: true,
            });
        }
        for ( const d of out ) { d.persistAcrossSessions = true; }
        return out;
    }

    /**************************************************************************/
    // Logger: network observation only while someone is watching

    // One row per request, like uBO's logger. Matched-rule info (Lite:
    // onRuleMatchedDebug) arrives before the outcome and is attached to it.
    const pendingRules = new Map();
    const requests = new Map();
    let netAttached = false;

    const netFilter = { urls: [ '<all_urls>' ] };
    const reqInfo = d => {
        const r = requests.get(d.requestId) || {};
        return {
            requestId: d.requestId, type: d.type, method: d.method || r.method,
            initiator: d.initiator || d.originUrl || d.documentUrl || r.initiator,
            frameId: d.frameId,
        };
    };
    const ruleFor = async d => {
        const p = pendingRules.get(d.requestId);
        pendingRules.delete(d.requestId);
        let rule = p ? await p : undefined;
        if ( rule === undefined ) { rule = adapter.describeBlock?.(d); }
        return rule;
    };
    const finish = async (d, status, extra = {}) => {
        const info = reqInfo(d);
        requests.delete(d.requestId);
        const rule = await ruleFor(d);
        if ( rule && rule.allow && status === 'ok' ) { status = 'allowed'; }
        const level = status === 'blocked' ? 'block' : status === 'redirected' ? 'redirect'
            : status === 'allowed' ? 'allow' : status === 'error' ? 'warn' : 'debug';
        logEvent({ src: 'net', level, tabId: d.tabId, msg: d.url, data: { ...info, status, rule, ...extra } });
    };
    const onBefore = d => {
        if ( d.tabId < 0 && !recording ) { return; }
        requests.set(d.requestId, { method: d.method, initiator: d.initiator || d.originUrl || d.documentUrl });
        if ( requests.size > 5000 ) { requests.clear(); }
        if ( d.type === 'main_frame' ) {
            logEvent({ src: 'tab', level: 'pageload', tabId: d.tabId, msg: d.url, data: { type: 'main_frame', status: 'pageload' } });
        }
    };
    const onError = d => {
        if ( requests.has(d.requestId) === false && !pendingRules.has(d.requestId) ) { return; }
        const blocked = /BLOCKED_BY_CLIENT|NS_ERROR_ABORT|blocked/i.test(d.error || '');
        finish(d, blocked ? 'blocked' : 'error', { error: d.error });
    };
    const onRedirect = d => {
        if ( requests.has(d.requestId) === false ) { return; }
        const internal = /^(?:chrome|moz)-extension:/.test(d.redirectUrl || '');
        if ( internal === false ) { return; } // plain HTTP redirect: wait for final outcome
        finish(d, 'redirected', { redirectUrl: d.redirectUrl });
    };
    const onCompleted = d => {
        if ( requests.has(d.requestId) === false ) { return; }
        finish(d, d.statusCode >= 400 ? 'error' : 'ok', { statusCode: d.statusCode, fromCache: d.fromCache });
    };
    const onRuleMatched = info => {
        const { request, rule } = info;
        const p = Promise.resolve(adapter.describeRule
            ? adapter.describeRule(rule.rulesetId, rule.ruleId)
            : { text: `${rule.rulesetId}/${rule.ruleId}` }
        ).catch(( ) => ({ text: `${rule.rulesetId}/${rule.ruleId}` }));
        pendingRules.set(request.requestId, p);
        if ( pendingRules.size > 3000 ) { pendingRules.clear(); }
        // requests handled entirely by DNR (no webRequest outcome, e.g. allow)
        if ( requests.has(request.requestId) === false ) {
            requests.set(request.requestId, { initiator: request.initiator });
        }
    };

    function updateNetListeners() {
        const want = ports.size !== 0 || recording !== null;
        if ( want === netAttached ) { return; }
        netAttached = want;
        const wr = webext.webRequest;
        const dnrDebug = webext.declarativeNetRequest?.onRuleMatchedDebug;
        try {
            if ( want ) {
                wr?.onBeforeRequest.addListener(onBefore, netFilter);
                wr?.onErrorOccurred.addListener(onError, netFilter);
                wr?.onBeforeRedirect.addListener(onRedirect, netFilter);
                wr?.onCompleted.addListener(onCompleted, netFilter);
                dnrDebug?.addListener(onRuleMatched);
            } else {
                wr?.onBeforeRequest.removeListener(onBefore);
                wr?.onErrorOccurred.removeListener(onError);
                wr?.onBeforeRedirect.removeListener(onRedirect);
                wr?.onCompleted.removeListener(onCompleted);
                dnrDebug?.removeListener(onRuleMatched);
            }
        } catch (e) {
            logEvent({ src: 'ext', level: 'error', msg: `webRequest: ${e}` });
        }
        adapter.onLoggerStateChanged?.(want);
    }

    webext.runtime.onConnect.addListener(port => {
        if ( port.name !== 'pb-logger' ) { return; }
        ports.add(port);
        logRestored.then(( ) => {
            try { port.postMessage({ what: 'backlog', entries: log.slice(-2000) }); } catch { }
        });
        port.onMessage.addListener(( ) => { /* keep-alive ping */ });
        port.onDisconnect.addListener(( ) => {
            ports.delete(port);
            if ( ports.size === 0 && previews.size !== 0 ) { discardPreview(true); }
            updateNetListeners();
        });
        updateNetListeners();
    });

    /**************************************************************************/
    // Diagnosis recording

    /**************************************************************************/
    // "Minhas regras": rules created from the collector. Each one is two
    // lines in "Meus filtros": a marker comment + the filter itself.

    async function listRules() {
        const text = await adapter.getUserFiltersText() || '';
        const lines = text.split(/\r?\n/);
        const meta = await store.get('pb.rules', {});
        const out = [];
        for ( let i = 0; i < lines.length - 1; i++ ) {
            const m = RULE_RE.exec(lines[i]);
            if ( m === null ) { continue; }
            const id = m[1];
            out.push({ id, desc: m[2], filter: lines[i + 1].trim(), ...(meta[id] || {}) });
        }
        // cosmetic rules kept by the adapter (Lite: per-site custom filters)
        for ( const [ id, r ] of Object.entries(meta) ) {
            if ( r.kind === 'cosmetic' && adapter.cosmeticInUserFilters !== true ) {
                out.push({ id, ...r });
            }
        }
        return out;
    }

    async function addRule(rule) {
        const id = Date.now().toString(36) + Math.random().toString(36).slice(2, 6);
        const entry = {
            kind: rule.kind, filter: String(rule.filter || '').trim(), desc: String(rule.desc || '').replace(/[\r\n]+/g, ' ').slice(0, 200),
            host: rule.host, site: rule.site, type: rule.type, url: rule.url, selector: rule.selector, allow: rule.kind === 'allow', ts: Date.now(),
        };
        if ( entry.filter === '' || /[\r\n]/.test(entry.filter) ) { return { ok: false }; }
        const meta = await store.get('pb.rules', {});
        if ( entry.kind === 'cosmetic' && adapter.cosmeticInUserFilters !== true ) {
            await adapter.addCosmetic(entry.site, [ entry.selector ]);
        } else {
            const text = await adapter.getUserFiltersText() || '';
            const block = `! ● Power Block · rule · ${id} · ${entry.desc}\n${entry.filter}`;
            await adapter.setUserFiltersText(`${text.replace(/\s+$/, '')}${text.trim() ? '\n\n' : ''}${block}\n`);
        }
        meta[id] = entry;
        await store.set('pb.rules', meta);
        logEvent({ src: 'ext', level: 'info', msg: t('b.ruleAdded', entry.filter) });
        return { ok: true, id, rule: entry };
    }

    async function removeRule(id) {
        const meta = await store.get('pb.rules', {});
        const entry = meta[id];
        if ( entry?.kind === 'cosmetic' && adapter.cosmeticInUserFilters !== true ) {
            await adapter.removeCosmetic(entry.site, [ entry.selector ]);
        } else {
            const text = await adapter.getUserFiltersText() || '';
            const lines = text.split(/\r?\n/);
            const out = [];
            for ( let i = 0; i < lines.length; i++ ) {
                const m = RULE_RE.exec(lines[i]);
                if ( m && m[1] === id ) { i += 1; continue; }
                out.push(lines[i]);
            }
            await adapter.setUserFiltersText(out.join('\n').replace(/\n{3,}/g, '\n\n'));
        }
        delete meta[id];
        await store.set('pb.rules', meta);
        logEvent({ src: 'ext', level: 'info', msg: t('b.ruleRemoved', entry?.filter || id) });
        return { ok: true };
    }

    /**************************************************************************/
    // Rule preview: apply a rule TEMPORARILY, reload the site, let the user
    // look, then keep (becomes a normal rule) or discard. Previews vanish
    // automatically after 10 minutes or when the collector is closed.

    const previews = new Map();

    async function previewRule(rule, tabId) {
        try {
            return await previewRuleUnsafe(rule, tabId);
        } catch (e) {
            logEvent({ src: 'ext', level: 'error', tabId, msg: `preview: ${e}`, data: { rule } });
            return { ok: false, error: String(e) };
        }
    }

    async function previewRuleUnsafe(rule, tabId) {
        if ( typeof tabId !== 'number' ) { throw new Error('no tab'); }
        await webext.tabs.get(tabId);
        await discardPreview();
        const id = `p${Date.now().toString(36)}`;
        let handle;
        if ( rule.kind === 'cosmetic' ) {
            handle = { css: `${rule.selector} { display: none !important; }` };
            try {
                await webext.scripting.insertCSS({ target: { tabId, allFrames: false }, css: handle.css, origin: 'USER' });
            } catch { }
        } else if ( adapter.applyTempRule ) {
            handle = await adapter.applyTempRule(rule);
        } else {
            const text = await adapter.getUserFiltersText() || '';
            await adapter.setUserFiltersText(`${text.replace(/\s+$/, '')}\n\n! ● Power Block · preview · ${id}\n${rule.filter}\n`);
            handle = { temp: true };
        }
        const timer = setTimeout(( ) => discardPreview(), 10 * 60 * 1000);
        previews.set(id, { id, rule, tabId, handle, timer });
        await showTab(tabId, rule.kind !== 'cosmetic');
        logEvent({ src: 'ext', level: 'info', tabId, msg: t('b.previewOn', rule.filter) });
        return { ok: true, id };
    }

    // Bring the site to the front and reload it bypassing the cache: cached
    // resources never reach the network, so a new rule would look like it
    // "did nothing".
    async function showTab(tabId, reload) {
        try {
            const tab = await webext.tabs.update(tabId, { active: true });
            await webext.windows.update(tab.windowId, { focused: true }).catch(( ) => {});
            if ( reload ) {
                await webext.tabs.reload(tabId, { bypassCache: true });
                await waitComplete(tabId);
            }
            await previewBarInTab(tabId);
        } catch (e) {
            logEvent({ src: 'ext', level: 'error', tabId, msg: `preview: ${e}` });
        }
    }

    function waitComplete(tabId, timeout = 20000) {
        return new Promise(resolve => {
            let done = false;
            const finish = ( ) => {
                if ( done ) { return; }
                done = true;
                webext.tabs.onUpdated.removeListener(listener);
                resolve();
            };
            const listener = (id, info) => { if ( id === tabId && info.status === 'complete' ) { finish(); } };
            webext.tabs.onUpdated.addListener(listener);
            setTimeout(finish, timeout);
        });
    }

    // Keep / Discard right on the page being tested
    async function previewBarInTab(tabId, remove = false) {
        const p = [ ...previews.values() ][0];
        const texts = remove || p === undefined ? null : {
            title: t('r.testing', p.rule.filter), hint: t('r.testHint'), keep: t('r.keep'), discard: t('r.discard'),
        };
        try {
            await webext.scripting.executeScript({ target: { tabId }, files: [ '/pb/preview-bar.js' ] });
            await webext.scripting.executeScript({
                target: { tabId },
                func: args => { self.pbPreviewBar?.(args); },
                args: [ texts ],
            });
        } catch { }
    }

    async function discardPreview(reload = false) {
        for ( const p of previews.values() ) {
            clearTimeout(p.timer);
            if ( p.rule.kind === 'cosmetic' ) {
                try { await webext.scripting.removeCSS({ target: { tabId: p.tabId }, css: p.handle.css, origin: 'USER' }); } catch { }
            } else if ( adapter.removeTempRule && p.handle?.temp !== true ) {
                await adapter.removeTempRule(p.handle);
            } else {
                const text = await adapter.getUserFiltersText() || '';
                const lines = text.split(/\r?\n/);
                const out = [];
                for ( let i = 0; i < lines.length; i++ ) {
                    if ( lines[i] === `! ● Power Block · preview · ${p.id}` ) { i += 1; continue; }
                    out.push(lines[i]);
                }
                await adapter.setUserFiltersText(out.join('\n').replace(/\n{3,}/g, '\n\n'));
            }
            logEvent({ src: 'ext', level: 'info', tabId: p.tabId, msg: t('b.previewOff', p.rule.filter) });
            if ( reload && p.rule.kind !== 'cosmetic' ) {
                await webext.tabs.reload(p.tabId, { bypassCache: true }).catch(( ) => {});
            }
        }
        previews.clear();
        webext.runtime.sendMessage({ what: 'pb:previewChanged' }).catch(( ) => {});
        return { ok: true };
    }

    async function keepPreview() {
        const p = [ ...previews.values() ][0];
        if ( p === undefined ) { return { ok: false }; }
        await discardPreview(false);
        const r = await addRule(p.rule);
        await previewBarInTab(p.tabId, true);
        webext.runtime.sendMessage({ what: 'pb:previewChanged' }).catch(( ) => {});
        return r;
    }

    async function recStart(tabId) {
        const tab = await webext.tabs.get(tabId);
        const host = normalizeHost(hostFromURL(tab.url));
        recording = { tabId, host, url: tab.url, startedAt: Date.now(), events: [], page: [] };
        updateNetListeners();
        await adapter.refreshInjections();
        logEvent({ src: 'ext', level: 'info', tabId, msg: t('b.diagStart', host) });
        return { ok: true, host };
    }

    async function recStop() {
        if ( recording === null ) { return null; }
        const rec = recording;
        recording = null;
        updateNetListeners();
        await adapter.refreshInjections();
        rec.stoppedAt = Date.now();
        return rec;
    }

    /**************************************************************************/
    // Badge / title hint

    async function updateActionHint(tabId, st) {
        const action = webext.action || webext.browserAction;
        if ( action === undefined ) { return; }
        const report = st.report || { detections: [], walls: [] };
        const neutralized = hostNeutralizedBy(await getNeutralized(), hostFromURL(st.url));
        const active = report.walls?.length > 0;
        const strong = report.detections?.some(d => d.score >= 0.7);
        let title = 'Power Block';
        if ( active || strong ) {
            const names = report.detections.map(d => sigName(d)).join(', ') || 'anti-adblock';
            title = neutralized
                ? t('b.titleNeutralized', names) + (active ? t('b.titleStillWall') : '')
                : t('b.titleDetected', names);
            try {
                await action.setBadgeBackgroundColor({ tabId, color: neutralized && !active ? '#2e7d32' : '#e3121b' });
            } catch { }
        }
        try { await action.setTitle({ tabId, title }); } catch { }
    }

    /**************************************************************************/

    async function getTabState(tabId) {
        let tab;
        try { tab = await webext.tabs.get(tabId); } catch { return { ok: false }; }
        const st = await getTab(tabId);
        const hostname = hostFromURL(tab.url);
        const neutralized = hostNeutralizedBy(await getNeutralized(), hostname);
        const rightClick = await store.get('pb.rightClickHosts', []);
        const sameDoc = st && st.url && hostFromURL(st.url) === hostname;
        return {
            ok: true,
            flavor: adapter.flavor,
            url: tab.url,
            hostname,
            host: normalizeHost(hostname),
            report: sameDoc ? st.report : null,
            events: sameDoc ? (st.events || []).slice(-40) : [],
            neutralized,
            rightClick: rightClick.includes(normalizeHost(hostname)),
            scriptlets: await adapter.supportsScriptlets(),
            update: await updater.getState(),
            recording: recording ? { tabId: recording.tabId, host: recording.host } : null,
        };
    }

    async function setRightClick(hostname, enabled) {
        const host = normalizeHost(hostname);
        const list = new Set(await store.get('pb.rightClickHosts', []));
        if ( enabled ) { list.add(host); } else { list.delete(host); }
        await store.set('pb.rightClickHosts', [ ...list ]);
        await adapter.refreshInjections();
        logEvent({ src: 'ext', level: 'info', msg: t(enabled ? 'b.rcOn' : 'b.rcOff', host) });
        return { ok: true };
    }

    async function rescan(tabId) {
        try {
            const report = await webext.tabs.sendMessage(tabId, { what: 'pb:rescan' }, { frameId: 0 });
            if ( report ) { await onDetection(report, tabId); }
        } catch {
            // Detector not present (page loaded before install/update): inject it
            try {
                await webext.scripting.executeScript({ target: { tabId }, files: [ '/pb/probe-main.js' ], world: 'MAIN' });
                await webext.scripting.executeScript({
                    target: { tabId },
                    files: [ '/pb/signatures.js', '/pb/content-common.js', '/pb/detector.js' ],
                });
                await new Promise(r => setTimeout(r, 600));
            } catch (e) {
                return { ok: false, error: String(e) };
            }
        }
        return getTabState(tabId);
    }

    async function onDetection(report, tabId) {
        const prev = await getTab(tabId);
        const st = prev && prev.url && hostFromURL(prev.url) === hostFromURL(report.url)
            ? prev
            : { events: [] };
        st.url = report.url;
        st.report = report;
        st.ts = Date.now();
        tabs.set(tabId, st);
        saveTab(tabId);
        if ( report.detections.length || report.walls.length ) {
            logEvent({
                src: 'detector', level: report.walls.length ? 'alert' : 'info', tabId,
                msg: `${report.detections.map(d => `${sigName(d)} (${Math.round(d.score * 100)}%)`).join(', ') || t('b.wallGeneric')}${report.walls.length ? ` — ${t('b.wall')}` : ''} [${report.reason}, ${report.scanMs}ms]`,
                data: { ...report, selector: report.walls?.[0]?.selector },
            });
        }
        updateActionHint(tabId, st);
    }

    function onContentEvent(msg, tabId) {
        const st = tabs.get(tabId) || { url: msg.url, events: [] };
        st.events = st.events || [];
        st.events.push({ t: Date.now(), source: msg.source, kind: msg.kind, detail: msg.detail });
        if ( st.events.length > 200 ) { st.events.splice(0, st.events.length - 200); }
        tabs.set(tabId, st);
        saveTab(tabId);
        logEvent({ src: msg.source || 'content', level: 'info', tabId, msg: `${msg.kind}: ${msg.detail}`, data: { url: msg.url, selector: msg.selector } });
    }

    function onRecEvents(msg, tabId, frameId) {
        for ( const e of msg.events || [] ) {
            const level = /error|failed|violation|rejection/.test(e.kind) ? 'warn'
                : /bait|wall|locked|dialog|adblock/.test(e.kind) ? 'alert' : 'debug';
            logEvent({ src: 'page', level, tabId, msg: `${e.kind}: ${e.detail}`, data: { ...e, frameId, url: msg.url } });
        }
    }

    /**************************************************************************/

    async function onMessage(msg, sender) {
        const tabId = sender?.tab?.id;
        switch ( msg.what ) {
        // From content scripts
        case 'pb:detection':
            if ( typeof tabId === 'number' && sender.frameId === 0 ) { await onDetection(msg, tabId); }
            return;
        case 'pb:event':
            if ( typeof tabId === 'number' ) { onContentEvent(msg, tabId); }
            return;
        case 'pb:rec':
            if ( typeof tabId === 'number' ) { onRecEvents(msg, tabId, sender.frameId); }
            return;
        case 'pb:hideCSS':
            if ( typeof tabId !== 'number' || typeof msg.css !== 'string' ) { return; }
            // only honored on hosts the user neutralized
            if ( hostNeutralizedBy(await getNeutralized(), hostFromURL(sender.tab.url || '')) === null ) { return; }
            try {
                await webext.scripting.insertCSS({
                    target: { tabId, frameIds: [ sender.frameId ?? 0 ] },
                    css: msg.css.slice(0, 20000),
                    origin: 'USER',
                });
                logEvent({ src: 'cleanup', level: 'info', tabId, msg: t('b.cssApplied', msg.css.split('\n')[0].slice(0, 160)) });
            } catch (e) {
                logEvent({ src: 'ext', level: 'warn', tabId, msg: `hideCSS: ${e}` });
            }
            return true;
        case 'pb:keepPreview':
        case 'pb:discardPreview': {
            const p = [ ...previews.values() ][0];
            if ( p === undefined || p.tabId !== tabId ) { break; }
            return msg.what === 'pb:keepPreview' ? keepPreview() : discardPreview(true);
        }
        case 'pb:pickerGuard':
            // Picker/zapper UI protection: page scripts can no longer remove
            // or detach the element carrying the (random) attribute.
            if ( typeof tabId !== 'number' || typeof msg.attr !== 'string' ) { return; }
            try {
                await webext.scripting.executeScript({
                    target: { tabId, frameIds: [ sender.frameId ?? 0 ] },
                    world: 'MAIN',
                    injectImmediately: true,
                    func: pickerGuardMain,
                    args: [ msg.attr ],
                });
            } catch (e) {
                logEvent({ src: 'ext', level: 'warn', tabId, msg: `pickerGuard: ${e}` });
            }
            return true;
        default:
            break;
        }
        // Below: extension pages only
        if ( sender?.tab && sender.url && sender.url.startsWith(webext.runtime.getURL('')) === false ) { return; }
        if ( sender?.id !== webext.runtime.id ) { return; }
        switch ( msg.what ) {
        case 'pb:getTabState': return getTabState(msg.tabId);
        case 'pb:rescan': return rescan(msg.tabId);
        case 'pb:neutralize': return neutralize(msg.tabId);
        case 'pb:unneutralize': return unneutralize(msg.hostname);
        case 'pb:listNeutralized': return [ ...(await getNeutralized()).values() ];
        case 'pb:setRightClick': return setRightClick(msg.hostname, msg.enabled);
        case 'pb:recStart': return recStart(msg.tabId);
        case 'pb:recStop': return recStop();
        case 'pb:getLog': return log.slice(-(msg.limit || 2000));
        case 'pb:clearLog': log.length = 0; store.sset('pb.log', []); return true;
        case 'pb:extState': return adapter.getDiagnosticState(msg.tabId, msg.hostname);
        case 'pb:checkUpdate': return updater.check(true);
        case 'pb:getUpdateState': return updater.getState();
        case 'pb:applyUpdate': return updater.apply();
        case 'pb:captureTab': {
            try {
                const tab = await webext.tabs.get(msg.tabId);
                return await webext.tabs.captureVisibleTab(tab.windowId, { format: 'png' });
            } catch (e) { return { error: String(e) }; }
        }
        case 'pb:openLogger': return openLogger(msg.tabId, msg.diagnose);
        case 'pb:listRules': return listRules();
        case 'pb:addRule': return addRule(msg.rule || {});
        case 'pb:removeRule': return removeRule(msg.id);
        case 'pb:previewRule': return previewRule(msg.rule || {}, msg.tabId);
        case 'pb:keepPreview': return keepPreview();
        case 'pb:discardPreview': return discardPreview(msg.reload === true);
        case 'pb:getPreview': {
            const p = [ ...previews.values() ][0];
            return p ? { id: p.id, rule: p.rule, tabId: p.tabId } : null;
        }
        case 'pb:langChanged':
            await initLang();
            adapter.onLangChanged?.();
            return true;
        default: return;
        }
    }

    async function openLogger(tabId, diagnose = false) {
        const url = webext.runtime.getURL(`/pb/logger.html${tabId !== undefined ? `?tab=${tabId}` : ''}${diagnose ? '&diagnose=1' : ''}`);
        const existing = await webext.tabs.query({ url: webext.runtime.getURL('/pb/logger.html*') }).catch(( ) => []);
        if ( existing.length && !diagnose ) {
            await webext.tabs.update(existing[0].id, { active: true, url });
            try { await webext.windows.update(existing[0].windowId, { focused: true }); } catch { }
            return;
        }
        await webext.tabs.create({ url });
    }

    webext.runtime.onMessage.addListener((msg, sender, respond) => {
        if ( typeof msg?.what !== 'string' || msg.what.startsWith('pb:') === false ) { return; }
        onMessage(msg, sender).then(respond, e => {
            logEvent({ src: 'ext', level: 'error', msg: `${msg.what}: ${e?.stack || e}` });
            respond({ ok: false, error: String(e) });
        });
        return true;
    });

    webext.tabs.onRemoved.addListener(tabId => {
        tabs.delete(tabId);
        store.sremove(`pb.tab.${tabId}`);
    });

    // Navigation to another site: forget stale detection for that tab
    webext.tabs.onUpdated.addListener((tabId, info) => {
        if ( info.status !== 'loading' || !info.url ) { return; }
        const st = tabs.get(tabId);
        if ( st && hostFromURL(st.url) !== hostFromURL(info.url) ) {
            tabs.delete(tabId);
            store.sremove(`pb.tab.${tabId}`);
        }
    });

    // Surface extension-side errors in the logger
    self.addEventListener('error', ev => logEvent({ src: 'ext', level: 'error', msg: `${ev.message} @ ${ev.filename}:${ev.lineno}` }));
    self.addEventListener('unhandledrejection', ev => logEvent({ src: 'ext', level: 'error', msg: `unhandled: ${ev.reason?.stack || ev.reason}` }));

    updater.start();

    return { computeDirectives, getNeutralized, logEvent, openLogger, neutralize, unneutralize, updater };
}
