/*  Power Block - popup panel: anti-adblock status + "Neutralizar". GPLv3. */

const webext = globalThis.browser?.runtime ? globalThis.browser : globalThis.chrome;
const send = msg => webext.runtime.sendMessage(msg);

const ICON = {
    shield: '<svg viewBox="0 0 24 24"><path d="M12 2 4 5v6c0 5 3.4 9.4 8 11 4.6-1.6 8-6 8-11V5z"/></svg>',
    log: '<svg viewBox="0 0 24 24"><path d="M4 5h16v2H4zm0 6h16v2H4zm0 6h10v2H4z"/></svg>',
    diag: '<svg viewBox="0 0 24 24"><path d="M10 2h4v2h-1v4.3l5.6 9.2A2 2 0 0 1 16.9 21H7.1a2 2 0 0 1-1.7-3.5L11 8.3V4h-1z"/></svg>',
    scan: '<svg viewBox="0 0 24 24"><path d="M12 4V1L8 5l4 4V6a6 6 0 1 1-6 6H4a8 8 0 1 0 8-8z"/></svg>',
};

const el = (tag, attrs = {}, ...children) => {
    const e = document.createElement(tag);
    for ( const [ k, v ] of Object.entries(attrs) ) {
        if ( k === 'class' ) { e.className = v; }
        else if ( k === 'html' ) { e.innerHTML = v; }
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
    if ( score >= 0.8 ) { return 'alta'; }
    if ( score >= 0.5 ) { return 'média'; }
    return 'baixa';
}

function render() {
    const root = document.getElementById('pbPanel');
    if ( root === null ) { return; }
    root.textContent = '';
    if ( state?.ok !== true ) { return; }
    const isHTTP = /^https?:/.test(state.url || '');
    const report = state.report;
    const dets = report?.detections || [];
    const walls = report?.walls || [];
    const neutralized = state.neutralized;

    // Status card
    let cls = 'pb-ok', title = 'Nenhum anti-adblock detectado', sub = '';
    if ( isHTTP === false ) {
        cls = 'pb-idle'; title = 'Página interna do navegador';
    } else if ( report === null ) {
        cls = 'pb-idle'; title = 'Ainda não analisada'; sub = 'Clique em “Analisar” ou recarregue a página.';
    } else if ( neutralized ) {
        cls = walls.length ? 'pb-warn' : 'pb-done';
        title = `Neutralizado: ${neutralized.names.join(', ')}`;
        sub = walls.length
            ? 'A parede anti-adblock ainda aparece. Use “Diagnosticar” para gerar o relatório .zip.'
            : `Regra ativa em ${neutralized.host} desde ${neutralized.since}.`;
    } else if ( dets.length || walls.length ) {
        cls = walls.length ? 'pb-alert' : 'pb-warn';
        title = dets.length ? dets.map(d => d.name).join(' + ') : 'Anti-adblock desconhecido';
        sub = walls.length
            ? 'Está bloqueando a página agora.'
            : `Presente na página (confiança ${confidence(dets[0].score)}).`;
    }

    const card = el('div', { class: `pb-card ${cls}` },
        el('span', { class: 'pb-icon', html: ICON.shield }),
        el('div', { class: 'pb-text' },
            el('div', { class: 'pb-label' }, 'Anti-adblock'),
            el('div', { class: 'pb-title' }, title),
            sub ? el('div', { class: 'pb-sub' }, sub) : null,
        ),
    );
    root.append(card);

    // Main action
    if ( isHTTP && report && (dets.length || walls.length) && !neutralized ) {
        const btn = el('button', { class: 'pb-btn pb-primary', id: 'pbNeutralize', onclick: onNeutralize }, 'Neutralizar');
        const hard = dets.some(d => d.hard);
        root.append(el('div', { class: 'pb-actions' }, btn));
        if ( hard ) {
            root.append(el('div', { class: 'pb-note' }, 'Este fornecedor costuma ser difícil. Se continuar, use “Diagnosticar”.'));
        }
    }
    if ( neutralized ) {
        root.append(el('div', { class: 'pb-actions' },
            el('button', { class: 'pb-btn', onclick: onUndo }, 'Desfazer neutralização'),
        ));
        if ( state.scriptlets === false && state.flavor === 'lite' ) {
            root.append(el('div', { class: 'pb-note' },
                'Dica: ative “Permitir scripts de usuário” nos detalhes da extensão para que as regras de script (+js) também funcionem. O motor do Power Block já está ativo mesmo sem isso.'));
        }
    }

    // Evidence
    if ( dets.length || walls.length ) {
        const det = el('details', { class: 'pb-evidence' }, el('summary', {}, 'Evidências'));
        for ( const d of dets ) {
            det.append(el('div', { class: 'pb-ev-head' }, `${d.name} — ${d.vendor} (${Math.round(d.score * 100)}%)`));
            for ( const e of d.evidence ) {
                det.append(el('div', { class: 'pb-ev' }, el('b', {}, e.kind), ' ', e.detail));
            }
        }
        for ( const w of walls ) {
            det.append(el('div', { class: 'pb-ev' }, el('b', {}, w.role === 'wall' ? 'parede' : 'fundo'), ' ', `${w.selector} — ${w.text}`));
        }
        root.append(det);
    }

    // Tools
    const tools = el('div', { class: 'pb-tools' },
        el('button', { class: 'pb-tool', title: 'Analisar de novo', onclick: onScan, html: `${ICON.scan}<span>Analisar</span>` }),
        el('button', { class: 'pb-tool', title: 'Log do Power Block', onclick: ( ) => openLogger(false), html: `${ICON.log}<span>Log</span>` }),
        el('button', { class: 'pb-tool', title: 'Diagnosticar este site e gerar .zip', onclick: ( ) => openLogger(true), html: `${ICON.diag}<span>Diagnosticar</span>` }),
    );
    root.append(tools);

    if ( isHTTP ) {
        const cb = el('input', { type: 'checkbox', id: 'pbRightClick' });
        cb.checked = state.rightClick === true;
        cb.addEventListener('change', async ( ) => {
            await send({ what: 'pb:setRightClick', hostname: state.hostname, enabled: cb.checked });
            webext.tabs.reload(tab.id);
        });
        root.append(el('label', { class: 'pb-switch' }, cb, ' Restaurar clique direito / copiar neste site'));
    }

    const up = state.update;
    if ( up?.available ) {
        root.append(el('div', { class: 'pb-update' },
            `Versão ${up.latest} disponível `,
            el('button', { class: 'pb-btn pb-small', onclick: ( ) => send({ what: 'pb:applyUpdate' }) }, up.auto ? 'Atualizar agora' : 'Baixar'),
        ));
    }
}

async function refresh() {
    state = await send({ what: 'pb:getTabState', tabId: tab.id });
    render();
}

async function onScan() {
    document.getElementById('pbPanel')?.classList.add('pb-busy');
    state = await send({ what: 'pb:rescan', tabId: tab.id });
    document.getElementById('pbPanel')?.classList.remove('pb-busy');
    render();
}

async function onNeutralize() {
    const panel = document.getElementById('pbPanel');
    panel.classList.add('pb-busy');
    const r = await send({ what: 'pb:neutralize', tabId: tab.id });
    panel.classList.remove('pb-busy');
    if ( r?.ok !== true ) {
        panel.prepend(el('div', { class: 'pb-note pb-err' }, r?.error || 'Falhou'));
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

// "Report" in the popup opens the Power Block diagnosis instead of uBO's
// upstream issue tracker (forks must not flood upstream with reports).
document.addEventListener('click', ev => {
    const target = ev.target instanceof Element ? ev.target.closest('#gotoReport') : null;
    if ( target === null || tab === undefined ) { return; }
    ev.stopImmediatePropagation();
    ev.preventDefault();
    openLogger(true);
}, true);

(async ( ) => {
    const forced = parseInt(new URLSearchParams(location.search).get('pbTab'), 10);
    if ( Number.isInteger(forced) ) {
        tab = await webext.tabs.get(forced).catch(( ) => undefined);
    } else {
        const [ t ] = await webext.tabs.query({ active: true, currentWindow: true });
        tab = t;
    }
    if ( tab === undefined ) { return; }
    await refresh();
    // First open on a page that was loaded before we were installed
    if ( state?.ok && state.report === null && /^https?:/.test(state.url) ) { onScan(); }
})();
