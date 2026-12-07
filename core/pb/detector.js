/*******************************************************************************

    Power Block - anti-adblock detector (isolated world, top frame)
    Copyright (C) 2026-present Power Block contributors
    License: GPLv3

    Lightweight by design: a handful of scans in the first seconds of the
    page life, then it goes completely idle. No polling, no permanent
    observers.

*******************************************************************************/

(function() {

if ( self.pbDetectorLoaded ) { return; }
self.pbDetectorLoaded = true;

const { pbc, pbSignatures: sigs } = self;
if ( pbc === undefined || sigs === undefined ) { return; }
if ( location.protocol !== 'http:' && location.protocol !== 'https:' ) { return; }

const compiled = sigs.list.map(sig => ({
    sig,
    scriptSrc: (sig.scriptSrc || []).map(s => new RegExp(s, 'i')),
    scriptSrcFP: (sig.scriptSrcFirstParty || []).map(s => new RegExp(s, 'i')),
    inline: (sig.inline || []).map(s => new RegExp(s)),
}));

// Globals that Power Block's own defuser defines on neutralized sites
const ownStubs = new Set([ 'fuckAdBlock', 'FuckAdBlock', 'blockAdBlock', 'BlockAdBlock', 'sniffAdBlock', 'SniffAdBlock', 'canRunAds', 'isAdBlockActive', 'adblockDetected', 'adBlockDetected', 'adsBlocked', '__tlx' ]);

const allGlobals = Array.from(new Set(sigs.list.flatMap(s => s.globals || [])));

/******************************************************************************/

function scoreBab(text, tokens) {
    if ( tokens === undefined || text.length < 500 ) { return false; }
    let hit = 0;
    for ( const t of tokens ) { if ( text.includes(t) ) { hit += 1; } }
    return hit / tokens.length >= 0.8;
}

// AntiAdBlockCore wall host: random custom element like <c40b-cd6ab
// data-c40bcd6ab-h> appended to <html> (or <body>)
function findAabcHost() {
    for ( const parent of [ document.documentElement, document.body ] ) {
        if ( parent === null ) { continue; }
        for ( const el of parent.children ) {
            const m = /^([a-z0-9]{3,6})-([a-z0-9]{3,8})$/.exec(el.localName);
            if ( m === null ) { continue; }
            if ( el.hasAttribute(`data-${m[1]}${m[2]}-h`) ) { return el; }
        }
    }
    return null;
}

function collectScripts() {
    const srcs = new Set();
    const inline = [];
    for ( const s of document.scripts ) {
        if ( s.src ) { srcs.add(s.src); continue; }
        const t = s.text;
        if ( t && t.length > 20 ) { inline.push(t.length > 60000 ? t.slice(0, 60000) : t); }
        if ( inline.length > 300 ) { break; }
    }
    try {
        for ( const e of performance.getEntriesByType('resource') ) {
            if ( e.initiatorType === 'script' || e.initiatorType === 'xmlhttprequest' || e.initiatorType === 'fetch' ) {
                srcs.add(e.name);
            }
        }
    } catch { }
    return { srcs: Array.from(srcs), inline };
}

async function scan(reason) {
    const t0 = performance.now();
    const { srcs, inline } = collectScripts();
    const globals = await pbc.probeGlobals(allGlobals);
    const globalSet = new Map((globals || []).map(([ n, t ]) => [ n, t ]));
    const detections = [];

    const siteBase = location.hostname.split('.').slice(-2).join('.');
    const randomFirstParty = url => {
        try {
            const h = new URL(url).hostname;
            const label = h.split('.')[0];
            return h.endsWith(`.${siteBase}`) && /\d/.test(label) && /[a-z]/.test(label) && label !== 'www';
        } catch { return false; }
    };

    for ( const { sig, scriptSrc, scriptSrcFP, inline: inlineRes } of compiled ) {
        const evidence = [];
        let score = 0;
        const add = (w, kind, detail) => {
            score = Math.max(score, w) + (score > 0 ? 0.05 : 0);
            evidence.push({ kind, detail: String(detail).slice(0, 200) });
        };
        for ( const sel of sig.meta || [] ) {
            try {
                const m = document.querySelector(sel);
                if ( m ) { add(0.9, 'meta', `${sel} = ${m.getAttribute('content') || ''}`); }
            } catch { }
        }
        for ( const re of scriptSrc ) {
            const hit = srcs.find(u => re.test(u));
            if ( hit ) { add(0.8, 'script', hit); }
        }
        for ( const re of scriptSrcFP ) {
            const hit = srcs.find(u => re.test(u) && randomFirstParty(u));
            if ( hit ) { add(0.85, 'script', hit); }
        }
        for ( const name of sig.globals || [] ) {
            if ( globalSet.has(name) && !(self.pbDefuserActive && ownStubs.has(name)) ) { add(0.4, 'global', `window.${name} (${globalSet.get(name)})`); }
        }
        for ( const sel of sig.dom || [] ) {
            try {
                const el = document.querySelector(sel);
                if ( el ) { add(0.6, 'dom', sel); }
            } catch { }
        }
        for ( const re of inlineRes ) {
            const hit = inline.find(t => re.test(t));
            if ( hit ) {
                const m = re.exec(hit);
                const i = m ? Math.max(0, m.index - 40) : 0;
                add(0.5, 'inline', hit.slice(i, i + 120).replace(/\s+/g, ' '));
            }
        }
        if ( sig.customDom === 'aabcHost' ) {
            const host = findAabcHost();
            if ( host ) { add(0.9, 'dom', `<${host.localName} ${Array.from(host.attributes).map(a => a.name).join(' ')}> (parede em shadow DOM fechado)`); }
        }
        if ( sig.babLike && inline.some(t => scoreBab(t, sig.babLike)) ) {
            add(0.8, 'inline', 'script ofuscado com assinatura BlockAdBlock');
        }
        if ( score === 0 ) { continue; }
        detections.push({
            id: sig.id,
            name: sig.name,
            vendor: sig.vendor,
            hard: sig.neutralize?.hard === true,
            score: Math.min(1, Math.round(score * 100) / 100),
            evidence: evidence.slice(0, 12),
        });
    }

    const walls = pbc.findWalls();
    const wallInfo = walls.map(w => ({ selector: w.selector, text: w.text, role: w.role }));
    const locked = pbc.isScrollLocked();

    // Generic signatures are weak on their own; keep them only when there is
    // something else pointing in the same direction.
    const specific = detections.filter(d => d.id !== 'generic' && d.id !== 'bait-script');
    let final = detections.filter(d => {
        if ( d.id !== 'generic' && d.id !== 'bait-script' ) {
            // Globals alone (e.g. FuckAdBlock already neutered by the lists'
            // nofab.js redirect) are not worth bothering the user with.
            return d.score >= 0.5 || walls.length !== 0;
        }
        if ( specific.length !== 0 ) { return false; }
        return walls.length !== 0 || d.score >= 0.5 && d.evidence.length >= 2;
    });
    if ( walls.length !== 0 && final.length === 0 ) {
        final.push({
            id: 'generic',
            name: sigs.byId.get('generic').name,
            vendor: 'desconhecido',
            score: 0.6,
            evidence: [ { kind: 'wall', detail: wallInfo[0].text.slice(0, 160) } ],
        });
    }
    final.sort((a, b) => b.score - a.score);

    return {
        what: 'pb:detection',
        url: location.href,
        hostname: location.hostname,
        reason,
        detections: final,
        walls: wallInfo,
        scrollLocked: locked,
        probe: globals !== null,
        scripts: srcs.length,
        inlineScripts: inline.length,
        scanMs: Math.round(performance.now() - t0),
        ts: Date.now(),
    };
}

/******************************************************************************/

let lastHash = '';

async function scanAndReport(reason) {
    let report;
    try {
        report = await scan(reason);
    } catch (e) {
        report = { what: 'pb:detection', url: location.href, hostname: location.hostname,
            reason, error: String(e), detections: [], walls: [], ts: Date.now() };
    }
    const hash = JSON.stringify([ report.detections.map(d => [ d.id, d.score ]), report.walls.map(w => w.selector) ]);
    if ( hash !== lastHash || reason === 'request' ) {
        lastHash = hash;
        pbc.send(report);
    }
    return report;
}

pbc.webext.runtime.onMessage.addListener((msg, sender, respond) => {
    if ( msg?.what !== 'pb:rescan' ) { return; }
    scanAndReport('request').then(respond);
    return true;
});

// Initial scans: idle, +2.5s, +8s. Plus a short-lived observer for walls
// injected late (up to 20s), throttled to one scan per second.
scanAndReport('idle');
setTimeout(( ) => scanAndReport('t+2.5s'), 2500);
setTimeout(( ) => scanAndReport('t+8s'), 8000);
// AntiAdBlockCore's fallback path shows its wall only after ~15-20s
setTimeout(( ) => scanAndReport('t+20s'), 20000);

if ( document.body ) {
    let pending = false;
    const observer = new MutationObserver(records => {
        if ( pending ) { return; }
        const interesting = records.some(r => Array.from(r.addedNodes).some(n =>
            n.nodeType === 1 && (n.localName === 'div' || n.localName === 'dialog' || n.localName === 'section' || n.localName === 'aside' || n.localName.includes('-'))
        ));
        if ( interesting === false ) { return; }
        pending = true;
        setTimeout(( ) => { pending = false; scanAndReport('mutation'); }, 1000);
    });
    observer.observe(document.body, { childList: true });
    observer.observe(document.documentElement, { childList: true });
    setTimeout(( ) => observer.disconnect(), 45000);
}

})();
