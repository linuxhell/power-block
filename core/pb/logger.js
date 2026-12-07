/*  Power Block - logger & site diagnosis UI. GPLv3. */

import { makeZip } from './zip.js';

const webext = globalThis.browser?.runtime ? globalThis.browser : globalThis.chrome;
const send = msg => webext.runtime.sendMessage(msg);
const $ = sel => document.querySelector(sel);
const $$ = sel => Array.from(document.querySelectorAll(sel));
const params = new URLSearchParams(location.search);
const manifest = webext.runtime.getManifest();

$('#flavor').textContent = `${/lite/i.test(manifest.name) || manifest.manifest_version === 3 ? 'Lite ' : ''}${manifest.version}`;

/******************************************************************************/
// Views

function showView(name) {
    for ( const b of $$('nav button') ) { b.classList.toggle('active', b.dataset.view === name); }
    for ( const v of $$('.view') ) { v.classList.toggle('active', v.id === `view-${name}`); }
    if ( name === 'rules' ) { renderNeutralized(); }
    if ( name === 'state' ) { renderState(); }
}
for ( const b of $$('nav button') ) { b.addEventListener('click', ( ) => showView(b.dataset.view)); }

/******************************************************************************/
// Tabs selectors

const tabTitles = new Map();

async function fillTabSelectors() {
    const tabs = await webext.tabs.query({});
    const want = parseInt(params.get('tab'), 10);
    for ( const sel of [ $('#tabFilter'), $('#diagTab'), $('#stateTab') ] ) {
        const keepAll = sel.id === 'tabFilter';
        const current = sel.value;
        sel.textContent = '';
        if ( keepAll ) { sel.append(new Option('Todas as abas', 'all')); }
        for ( const t of tabs ) {
            if ( /^https?:/.test(t.url || '') === false ) { continue; }
            tabTitles.set(t.id, t.title || t.url);
            let host = '';
            try { host = new URL(t.url).hostname; } catch { }
            sel.append(new Option(`#${t.id} ${host} — ${(t.title || '').slice(0, 50)}`, `${t.id}`));
        }
        if ( current && Array.from(sel.options).some(o => o.value === current) ) {
            sel.value = current;
        } else if ( Number.isInteger(want) && Array.from(sel.options).some(o => o.value === `${want}`) ) {
            sel.value = `${want}`;
        }
    }
}

/******************************************************************************/
// Live log

const entries = [];
let paused = false;
let filterRe = null;
const MAX_ROWS = 3000;

const fmtTime = t => {
    const d = new Date(t);
    return `${d.toLocaleTimeString('pt-BR', { hour12: false })}.${`${d.getMilliseconds()}`.padStart(3, '0')}`;
};

function levelLabel(e) {
    if ( e.src === 'net' ) { return e.data?.status || e.level; }
    return e.level;
}

function passes(e) {
    const tabSel = $('#tabFilter').value;
    if ( tabSel !== 'all' && `${e.tabId}` !== tabSel ) { return false; }
    const srcBox = document.querySelector(`input[data-src="${e.src}"]`);
    if ( srcBox && srcBox.checked === false ) { return false; }
    const lv = $('#levelFilter').value;
    if ( lv === 'important' && /^(debug|pending)$/.test(e.level) && e.src !== 'rule' ) { return false; }
    if ( lv === 'block' && !(e.level === 'block' || e.level === 'redirect' || e.src === 'rule') ) { return false; }
    if ( lv === 'alert' && e.level !== 'alert' ) { return false; }
    if ( lv === 'error' && e.level !== 'error' && e.level !== 'warn' ) { return false; }
    if ( filterRe ) {
        const hay = `${e.msg} ${e.data ? JSON.stringify(e.data) : ''}`;
        if ( filterRe.test(hay) === false ) { return false; }
    }
    return true;
}

function rowFor(e) {
    const tr = document.createElement('tr');
    tr.className = `lv-${e.level} src-${e.src}`;
    const cells = [
        fmtTime(e.t),
        e.tabId !== undefined && e.tabId >= 0 ? `${e.tabId}` : '',
        e.src,
        levelLabel(e) + (e.data?.type ? ` · ${e.data.type}` : ''),
    ];
    for ( const c of cells ) {
        const td = document.createElement('td');
        td.textContent = c;
        tr.append(td);
    }
    const td = document.createElement('td');
    td.className = 'msg';
    const main = document.createElement('div');
    main.textContent = e.msg;
    td.append(main);
    const rule = e.data?.rule;
    if ( rule ) {
        const r = document.createElement('div');
        r.className = 'rule';
        r.textContent = `regra: ${rule}`;
        td.append(r);
    }
    tr.append(td);
    tr.addEventListener('click', ( ) => {
        const next = tr.nextElementSibling;
        if ( next?.classList.contains('details') ) { next.remove(); return; }
        const d = document.createElement('tr');
        d.className = 'details';
        const dd = document.createElement('td');
        dd.colSpan = 5;
        const pre = document.createElement('pre');
        pre.textContent = JSON.stringify(e, null, 2);
        dd.append(pre);
        d.append(dd);
        tr.after(d);
    });
    return tr;
}

function renderAll() {
    const tbody = $('#log tbody');
    tbody.textContent = '';
    const frag = document.createDocumentFragment();
    const shown = entries.filter(passes).slice(-MAX_ROWS);
    for ( const e of shown.reverse() ) { frag.append(rowFor(e)); }
    tbody.append(frag);
    $('#counter').textContent = `${shown.length} / ${entries.length} eventos`;
}

function addEntry(e) {
    entries.push(e);
    if ( entries.length > 20000 ) { entries.splice(0, 5000); }
    if ( paused || passes(e) === false ) { return; }
    const tbody = $('#log tbody');
    tbody.prepend(rowFor(e));
    while ( tbody.rows.length > MAX_ROWS ) { tbody.lastElementChild.remove(); }
    $('#counter').textContent = `${tbody.rows.length} / ${entries.length} eventos`;
}

let port;
function connect() {
    port = webext.runtime.connect({ name: 'pb-logger' });
    port.onMessage.addListener(msg => {
        if ( msg.what === 'backlog' ) {
            entries.length = 0;
            entries.push(...msg.entries);
            renderAll();
        } else if ( msg.what === 'event' ) {
            addEntry(msg.entry);
        }
    });
    port.onDisconnect.addListener(( ) => setTimeout(connect, 1000));
}
connect();
setInterval(( ) => { try { port.postMessage({ what: 'ping' }); } catch { } }, 20000);

for ( const input of $$('.toolbar input[type=checkbox], #tabFilter, #levelFilter') ) {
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
    ev.target.textContent = paused ? 'Continuar' : 'Pausar';
    if ( !paused ) { renderAll(); }
});
$('#clear').addEventListener('click', async ( ) => {
    await send({ what: 'pb:clearLog' });
    entries.length = 0;
    renderAll();
});
$('#export').addEventListener('click', ( ) => {
    download(new Blob([ JSON.stringify(entries, null, 1) ], { type: 'application/json' }), `power-block-log-${stamp()}.json`);
});

if ( manifest.permissions?.includes('declarativeNetRequestFeedback') === false && manifest.manifest_version === 3 ) {
    $('#netNote').textContent = 'Regras correspondentes só aparecem quando a extensão é carregada sem empacotar (modo desenvolvedor).';
}

/******************************************************************************/
// Helpers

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

const sleep = ms => new Promise(r => setTimeout(r, ms));

function waitTabComplete(tabId, timeout = 30000) {
    return new Promise(resolve => {
        const done = ( ) => { webext.tabs.onUpdated.removeListener(listener); clearTimeout(timer); resolve(); };
        const listener = (id, info) => { if ( id === tabId && info.status === 'complete' ) { done(); } };
        const timer = setTimeout(done, timeout);
        webext.tabs.onUpdated.addListener(listener);
    });
}

/******************************************************************************/
// Page snapshot (runs inside the page, isolated world)

function pageSnapshot(includeHtml) {
    const MAX_HTML = 3 * 1024 * 1024;
    const scripts = Array.from(document.scripts).map(s => ({
        src: s.src || null,
        type: s.type || null,
        async: s.async, defer: s.defer,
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
    // wait until the site tab is really the visible one
    for ( let i = 0; i < 20; i++ ) {
        const t = await webext.tabs.get(tabId);
        if ( t.active && t.status === 'complete' ) { break; }
        await sleep(150);
    }
    await sleep(500);
    const dataURL = await send({ what: 'pb:captureTab', tabId });
    if ( me ) {
        await webext.tabs.update(me.id, { active: true });
        try { await webext.windows.update(me.windowId, { focused: true }); } catch { }
    }
    if ( typeof dataURL !== 'string' ) { return null; }
    const bin = atob(dataURL.split(',')[1]);
    const out = new Uint8Array(bin.length);
    for ( let i = 0; i < bin.length; i++ ) { out[i] = bin.charCodeAt(i); }
    return out;
}

/******************************************************************************/
// Automatic findings: the part that makes the report "surgical"

function analyze(rec, snap, st, extState) {
    const ev = rec?.events || [];
    const out = [];
    const net = ev.filter(e => e.src === 'net' && e.tabId === rec.tabId);
    const blocked = net.filter(e => e.data?.status === 'blocked');
    const redirected = net.filter(e => e.data?.status === 'redirected');
    const rules = ev.filter(e => e.src === 'rule');
    const page = ev.filter(e => e.src === 'page');
    const walls = page.filter(e => /^wall-visible/.test(e.msg));
    const baits = page.filter(e => /^bait-check/.test(e.msg));
    const dialogs = page.filter(e => /^dialog\./.test(e.msg));
    const timers = page.filter(e => /^timer\.|^eval|script-inline-adblock/.test(e.msg));
    const errors = page.filter(e => /^(js-error|unhandled|console\.error|csp-violation)/.test(e.msg));
    const resErr = page.filter(e => /^resource-error/.test(e.msg));
    const detections = st?.report?.detections || [];

    out.push(`# Diagnóstico Power Block — ${rec.host}`);
    out.push(`URL: ${rec.url}`);
    out.push(`Gravação: ${new Date(rec.startedAt).toISOString()} (${Math.round((rec.stoppedAt - rec.startedAt) / 1000)} s)`);
    out.push(`Versão: ${extState?.flavor} ${extState?.version} — ${extState?.userAgent || navigator.userAgent}`);
    out.push('');
    out.push('## Anti-adblock detectado');
    if ( detections.length === 0 ) { out.push('- nenhum por assinatura'); }
    for ( const d of detections ) {
        out.push(`- **${d.name}** (${d.vendor}) — ${Math.round(d.score * 100)}%`);
        for ( const e of d.evidence ) { out.push(`  - ${e.kind}: ${e.detail}`); }
    }
    out.push(`- neutralizado: ${st?.neutralized ? `sim (${st.neutralized.names.join(', ')})` : 'não'}`);
    out.push(`- scriptlets (+js) disponíveis: ${st?.scriptlets ? 'sim' : 'NÃO (scripts de usuário desativados)'}`);
    out.push('');
    out.push('## Achados');
    const finding = s => out.push(`- ${s}`);
    if ( walls.length ) {
        finding(`Parede anti-adblock VISÍVEL (${walls.length}x). Primeira em +${walls[0].data?.t ?? '?'}ms: ${walls[0].msg.slice(0, 200)}`);
    } else {
        finding('Nenhuma parede anti-adblock visível durante a gravação.');
    }
    if ( baits.length ) {
        finding(`O site checou ${baits.length} isca(s) escondida(s) pelos filtros — detecção por ISCA (cosmética). Ex.: ${baits[0].msg}`);
        if ( baits[0].data?.stack ) { finding(`  origem: ${baits[0].data.stack}`); }
    }
    const baitNet = blocked.filter(e => /ads?\.js|adsbygoogle|pagead|doubleclick|googlesyndication|prebid|advert/i.test(e.msg));
    if ( baitNet.length ) {
        finding(`${baitNet.length} requisição(ões)-isca bloqueada(s) — detecção por REDE provável. Ex.: ${baitNet[0].msg} (regra ${baitNet[0].data?.rule || '?'})`);
    }
    const resBait = resErr.filter(e => /ads?|bait|adsbygoogle|pagead/i.test(e.msg));
    if ( resBait.length ) {
        finding(`Página observou falha de carregamento de recurso de anúncio (onerror): ${resBait[0].msg}`);
    }
    if ( dialogs.length ) { finding(`Janelas alert/confirm: ${dialogs.map(d => d.msg).join(' | ').slice(0, 300)}`); }
    if ( timers.length ) { finding(`Código anti-adblock executado via timer/eval/inline (${timers.length}). Ex.: ${timers[0].msg.slice(0, 300)}`); }
    if ( errors.length ) { finding(`${errors.length} erro(s) JS/CSP na página. Ex.: ${errors[0].msg.slice(0, 200)}`); }
    if ( page.some(e => /^page-locked/.test(e.msg)) ) { finding('Rolagem/cliques da página travados (overflow hidden / pointer-events none).'); }
    if ( page.length === 0 ) { finding('ATENÇÃO: o gravador não registrou eventos (página não recarregou, CSP ou frame sem acesso).'); }
    finding(`Rede: ${net.length} requisições, ${blocked.length} bloqueadas, ${redirected.length} redirecionadas, ${rules.length} regras DNR casadas.`);
    if ( snap?.overlays?.length ) { finding(`Overlays fixos grandes no fim: ${snap.overlays.length} (ver page.json).`); }
    out.push('');
    out.push('## Bloqueios (rede)');
    const seen = new Set();
    for ( const e of [ ...blocked, ...redirected ].slice(0, 200) ) {
        const k = e.msg.split('?')[0];
        if ( seen.has(k) ) { continue; }
        seen.add(k);
        out.push(`- [${e.data?.status}] ${e.data?.type || ''} ${e.msg.slice(0, 200)}  ← ${e.data?.rule || 'regra ?'}`);
    }
    out.push('');
    out.push('## Sugestão automática');
    if ( walls.length && !st?.neutralized ) {
        out.push('- Clique em “Neutralizar” no popup e repita o diagnóstico (ou marque a 2ª gravação).');
    } else if ( walls.length && st?.neutralized ) {
        out.push('- Neutralização não bastou: anexe este .zip ao relatório para uma regra/versão nova.');
        if ( baits.length ) { out.push('- Detecção por isca: o defuser deveria mascarar; ver stack em events.jsonl.'); }
        if ( baitNet.length ) { out.push(`- Considere exceção/redirect para ${baitNet[0].msg.split('?')[0]}`); }
    } else {
        out.push('- Nada bloqueando a página nesta gravação.');
    }
    return out.join('\n');
}

/******************************************************************************/
// Diagnosis flow

const steps = $('#diagSteps');
const step = text => {
    const li = document.createElement('li');
    li.textContent = text;
    steps.append(li);
    return li;
};

async function recordOnce(tabId, seconds, label) {
    const s = step(`${label}: iniciando gravador…`);
    const r = await send({ what: 'pb:recStart', tabId });
    if ( r?.ok !== true ) { s.textContent += ` falhou (${r?.error || '?'})`; return null; }
    s.textContent = `${label}: recarregando ${r.host}…`;
    await webext.tabs.reload(tabId, { bypassCache: true });
    await waitTabComplete(tabId);
    for ( let i = seconds; i > 0; i-- ) {
        s.textContent = `${label}: gravando… ${i}s`;
        await sleep(1000);
    }
    await send({ what: 'pb:rescan', tabId });
    const rec = await send({ what: 'pb:recStop' });
    s.textContent = `${label}: ${rec?.events?.length ?? 0} eventos gravados ✓`;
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
        const rec = await recordOnce(tabId, seconds, 'Gravação 1');
        if ( rec === null ) { return; }
        let st = await send({ what: 'pb:getTabState', tabId });
        const s2 = step('Coletando página e estado interno…');
        const snap = await snapshot(tabId, $('#diagHtml').checked);
        const extState = await send({ what: 'pb:extState', tabId, hostname: st?.hostname });
        s2.textContent += ' ✓';
        let shot = null;
        if ( $('#diagShot').checked ) {
            const s3 = step('Captura de tela…');
            shot = await screenshot(tabId).catch(( ) => null);
            s3.textContent += shot ? ' ✓' : ' (indisponível)';
        }
        const summary = analyze(rec, snap, st, extState);

        files.push({ name: 'RESUMO.md', data: summary });
        files.push({ name: 'events.jsonl', data: rec.events.map(e => JSON.stringify(e)).join('\n') });
        files.push({ name: 'tab-state.json', data: st });
        files.push({ name: 'extension-state.json', data: extState });
        if ( snap ) {
            const { html, ...rest } = snap;
            files.push({ name: 'page.json', data: rest });
            if ( html ) { files.push({ name: 'page.html', data: html }); }
        }
        if ( shot ) { files.push({ name: 'screenshot.png', data: shot }); }
        files.push({ name: 'meus-filtros.txt', data: extState?.myFilters || '' });

        if ( $('#diagNeutral').checked && !st?.neutralized ) {
            step('Aplicando neutralização para a 2ª gravação…');
            await send({ what: 'pb:neutralize', tabId });
            const rec2 = await recordOnce(tabId, seconds, 'Gravação 2 (neutralizado)');
            const st2 = await send({ what: 'pb:getTabState', tabId });
            if ( rec2 ) {
                files.push({ name: 'neutralizado/RESUMO.md', data: analyze(rec2, null, st2, extState) });
                files.push({ name: 'neutralizado/events.jsonl', data: rec2.events.map(e => JSON.stringify(e)).join('\n') });
                files.push({ name: 'neutralizado/tab-state.json', data: st2 });
            }
            st = st2;
        }

        files.push({ name: 'LEIA-ME.txt', data: [
            'Relatório de diagnóstico do Power Block.',
            'Anexe este .zip em uma issue: https://github.com/linuxhell/power-block/issues/new',
            '',
            'RESUMO.md            achados automáticos (comece por aqui)',
            'events.jsonl         todos os eventos: rede, regras, gravador da página, detector, defuser',
            'tab-state.json       detecção de anti-adblock desta aba',
            'extension-state.json configuração, listas ativas, regras dinâmicas, scripts registrados',
            'page.json / .html    estrutura da página no fim da gravação',
            'screenshot.png       como a página estava',
        ].join('\n') });

        const s4 = step('Gerando .zip…');
        const zip = await makeZip(files);
        const host = (st?.host || 'site').replace(/[^\w.-]/g, '_');
        download(zip, `power-block-diagnostico-${host}-${stamp()}.zip`);
        s4.textContent = `Arquivo gerado (${Math.round(zip.size / 1024)} KB) ✓`;
        $('#diagSummary').textContent = summary;
    } catch (e) {
        step(`Erro: ${e?.stack || e}`);
        await send({ what: 'pb:recStop' });
    } finally {
        $('#diagStart').disabled = false;
    }
}
$('#diagStart').addEventListener('click', runDiagnosis);

/******************************************************************************/

async function renderNeutralized() {
    const list = await send({ what: 'pb:listNeutralized' }) || [];
    const tbody = $('#neutralTable tbody');
    tbody.textContent = '';
    if ( list.length === 0 ) {
        const tr = tbody.insertRow();
        const td = tr.insertCell();
        td.colSpan = 4;
        td.textContent = 'Nenhum site neutralizado.';
        return;
    }
    for ( const n of list ) {
        const tr = tbody.insertRow();
        tr.insertCell().textContent = n.host;
        tr.insertCell().textContent = n.names.join(', ');
        tr.insertCell().textContent = n.since;
        const b = document.createElement('button');
        b.textContent = 'Remover';
        b.addEventListener('click', async ( ) => {
            await send({ what: 'pb:unneutralize', hostname: n.host });
            renderNeutralized();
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

fillTabSelectors().then(( ) => {
    if ( params.get('diagnose') ) { showView('diag'); }
});
webext.tabs.onUpdated.addListener((id, info) => { if ( info.status === 'complete' ) { fillTabSelectors(); } });
webext.tabs.onRemoved.addListener(fillTabSelectors);
