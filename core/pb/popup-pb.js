/*  Power Block - popup panel: anti-adblock status + "Neutralizar". GPLv3. */

import { initLang, langSelect, sigName, t } from './i18n.js';

const webext = globalThis.browser?.runtime ? globalThis.browser : globalThis.chrome;
const send = msg => webext.runtime.sendMessage(msg);

const ICON = {
    shield: '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24"><path d="M12 2 4 5v6c0 5 3.4 9.4 8 11 4.6-1.6 8-6 8-11V5z"/></svg>',
    log: '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24"><path d="M4 5h16v2H4zm0 6h16v2H4zm0 6h10v2H4z"/></svg>',
    diag: '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24"><path d="M10 2h4v2h-1v4.3l5.6 9.2A2 2 0 0 1 16.9 21H7.1a2 2 0 0 1-1.7-3.5L11 8.3V4h-1z"/></svg>',
    scan: '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24"><path d="M12 4V1L8 5l4 4V6a6 6 0 1 1-6 6H4a8 8 0 1 0 8-8z"/></svg>',
};

const svgNode = markup => document.importNode(
    new DOMParser().parseFromString(markup, 'image/svg+xml').documentElement, true);

const el = (tag, attrs = {}, ...children) => {
    const e = document.createElement(tag);
    for ( const [ k, v ] of Object.entries(attrs) ) {
        if ( k === 'class' ) { e.className = v; }
        else if ( k === 'icon' ) { e.append(svgNode(v)); }
        else if ( k.startsWith('on') ) { e.addEventListener(k.slice(2), v); }
        else { e.setAttribute(k, v); }
    }
    for ( const c of children ) {
        if ( c === null || c === undefined || c === false ) { continue; }
        e.append(typeof c === 'string' ? document.createTextNode(c) : c);
    }
    return e;
};

let tab;
let state;

function confidence(score) {
    if ( score >= 0.8 ) { return t('p.conf.high'); }
    if ( score >= 0.5 ) { return t('p.conf.med'); }
    return t('p.conf.low');
}

async function render() {
    const root = document.getElementById('pbPanel');
    if ( root === null ) { return; }
    root.textContent = '';
    if ( state?.ok !== true ) { return; }
    const isHTTP = /^https?:/.test(state.url || '');
    const report = state.report;
    const dets = report?.detections || [];
    const walls = report?.walls || [];
    const neutralized = state.neutralized;

    let cls = 'pb-ok', title = t('p.none'), sub = '';
    if ( isHTTP === false ) {
        cls = 'pb-idle'; title = t('p.internal');
    } else if ( report === null ) {
        cls = 'pb-idle'; title = t('p.notScanned'); sub = t('p.notScannedSub');
    } else if ( neutralized ) {
        cls = walls.length ? 'pb-warn' : 'pb-done';
        title = t('p.neutralized', neutralized.names.join(', '));
        sub = walls.length ? t('p.neutralizedWall') : t('p.neutralizedSince', neutralized.host, neutralized.since);
    } else if ( dets.length || walls.length ) {
        cls = walls.length ? 'pb-alert' : 'pb-warn';
        title = dets.length ? dets.map(d => sigName(d)).join(' + ') : t('p.unknown');
        sub = walls.length ? t('p.blockingNow') : t('p.present', confidence(dets[0].score));
    }

    root.append(el('div', { class: `pb-card ${cls}` },
        el('span', { class: 'pb-icon', icon: ICON.shield }),
        el('div', { class: 'pb-text' },
            el('div', { class: 'pb-label' }, t('p.label')),
            el('div', { class: 'pb-title' }, title),
            sub ? el('div', { class: 'pb-sub' }, sub) : null,
        ),
    ));

    if ( isHTTP && report && (dets.length || walls.length) && !neutralized ) {
        root.append(el('div', { class: 'pb-actions' },
            el('button', { class: 'pb-btn pb-primary', id: 'pbNeutralize', onclick: onNeutralize }, t('p.neutralize'))));
        if ( dets.some(d => d.hard) ) { root.append(el('div', { class: 'pb-note' }, t('p.hard'))); }
    }
    if ( neutralized ) {
        root.append(el('div', { class: 'pb-actions' }, el('button', { class: 'pb-btn', onclick: onUndo }, t('p.undo'))));
        if ( state.scriptlets === false && state.flavor === 'lite' ) {
            root.append(el('div', { class: 'pb-note' }, t('p.userScriptsTip')));
        }
    }

    if ( dets.length || walls.length ) {
        const det = el('details', { class: 'pb-evidence' }, el('summary', {}, t('p.evidence')));
        for ( const d of dets ) {
            det.append(el('div', { class: 'pb-ev-head' }, `${sigName(d)} — ${d.vendor} (${Math.round(d.score * 100)}%)`));
            for ( const e of d.evidence ) {
                det.append(el('div', { class: 'pb-ev' }, el('b', {}, t(`ev.${e.kind}`)), ' ', e.detail));
            }
        }
        for ( const w of walls ) {
            det.append(el('div', { class: 'pb-ev' }, el('b', {}, w.role === 'wall' ? t('p.wall') : t('p.backdrop')), ' ', `${w.selector} — ${w.text}`));
        }
        root.append(det);
    }

    const tool = (icon, label, tip, onclick, id) => {
        const b = el('button', { class: 'pb-tool', title: tip, onclick, icon, id });
        b.append(el('span', {}, label));
        return b;
    };
    root.append(el('div', { class: 'pb-tools' },
        tool(ICON.scan, t('p.scan'), t('p.scanTip'), onScan, 'pbScan'),
        tool(ICON.log, t('p.collector'), t('p.collectorTip'), ( ) => openLogger(false), 'pbCollector'),
        tool(ICON.diag, t('p.diagnose'), t('p.diagnoseTip'), ( ) => openLogger(true), 'pbDiagnose'),
    ));

    if ( isHTTP ) {
        const cb = el('input', { type: 'checkbox', id: 'pbRightClick' });
        cb.checked = state.rightClick === true;
        cb.addEventListener('change', async ( ) => {
            await send({ what: 'pb:setRightClick', hostname: state.hostname, enabled: cb.checked });
            webext.tabs.reload(tab.id);
        });
        root.append(el('label', { class: 'pb-switch' }, cb, ` ${t('p.rightClick')}`));
    }

    const up = state.update;
    if ( up?.available ) {
        root.append(el('div', { class: 'pb-update' },
            `${t('p.update', up.latest)} `,
            el('button', { class: 'pb-btn pb-small', onclick: ( ) => send({ what: 'pb:applyUpdate' }) }, up.auto ? t('p.updateNow') : t('p.download')),
        ));
    }

    const sel = await langSelect(( ) => location.reload());
    sel.id = 'pbLang';
    root.append(el('label', { class: 'pb-langrow' }, `${t('lang.label')}: `, sel));
}

async function refresh() {
    state = await send({ what: 'pb:getTabState', tabId: tab.id });
    await render();
}

async function onScan() {
    document.getElementById('pbPanel')?.classList.add('pb-busy');
    state = await send({ what: 'pb:rescan', tabId: tab.id });
    document.getElementById('pbPanel')?.classList.remove('pb-busy');
    await render();
}

async function onNeutralize() {
    const panel = document.getElementById('pbPanel');
    panel.classList.add('pb-busy');
    const r = await send({ what: 'pb:neutralize', tabId: tab.id });
    panel.classList.remove('pb-busy');
    if ( r?.ok !== true ) {
        panel.prepend(el('div', { class: 'pb-note pb-err' }, r?.error || t('p.failed')));
        return;
    }
    await webext.tabs.reload(tab.id);
    setTimeout(refresh, 1500);
    await refresh();
}

async function onUndo() {
    await send({ what: 'pb:unneutralize', hostname: state.hostname });
    await webext.tabs.reload(tab.id);
    await refresh();
}

function openLogger(diagnose) {
    send({ what: 'pb:openLogger', tabId: tab.id, diagnose });
    self.close();
}

// "Report" opens the Power Block diagnosis (forks must not flood upstream)
document.addEventListener('click', ev => {
    const target = ev.target instanceof Element ? ev.target.closest('#gotoReport') : null;
    if ( target === null || tab === undefined ) { return; }
    ev.stopImmediatePropagation();
    ev.preventDefault();
    openLogger(true);
}, true);

(async ( ) => {
    await initLang();
    const forced = parseInt(new URLSearchParams(location.search).get('pbTab'), 10);
    if ( Number.isInteger(forced) ) {
        tab = await webext.tabs.get(forced).catch(( ) => undefined);
    } else {
        const [ t0 ] = await webext.tabs.query({ active: true, currentWindow: true });
        tab = t0;
    }
    if ( tab === undefined ) { return; }
    await refresh();
    if ( state?.ok && state.report === null && /^https?:/.test(state.url) ) { onScan(); }
})();
