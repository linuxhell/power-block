/*  Power Block - Coletor (logger), rule creation, diagnosis. GPLv3. */

import { initLang, langSelect, sigName, t } from './i18n.js';
import { makeZip } from './zip.js';

const webext = globalThis.browser?.runtime ? globalThis.browser : globalThis.chrome;
const send = msg => webext.runtime.sendMessage(msg);
const $ = sel => document.querySelector(sel);
const $$ = sel => Array.from(document.querySelectorAll(sel));
const params = new URLSearchParams(location.search);
const manifest = webext.runtime.getManifest();

await initLang();

/******************************************************************************/
// Static texts

document.title = t('c.title');
for ( const n of $$('[data-t]') ) { n.textContent = t(n.dataset.t); }
for ( const n of $$('[data-t-placeholder]') ) { n.placeholder = t(n.dataset.tPlaceholder); }
$('#flavor').textContent = `${manifest.manifest_version === 3 ? 'Lite ' : ''}${manifest.version}`;
$('#langSlot').append(await langSelect(( ) => location.reload()));

/******************************************************************************/
// Views

function showView(name) {
    for ( const b of $$('nav button') ) { b.classList.toggle('active', b.dataset.view === name); }
    for ( const v of $$('.view') ) { v.classList.toggle('active', v.id === `view-${name}`); }
    if ( name === 'rules' ) { renderMyRules(); }
    if ( name === 'state' ) { renderState(); }
}
for ( const b of $$('nav button') ) { b.addEventListener('click', ( ) => showView(b.dataset.view)); }

/******************************************************************************/
// Helpers

const sleep = ms => new Promise(r => setTimeout(r, ms));

function stamp() {
    const d = new Date();
    const p = n => `${n}`.padStart(2, '0');
    return `${d.getFullYear()}${p(d.getMonth() + 1)}${p(d.getDate())}-${p(d.getHours())}${p(d.getMinutes())}${p(d.getSeconds())}`;
}

function download(blob, name) {
    const a = document.createElement('a');
    a.href = URL.createObjectURL(blob);
    a.download = name;
    document.body.append(a);
    a.click();
    setTimeout(( ) => { URL.revokeObjectURL(a.href); a.remove(); }, 5000);
}

const hostOf = url => { try { return new URL(url).hostname; } catch { return ''; } };
const siteOf = host => host.replace(/^www\d?\./, '');
const baseDomain = host => {
    const p = host.split('.');
    if ( p.length <= 2 ) { return host; }
    const sld = p[p.length - 2];
    if ( p[p.length - 1].length === 2 && /^(?:co|com|net|org|gov|edu|ac|or|ne)$/.test(sld) ) {
        return p.slice(-3).join('.');
    }
    return p.slice(-2).join('.');
};
const fmtTime = ts => {
    const d = new Date(ts);
    return `${d.toLocaleTimeString(undefined, { hour12: false })}.${`${d.getMilliseconds()}`.padStart(3, '0')}`;
};

let toastTimer;
function toast(text, actionLabel, action) {
    $('#toastText').textContent = text;
    const b = $('#toastAction');
    b.hidden = !actionLabel;
    b.textContent = actionLabel || '';
    b.onclick = ( ) => { action?.(); $('#toast').hidden = true; };
    $('#toast').hidden = false;
    clearTimeout(toastTimer);
    toastTimer = setTimeout(( ) => { $('#toast').hidden = true; }, 8000);
}

/******************************************************************************/
// Tabs

async function fillTabSelectors() {
    const tabs = await webext.tabs.query({});
    const want = parseInt(params.get('tab'), 10);
    for ( const sel of [ $('#tabFilter'), $('#diagTab'), $('#stateTab') ] ) {
        const keepAll = sel.id === 'tabFilter';
        const current = sel.value;
        sel.textContent = '';
        if ( keepAll ) { sel.append(new Option(t('c.allTabs'), 'all')); }
        for ( const tb of tabs ) {
            if ( /^https?:/.test(tb.url || '') === false ) { continue; }
            sel.append(new Option(`#${tb.id} ${hostOf(tb.url)} — ${(tb.title || '').slice(0, 50)}`, `${tb.id}`));
        }
        if ( current && Array.from(sel.options).some(o => o.value === current) ) {
            sel.value = current;
        } else if ( Number.isInteger(want) && Array.from(sel.options).some(o => o.value === `${want}`) ) {
            sel.value = `${want}`;
        }
    }
}

/******************************************************************************/
// My rules (cache used to show "Undo rule" on matching rows)

let myRules = [];

async function loadMyRules() {
    myRules = await send({ what: 'pb:listRules' }) || [];
}

function rulesMatching(e) {
    if ( e.src !== 'net' ) {
        const sel = e.data?.selector;
        return sel ? myRules.filter(r => r.kind === 'cosmetic' && r.selector === sel) : [];
    }
    const url = e.msg;
    const host = hostOf(url);
    const site = siteOf(hostOf(e.data?.initiator || ''));
    const noQuery = url.split(/[?#]/)[0];
    return myRules.filter(r => {
        if ( r.kind === 'cosmetic' ) { return false; }
        if ( r.url ) { return noQuery.startsWith(r.url); }
        if ( !r.host || (host !== r.host && host.endsWith(`.${r.host}`) === false) ) { return false; }
        if ( r.site && site && site !== r.site && site.endsWith(`.${r.site}`) === false ) { return false; }
        if ( r.type && r.type !== e.data?.type ) { return false; }
        return true;
    });
}

/******************************************************************************/
// Collector

const entries = [];
let paused = false;
let filterRe = null;
const MAX_ROWS = 2000;

function statusOf(e) {
    if ( e.src === 'tab' ) { return 'pageload'; }
    if ( e.src !== 'net' ) { return e.level; }
    return e.data?.status || 'ok';
}

function passes(e) {
    const tabSel = $('#tabFilter').value;
    if ( tabSel !== 'all' && `${e.tabId}` !== tabSel ) { return false; }
    const srcKey = e.src === 'tab' ? 'net' : e.src;
    const box = document.querySelector(`input[data-src="${srcKey}"]`);
    if ( box && box.checked === false ) { return false; }
    if ( e.src === 'rule' ) { return false; }
    const st = statusOf(e);
    switch ( $('#showFilter').value ) {
    case 'blocked': if ( st !== 'blocked' ) { return false; } break;
    case 'allowed': if ( st !== 'allowed' ) { return false; } break;
    case 'redirected': if ( st !== 'redirected' ) { return false; } break;
    case 'scripts': if ( e.data?.type !== 'script' ) { return false; } break;
    case 'frames': if ( e.data?.type !== 'sub_frame' && e.data?.type !== 'main_frame' ) { return false; } break;
    case 'thirdparty': {
        if ( e.src !== 'net' ) { return false; }
        const a = baseDomain(hostOf(e.msg)), b = baseDomain(hostOf(e.data?.initiator || ''));
        if ( !b || a === b ) { return false; }
        break;
    }
    case 'alerts': if ( e.level !== 'alert' ) { return false; } break;
    case 'errors': if ( e.level !== 'error' && e.level !== 'warn' && st !== 'error' ) { return false; } break;
    default: break;
    }
    if ( filterRe ) {
        const hay = `${e.msg} ${e.data?.rule?.text || ''} ${e.data?.type || ''}`;
        if ( filterRe.test(hay) === false ) { return false; }
    }
    return true;
}

function urlNode(url) {
    const span = document.createElement('span');
    span.className = 'url';
    try {
        const u = new URL(url);
        span.append(`${u.protocol}//`);
        const b = document.createElement('b');
        b.textContent = u.host;
        span.append(b, `${u.pathname}${u.search}`.slice(0, 600));
    } catch {
        span.textContent = url;
    }
    return span;
}

function btn(label, act, extra = {}) {
    const b = document.createElement('button');
    b.textContent = label;
    b.dataset.act = act;
    for ( const [ k, v ] of Object.entries(extra) ) { b.dataset[k] = v; }
    return b;
}

function rowFor(e) {
    const row = document.createElement('div');
    const st = statusOf(e);
    row.className = `row src-${e.src} st-${st} lv-${e.level}`;
    row.dataset.id = e.id;
    const line = document.createElement('div');
    line.className = 'line';
    const time = document.createElement('span');
    time.className = 'time';
    time.textContent = fmtTime(e.t);
    const status = document.createElement('span');
    status.className = 'status';
    status.textContent = e.src === 'net' || e.src === 'tab' ? t(`c.status.${st}`) : t(`c.src.${e.src}`);
    const type = document.createElement('span');
    type.className = 'type';
    type.textContent = e.data?.type || '';
    line.append(time, status, type);
    if ( e.src === 'net' || e.src === 'tab' ) {
        line.append(urlNode(e.msg));
    } else {
        const m = document.createElement('span');
        m.className = 'msg';
        m.textContent = e.msg;
        line.append(m);
    }
    row.append(line);

    const sub = document.createElement('div');
    sub.className = 'sub';
    const rule = e.data?.rule;
    if ( rule?.text ) {
        const r = document.createElement('span');
        r.className = 'rule';
        r.textContent = `${t('c.d.rule')}: ${rule.text}${rule.list ? `  ·  ${rule.list}` : ''}`;
        sub.append(r);
    }
    const acts = document.createElement('span');
    acts.className = 'acts';
    const canRule = (e.src === 'net' && /^https?:/.test(e.msg)) || Boolean(e.data?.selector);
    if ( canRule ) { acts.append(btn(t('c.createRule'), 'create')); }
    for ( const r of rulesMatching(e).slice(0, 2) ) {
        acts.append(btn(`↶ ${t('c.undoRule')}: ${r.filter.slice(0, 60)}`, 'undo', { rule: r.id }));
    }
    acts.append(btn(t('c.details'), 'details'));
    sub.append(acts);
    row.append(sub);
    return row;
}

function renderAll() {
    const box = $('#rows');
    box.textContent = '';
    const shown = entries.filter(passes).slice(-MAX_ROWS);
    const frag = document.createDocumentFragment();
    for ( const e of shown.reverse() ) { frag.append(rowFor(e)); }
    box.append(frag);
    $('#counter').textContent = t('c.count', shown.length, entries.length);
    $('#empty').hidden = shown.length !== 0;
}

function addEntry(e) {
    entries.push(e);
    if ( entries.length > 20000 ) { entries.splice(0, 5000); }
    if ( paused || passes(e) === false ) { return; }
    const box = $('#rows');
    box.prepend(rowFor(e));
    while ( box.childElementCount > MAX_ROWS ) { box.lastElementChild.remove(); }
    $('#counter').textContent = t('c.count', box.childElementCount, entries.length);
    $('#empty').hidden = true;
}

const entryById = id => entries.find(x => `${x.id}` === `${id}`);

$('#rows').addEventListener('click', async ev => {
    const b = ev.target.closest('button[data-act]');
    if ( b === null ) { return; }
    const row = b.closest('.row');
    const e = entryById(row.dataset.id);
    if ( e === undefined ) { return; }
    if ( b.dataset.act === 'details' ) { toggleDetails(row, e); }
    if ( b.dataset.act === 'create' ) { openRuleDialog(e); }
    if ( b.dataset.act === 'undo' ) {
        await send({ what: 'pb:removeRule', id: b.dataset.rule });
        await loadMyRules();
        renderAll();
        toast(t('r.removed'), t('r.reload'), ( ) => reloadTabOf(e));
    }
});

function toggleDetails(row, e) {
    const next = row.querySelector('.details');
    if ( next ) { next.remove(); return; }
    const d = document.createElement('div');
    d.className = 'details';
    const kv = (k, v) => {
        if ( v === undefined || v === null || v === '' ) { return; }
        const r = document.createElement('div');
        const kk = document.createElement('b');
        kk.textContent = `${k}: `;
        const vv = document.createElement('span');
        vv.textContent = typeof v === 'string' ? v : JSON.stringify(v);
        r.append(kk, vv);
        d.append(r);
    };
    kv(t('c.d.time'), new Date(e.t).toLocaleString());
    kv(t('c.d.tab'), e.tabId >= 0 ? `#${e.tabId}` : '');
    if ( e.src === 'net' || e.src === 'tab' ) {
        kv(t('c.d.url'), e.msg);
        kv(t('c.d.domain'), hostOf(e.msg));
        kv(t('c.d.site'), e.data?.initiator);
        kv(t('c.d.type'), e.data?.type);
        kv(t('c.d.status'), `${t(`c.status.${statusOf(e)}`)}${e.data?.statusCode ? ` (${e.data.statusCode})` : ''}${e.data?.error ? ` — ${e.data.error}` : ''}`);
        kv(t('c.d.rule'), e.data?.rule?.text);
        kv(t('c.d.list'), e.data?.rule?.list);
        kv('redirect', e.data?.redirectUrl);
    } else {
        kv(e.src, e.msg);
        if ( e.data ) {
            const pre = document.createElement('pre');
            pre.textContent = JSON.stringify(e.data, null, 2).slice(0, 4000);
            d.append(pre);
        }
    }
    const copy = btn(t('c.copyUrl'), 'copy');
    copy.addEventListener('click', async ev => {
        ev.stopPropagation();
        await navigator.clipboard.writeText(e.msg);
        copy.textContent = t('c.copied');
    });
    d.append(copy);
    row.append(d);
}

// The tab to test on: the row's tab if it still shows that site, else any
// open tab of that site.
async function tabForEntry(e) {
    const site = siteOf(hostOf(e?.data?.initiator || e?.data?.url || '')) || siteOf(hostOf(e?.msg || ''));
    const ok = tb => tb && /^https?:/.test(tb.url || '') && (site === '' || siteOf(hostOf(tb.url)).endsWith(site) || site.endsWith(siteOf(hostOf(tb.url))));
    if ( e && e.tabId >= 0 ) {
        const tb = await webext.tabs.get(e.tabId).catch(( ) => null);
        if ( ok(tb) ) { return tb.id; }
    }
    const sel = parseInt($('#tabFilter').value, 10);
    if ( Number.isInteger(sel) ) {
        const tb = await webext.tabs.get(sel).catch(( ) => null);
        if ( ok(tb) ) { return tb.id; }
    }
    const all = await webext.tabs.query({});
    const tb = all.find(ok);
    return tb ? tb.id : null;
}

async function reloadTabOf(e) {
    const id = await tabForEntry(e);
    if ( id === null ) { return; }
    const tb = await webext.tabs.update(id, { active: true }).catch(( ) => null);
    if ( tb ) { await webext.windows.update(tb.windowId, { focused: true }).catch(( ) => {}); }
    await webext.tabs.reload(id, { bypassCache: true }).catch(( ) => {});
}

/******************************************************************************/
// Rule wizard: plain-language choices; the filter syntax is generated

const UBO_TYPE = {
    script: 'script', image: 'image', sub_frame: 'subdocument', xmlhttprequest: 'xhr',
    stylesheet: 'stylesheet', media: 'media', font: 'font', other: 'other', ping: 'ping', websocket: 'websocket',
};

let dialogChoices = [];

function ruleChoices(e) {
    const out = [];
    if ( e.data?.selector ) {
        const site = siteOf(hostOf(e.data.url || '')) || siteOf(hostOf(e.msg));
        const desc = t('r.opt.hideElement', '', site);
        out.push({
            key: 'hideElement', label: desc,
            rule: { kind: 'cosmetic', filter: `${site}##${e.data.selector}`, selector: e.data.selector, site, desc: `${desc}: ${e.data.selector}` },
        });
        return out;
    }
    const url = e.msg;
    const host = hostOf(url);
    const site = siteOf(hostOf(e.data?.initiator || '')) || siteOf(host);
    const type = e.data?.type;
    const st = statusOf(e);
    const typeLabel = t(`r.type.${type}`) !== `r.type.${type}` ? t(`r.type.${type}`) : type;
    const allow = {
        key: 'allowHostSite', label: t('r.opt.allowHostSite', host, site),
        rule: { kind: 'allow', filter: `@@||${host}^$domain=${site}`, host, site, desc: t('r.opt.allowHostSite', host, site) },
    };
    if ( st === 'blocked' || st === 'redirected' ) { out.push(allow); }
    out.push({
        key: 'blockHostSite', label: t('r.opt.blockHostSite', host, site),
        rule: { kind: 'block', filter: `||${host}^$domain=${site}`, host, site, desc: t('r.opt.blockHostSite', host, site) },
    });
    if ( UBO_TYPE[type] ) {
        out.push({
            key: 'blockTypeSite', label: t('r.opt.blockTypeSite', host, site, typeLabel),
            rule: { kind: 'block', filter: `||${host}^$${UBO_TYPE[type]},domain=${site}`, host, site, type, desc: t('r.opt.blockTypeSite', host, site, typeLabel) },
        });
    }
    out.push({
        key: 'blockHostAll', label: t('r.opt.blockHostAll', host),
        rule: { kind: 'block', filter: `||${host}^`, host, desc: t('r.opt.blockHostAll', host) },
    });
    const noQuery = url.split(/[?#]/)[0];
    out.push({
        key: 'blockUrl', label: t('r.opt.blockUrl'),
        rule: { kind: 'block', filter: `|${noQuery}`, url: noQuery, desc: `${t('r.opt.blockUrl')}: ${noQuery.slice(0, 120)}` },
    });
    if ( st !== 'blocked' && st !== 'redirected' ) { out.push(allow); }
    return out;
}

function openRuleDialog(e) {
    dialogChoices = ruleChoices(e);
    const dlg = $('#ruleDialog');
    $('#ruleWhat').textContent = t('r.what', e.data?.selector || hostOf(e.msg) || e.msg);
    const box = $('#ruleOptions');
    box.textContent = '';
    dialogChoices.forEach((c, i) => {
        const label = document.createElement('label');
        const radio = document.createElement('input');
        radio.type = 'radio';
        radio.name = 'ruleChoice';
        radio.value = `${i}`;
        radio.checked = i === 0;
        radio.addEventListener('change', updatePreview);
        label.append(radio, ` ${c.label}`);
        box.append(label);
    });
    updatePreview();
    dlg.dataset.entry = e.id;
    dlg.showModal();
}

function selectedChoice() {
    const r = document.querySelector('input[name="ruleChoice"]:checked');
    return r ? dialogChoices[parseInt(r.value, 10)] : null;
}

function updatePreview() {
    $('#rulePreview').textContent = selectedChoice()?.rule.filter || '';
}

$('#ruleDialog').addEventListener('close', async ( ) => {
    const dlg = $('#ruleDialog');
    const c = selectedChoice();
    if ( c === null ) { return; }
    if ( dlg.returnValue === 'test' ) {
        const e = entryById(dlg.dataset.entry);
        const tabId = await tabForEntry(e);
        if ( tabId === null ) { toast(t('r.noTab')); return; }
        // jump to the site right away, so the reload is seen as it happens
        const tb = await webext.tabs.update(tabId, { active: true }).catch(( ) => null);
        if ( tb ) { webext.windows.update(tb.windowId, { focused: true }).catch(( ) => {}); }
        const r = await send({ what: 'pb:previewRule', rule: c.rule, tabId });
        if ( r?.ok !== true ) { toast(`${t('p.failed')}: ${r?.error || '?'}`); return; }
        showPreviewBar({ rule: c.rule, tabId });
        return;
    }
    if ( dlg.returnValue !== 'create' ) { return; }
    const r = await send({ what: 'pb:addRule', rule: c.rule });
    if ( r?.ok !== true ) { toast(t('p.failed')); return; }
    await loadMyRules();
    renderAll();
    const e = entryById(dlg.dataset.entry);
    toast(t('r.created'), t('r.reload'), ( ) => e && reloadTabOf(e));
});

function showPreviewBar(p) {
    const bar = $('#previewBar');
    if ( !p ) { bar.hidden = true; return; }
    $('#previewTitle').textContent = t('r.testing', p.rule.filter);
    bar.dataset.tab = p.tabId;
    bar.hidden = false;
}

$('#previewKeep').addEventListener('click', async ( ) => {
    const r = await send({ what: 'pb:keepPreview' });
    showPreviewBar(null);
    await loadMyRules();
    renderAll();
    if ( r?.ok ) { toast(t('r.created'), t('r.reload'), ( ) => webext.tabs.reload(parseInt($('#previewBar').dataset.tab, 10), { bypassCache: true })); }
});
$('#previewDiscard').addEventListener('click', async ( ) => {
    await send({ what: 'pb:discardPreview', reload: true });
    showPreviewBar(null);
    toast(t('r.discarded'));
});
$('#previewSite').addEventListener('click', async ( ) => {
    const tabId = parseInt($('#previewBar').dataset.tab, 10);
    const tb = await webext.tabs.get(tabId).catch(( ) => null);
    if ( tb ) {
        await webext.tabs.update(tabId, { active: true });
        try { await webext.windows.update(tb.windowId, { focused: true }); } catch { }
    }
});

/******************************************************************************/
// Live connection

let port;
function connect() {
    port = webext.runtime.connect({ name: 'pb-logger' });
    port.onMessage.addListener(msg => {
        if ( msg.what === 'backlog' ) {
            // merge: a reconnect (service worker restart) must never blank the list
            const known = new Set(entries.map(e => `${e.id}|${e.t}`));
            const fresh = msg.entries.filter(e => known.has(`${e.id}|${e.t}`) === false);
            if ( fresh.length || entries.length === 0 ) {
                entries.push(...fresh);
                entries.sort((a, b) => a.t - b.t || a.id - b.id);
                renderAll();
            }
        } else if ( msg.what === 'event' ) {
            addEntry(msg.entry);
        }
    });
    port.onDisconnect.addListener(( ) => setTimeout(connect, 1000));
}

for ( const input of $$('.toolbar input[type=checkbox], #tabFilter, #showFilter') ) {
    input.addEventListener('change', renderAll);
}
$('#search').addEventListener('input', ev => {
    const v = ev.target.value.trim();
    filterRe = null;
    if ( v ) {
        const m = /^\/(.+)\/([a-z]*)$/.exec(v);
        try { filterRe = m ? new RegExp(m[1], m[2] || 'i') : new RegExp(v.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'), 'i'); } catch { }
    }
    renderAll();
});
$('#pause').addEventListener('click', ev => {
    paused = !paused;
    ev.target.textContent = paused ? t('c.resume') : t('c.pause');
    if ( !paused ) { renderAll(); }
});
$('#clear').addEventListener('click', async ( ) => {
    await send({ what: 'pb:clearLog' });
    entries.length = 0;
    renderAll();
});
$('#export').addEventListener('click', ( ) => {
    download(new Blob([ JSON.stringify(entries, null, 1) ], { type: 'application/json' }), `power-block-coletor-${stamp()}.json`);
});

if ( manifest.manifest_version === 3 ) {
    webext.management.getSelf().then(info => {
        if ( info.installType !== 'development' ) { $('#netNote').textContent = t('c.noRuleInfo'); }
    }).catch(( ) => {});
}

/******************************************************************************/
// Page snapshot (runs inside the page, isolated world)

function pageSnapshot(includeHtml) {
    const MAX_HTML = 3 * 1024 * 1024;
    const scripts = Array.from(document.scripts).map(s => ({
        src: s.src || null, type: s.type || null, async: s.async, defer: s.defer,
        inlineLength: s.src ? 0 : (s.text || '').length,
        inlineHead: s.src ? null : (s.text || '').slice(0, 400),
        adblockMention: s.src ? null : /ad[\s_-]?block|adsbox|canRunAds|blockadblock|fuckadblock|detect/i.test(s.text || ''),
    }));
    const iframes = Array.from(document.querySelectorAll('iframe')).map(f => ({
        src: f.src, id: f.id, cls: f.className, w: f.offsetWidth, h: f.offsetHeight,
    }));
    const metas = Array.from(document.querySelectorAll('meta[name],meta[property]')).map(m => ({
        name: m.getAttribute('name') || m.getAttribute('property'), content: (m.content || '').slice(0, 200),
    }));
    let walls = [];
    try { walls = self.pbc ? self.pbc.findWalls().map(w => ({ role: w.role, selector: w.selector, text: w.text })) : []; } catch { }
    const overlays = [];
    for ( const el of document.querySelectorAll('body *') ) {
        if ( overlays.length >= 40 ) { break; }
        const s = getComputedStyle(el);
        if ( s.position !== 'fixed' ) { continue; }
        const r = el.getBoundingClientRect();
        if ( r.width * r.height < innerWidth * innerHeight * 0.05 ) { continue; }
        overlays.push({
            tag: el.localName, id: el.id, cls: typeof el.className === 'string' ? el.className.slice(0, 120) : '',
            z: s.zIndex, display: s.display, opacity: s.opacity, pointerEvents: s.pointerEvents,
            rect: [ Math.round(r.x), Math.round(r.y), Math.round(r.width), Math.round(r.height) ],
            text: (el.innerText || '').slice(0, 200),
        });
    }
    let html = null;
    if ( includeHtml ) {
        html = document.documentElement.outerHTML;
        if ( html.length > MAX_HTML ) { html = html.slice(0, MAX_HTML) + '\n<!-- truncated by Power Block -->'; }
    }
    let resources = [];
    try {
        resources = performance.getEntriesByType('resource').map(e => ({
            name: e.name, type: e.initiatorType, duration: Math.round(e.duration), size: e.transferSize,
        }));
    } catch { }
    return {
        url: location.href, title: document.title, referrer: document.referrer,
        viewport: [ innerWidth, innerHeight ], readyState: document.readyState,
        lock: self.pbc ? self.pbc.pageLockState() : null,
        scripts, iframes, metas, walls, overlays, resources,
        localStorageKeys: (( ) => { try { return Object.keys(localStorage); } catch { return []; } })(),
        cookieNames: document.cookie.split(';').map(c => c.split('=')[0].trim()).filter(Boolean),
        html,
    };
}

async function snapshot(tabId, includeHtml) {
    try {
        await webext.scripting.executeScript({ target: { tabId }, files: [ '/pb/signatures.js', '/pb/content-common.js' ] });
        const [ r ] = await webext.scripting.executeScript({ target: { tabId }, func: pageSnapshot, args: [ includeHtml ] });
        return r?.result ?? null;
    } catch (e) {
        return { error: String(e) };
    }
}

async function screenshot(tabId) {
    const me = await webext.tabs.getCurrent();
    const target = await webext.tabs.get(tabId);
    await webext.tabs.update(tabId, { active: true });
    try { await webext.windows.update(target.windowId, { focused: true }); } catch { }
    for ( let i = 0; i < 20; i++ ) {
        const tb = await webext.tabs.get(tabId);
        if ( tb.active && tb.status === 'complete' ) { break; }
        await sleep(150);
    }
    await sleep(1500);
    // The browser refuses a capture now and then (busy, window not ready yet)
    let dataURL;
    for ( let i = 0; i < 4; i++ ) {
        dataURL = await send({ what: 'pb:captureTab', tabId });
        if ( typeof dataURL === 'string' ) { break; }
        await sleep(700);
    }
    // The recording runs with the tab in the background; some walls only show
    // up once the tab is looked at, so check again while it is in front.
    let walls = [];
    try {
        const [ r ] = await webext.scripting.executeScript({ target: { tabId },
            func: ( ) => self.pbc ? self.pbc.findWalls().map(w => ({ role: w.role, selector: w.selector, text: w.text })) : [] });
        walls = r?.result || [];
    } catch { }
    if ( me ) {
        await webext.tabs.update(me.id, { active: true });
        try { await webext.windows.update(me.windowId, { focused: true }); } catch { }
    }
    if ( typeof dataURL !== 'string' ) { return { png: null, walls }; }
    const bin = atob(dataURL.split(',')[1]);
    const out = new Uint8Array(bin.length);
    for ( let i = 0; i < bin.length; i++ ) { out[i] = bin.charCodeAt(i); }
    return { png: out, walls };
}

/******************************************************************************/
// Automatic findings (RESUMO.md)

function analyze(rec, snap, st, extState, lateWalls = []) {
    const ev = rec?.events || [];
    const out = [];
    const net = ev.filter(e => e.src === 'net' && e.tabId === rec.tabId);
    const blocked = net.filter(e => e.data?.status === 'blocked');
    const redirected = net.filter(e => e.data?.status === 'redirected');
    const ruled = net.filter(e => e.data?.rule);
    const page = ev.filter(e => e.src === 'page');
    const walls = page.filter(e => /^wall-visible/.test(e.msg));
    for ( const w of [ ...(snap?.walls || []), ...lateWalls ] ) {
        if ( w.role !== 'wall' || walls.some(e => e.msg.includes(w.selector)) ) { continue; }
        walls.push({ msg: `wall-visible: ${w.role} ${w.selector} :: ${w.text}`, data: { t: Math.round(rec.stoppedAt - rec.startedAt) } });
    }
    const removedWalls = ev.filter(e => e.src === 'cleanup' && /^wall-removed: wall/.test(e.msg));
    const baits = page.filter(e => /^bait-check/.test(e.msg));
    const dialogs = page.filter(e => /^dialog\./.test(e.msg));
    const timers = page.filter(e => /^timer\.|^eval|script-inline-adblock/.test(e.msg));
    const errors = page.filter(e => /^(js-error|unhandled|console\.error|csp-violation)/.test(e.msg));
    const resErr = page.filter(e => /^resource-error/.test(e.msg));
    const detections = st?.report?.detections || [];

    out.push(`# ${t('s.title', rec.host)}`);
    out.push(t('s.url', rec.url));
    out.push(t('s.rec', new Date(rec.startedAt).toISOString(), Math.round((rec.stoppedAt - rec.startedAt) / 1000)));
    out.push(t('s.ver', `${extState?.flavor} ${extState?.version} — ${extState?.userAgent || navigator.userAgent}`));
    out.push('');
    out.push(`## ${t('s.detected')}`);
    if ( detections.length === 0 ) { out.push(`- ${t('s.noneSig')}`); }
    for ( const d of detections ) {
        out.push(`- **${sigName(d)}** (${d.vendor}) — ${Math.round(d.score * 100)}%`);
        for ( const e of d.evidence ) { out.push(`  - ${e.kind}: ${e.detail}`); }
    }
    out.push(`- ${t('s.neutralized', st?.neutralized ? `${t('s.yes')} (${st.neutralized.names.join(', ')})` : t('s.no'))}`);
    out.push(`- ${t('s.scriptlets', st?.scriptlets ? t('s.yes') : t('s.noUS'))}`);
    out.push('');
    out.push(`## ${t('s.findings')}`);
    const finding = s => out.push(`- ${s}`);
    finding(walls.length ? t('s.wallSeen', walls.length, walls[0].data?.t ?? '?', walls[0].msg.slice(0, 200)) : t('s.noWall'));
    if ( removedWalls.length ) { finding(t('s.wallRemoved', removedWalls.length, removedWalls[0].msg.slice(0, 200))); }
    if ( baits.length ) {
        finding(t('s.bait', baits.length, baits[0].msg));
        if ( baits[0].data?.stack ) { finding(t('s.origin', baits[0].data.stack)); }
    }
    const baitNet = blocked.filter(e => /ads?\.js|adsbygoogle|pagead|doubleclick|googlesyndication|prebid|advert/i.test(e.msg));
    if ( baitNet.length ) { finding(t('s.baitNet', baitNet.length, baitNet[0].msg, baitNet[0].data?.rule?.text || '?')); }
    const resBait = resErr.filter(e => /ads?|bait|adsbygoogle|pagead/i.test(e.msg));
    if ( resBait.length ) { finding(t('s.resBait', resBait[0].msg)); }
    if ( dialogs.length ) { finding(t('s.dialogs', dialogs.map(d => d.msg).join(' | ').slice(0, 300))); }
    if ( timers.length ) { finding(t('s.timers', timers.length, timers[0].msg.slice(0, 300))); }
    if ( errors.length ) { finding(t('s.errors', errors.length, errors[0].msg.slice(0, 200))); }
    if ( page.some(e => /^page-locked/.test(e.msg)) ) { finding(t('s.locked')); }
    if ( page.length === 0 ) { finding(t('s.noRec')); }
    finding(t('s.net', net.length, blocked.length, redirected.length, ruled.length));
    if ( snap?.overlays?.length ) { finding(t('s.overlays', snap.overlays.length)); }
    out.push('');
    out.push(`## ${t('s.blocks')}`);
    const seen = new Set();
    for ( const e of [ ...blocked, ...redirected ].slice(0, 200) ) {
        const k = e.msg.split('?')[0];
        if ( seen.has(k) ) { continue; }
        seen.add(k);
        out.push(`- [${e.data?.status}] ${e.data?.type || ''} ${e.msg.slice(0, 200)}  ← ${e.data?.rule?.text || '?'}${e.data?.rule?.list ? ` (${e.data.rule.list})` : ''}`);
    }
    out.push('');
    out.push(`## ${t('s.suggest')}`);
    if ( walls.length && !st?.neutralized ) {
        out.push(`- ${t('s.sugNeutralize')}`);
    } else if ( (walls.length || removedWalls.length) && st?.neutralized ) {
        out.push(`- ${t('s.sugAttach')}`);
        if ( baits.length ) { out.push(`- ${t('s.sugBait')}`); }
        if ( baitNet.length ) { out.push(`- ${t('s.sugException', baitNet[0].msg.split('?')[0])}`); }
    } else {
        out.push(`- ${t('s.sugNothing')}`);
    }
    return out.join('\n');
}

/******************************************************************************/
// Diagnosis

const steps = $('#diagSteps');
const step = text => {
    const li = document.createElement('li');
    li.textContent = text;
    steps.append(li);
    return li;
};

function waitTabComplete(tabId, timeout = 30000) {
    return new Promise(resolve => {
        const done = ( ) => { webext.tabs.onUpdated.removeListener(listener); clearTimeout(timer); resolve(); };
        const listener = (id, info) => { if ( id === tabId && info.status === 'complete' ) { done(); } };
        const timer = setTimeout(done, timeout);
        webext.tabs.onUpdated.addListener(listener);
    });
}

async function recordOnce(tabId, seconds, label) {
    const s = step(t('d.starting', label));
    const r = await send({ what: 'pb:recStart', tabId });
    if ( r?.ok !== true ) { s.textContent = t('d.failed', label, r?.error || '?'); return null; }
    s.textContent = t('d.reloading', label, r.host);
    await webext.tabs.reload(tabId, { bypassCache: true });
    await waitTabComplete(tabId);
    for ( let i = seconds; i > 0; i-- ) {
        s.textContent = t('d.recording', label, i);
        await sleep(1000);
    }
    await send({ what: 'pb:rescan', tabId });
    const rec = await send({ what: 'pb:recStop' });
    s.textContent = t('d.recorded', label, rec?.events?.length ?? 0);
    return rec;
}

async function runDiagnosis() {
    const tabId = parseInt($('#diagTab').value, 10);
    if ( Number.isInteger(tabId) === false ) { return; }
    const seconds = Math.min(90, Math.max(5, parseInt($('#diagSeconds').value, 10) || 30));
    $('#diagStart').disabled = true;
    steps.textContent = '';
    $('#diagSummary').textContent = '';
    const files = [];
    try {
        const rec = await recordOnce(tabId, seconds, t('d.rec1'));
        if ( rec === null ) { return; }
        let st = await send({ what: 'pb:getTabState', tabId });
        const s2 = step(t('d.collect'));
        const snap = await snapshot(tabId, $('#diagHtml').checked);
        const extState = await send({ what: 'pb:extState', tabId, hostname: st?.hostname });
        s2.textContent += ' ✓';
        let shot = null;
        if ( $('#diagShot').checked ) {
            const s3 = step(t('d.shotStep'));
            shot = await screenshot(tabId).catch(( ) => null);
            s3.textContent += shot?.png ? ' ✓' : ` ${t('d.unavailable')}`;
        }
        const summary = analyze(rec, snap, st, extState, shot?.walls);
        files.push({ name: 'RESUMO.md', data: summary });
        files.push({ name: 'events.jsonl', data: rec.events.map(e => JSON.stringify(e)).join('\n') });
        files.push({ name: 'tab-state.json', data: st });
        files.push({ name: 'extension-state.json', data: extState });
        if ( snap ) {
            const { html, ...rest } = snap;
            files.push({ name: 'page.json', data: rest });
            if ( html ) { files.push({ name: 'page.html', data: html }); }
        }
        if ( shot?.png ) { files.push({ name: 'screenshot.png', data: shot.png }); }
        files.push({ name: 'meus-filtros.txt', data: extState?.myFilters || '' });
        files.push({ name: 'minhas-regras.json', data: await send({ what: 'pb:listRules' }) });

        if ( $('#diagNeutral').checked && !st?.neutralized ) {
            step(t('d.applyN'));
            await send({ what: 'pb:neutralize', tabId });
            const rec2 = await recordOnce(tabId, seconds, t('d.rec2'));
            const st2 = await send({ what: 'pb:getTabState', tabId });
            if ( rec2 ) {
                files.push({ name: 'neutralizado/RESUMO.md', data: analyze(rec2, null, st2, extState) });
                files.push({ name: 'neutralizado/events.jsonl', data: rec2.events.map(e => JSON.stringify(e)).join('\n') });
                files.push({ name: 'neutralizado/tab-state.json', data: st2 });
            }
            st = st2;
        }
        files.push({ name: 'LEIA-ME.txt', data: t('d.readme') });
        const s4 = step(t('d.zip'));
        const zip = await makeZip(files);
        const host = (st?.host || 'site').replace(/[^\w.-]/g, '_');
        download(zip, `power-block-diagnostico-${host}-${stamp()}.zip`);
        s4.textContent = t('d.done', Math.round(zip.size / 1024));
        $('#diagSummary').textContent = summary;
    } catch (e) {
        step(t('d.error', e?.stack || e));
        await send({ what: 'pb:recStop' });
    } finally {
        $('#diagStart').disabled = false;
    }
}
$('#diagStart').addEventListener('click', runDiagnosis);

/******************************************************************************/
// My rules view

async function renderMyRules() {
    await loadMyRules();
    const tb = $('#rulesTable tbody');
    tb.textContent = '';
    if ( myRules.length === 0 ) {
        const td = tb.insertRow().insertCell();
        td.colSpan = 4;
        td.textContent = t('mr.none');
    }
    for ( const r of myRules ) {
        const tr = tb.insertRow();
        tr.className = `rk-${r.kind || 'block'}`;
        tr.insertCell().textContent = r.desc || '';
        const code = document.createElement('code');
        code.textContent = r.filter;
        tr.insertCell().append(code);
        tr.insertCell().textContent = r.ts ? new Date(r.ts).toLocaleString() : '';
        const b = document.createElement('button');
        b.textContent = t('mr.remove');
        b.addEventListener('click', async ( ) => {
            await send({ what: 'pb:removeRule', id: r.id });
            await renderMyRules();
            renderAll();
        });
        tr.insertCell().append(b);
    }
    const list = await send({ what: 'pb:listNeutralized' }) || [];
    const tn = $('#neutralTable tbody');
    tn.textContent = '';
    if ( list.length === 0 ) {
        const td = tn.insertRow().insertCell();
        td.colSpan = 4;
        td.textContent = t('mr.none');
    }
    for ( const n of list ) {
        const tr = tn.insertRow();
        tr.insertCell().textContent = n.host;
        tr.insertCell().textContent = n.names.join(', ');
        tr.insertCell().textContent = n.since;
        const b = document.createElement('button');
        b.textContent = t('mr.remove');
        b.addEventListener('click', async ( ) => {
            await send({ what: 'pb:unneutralize', hostname: n.host });
            renderMyRules();
        });
        tr.insertCell().append(b);
    }
}

async function renderState() {
    const tabId = parseInt($('#stateTab').value, 10);
    let hostname;
    try { hostname = new URL((await webext.tabs.get(tabId)).url).hostname; } catch { }
    const [ ext, tab, update ] = await Promise.all([
        send({ what: 'pb:extState', tabId, hostname }),
        Number.isInteger(tabId) ? send({ what: 'pb:getTabState', tabId }) : null,
        send({ what: 'pb:getUpdateState' }),
    ]);
    $('#statePre').textContent = JSON.stringify({ update, tab, extension: ext }, null, 2);
}
$('#stateRefresh').addEventListener('click', renderState);
$('#stateTab').addEventListener('change', renderState);

/******************************************************************************/

await fillTabSelectors();
await loadMyRules();
showPreviewBar(await send({ what: 'pb:getPreview' }));
// NOT async: a listener returning a promise would answer (with undefined)
// every message sent by other extension pages, e.g. the popup's.
webext.runtime.onMessage.addListener(msg => {
    if ( msg?.what !== 'pb:previewChanged' ) { return; }
    (async ( ) => {
        showPreviewBar(await send({ what: 'pb:getPreview' }));
        await loadMyRules();
        renderAll();
    })();
});
connect();
setInterval(( ) => { try { port.postMessage({ what: 'ping' }); } catch { } }, 10000);
if ( params.get('diagnose') ) { showView('diag'); }
webext.tabs.onUpdated.addListener((id, info) => { if ( info.status === 'complete' ) { fillTabSelectors(); } });
webext.tabs.onRemoved.addListener(fillTabSelectors);
